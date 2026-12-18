import { WebSocket, WebSocketServer } from "ws";
import twilio from "twilio";
import { getCurrentBusyStatus } from "../../calendar/google/googleCalendar.js";
import { DEFAULT_LANGUAGE, getLanguageByCode, type LanguageOption } from "../../config/languages.js";
import { getRuntimeConfig, resolveUserIdForCall, type RuntimeConfig } from "../../config/runtimeConfig.js";
import { Call, type TranscriptEntry } from "../../db/models/Call.js";
import { Contact } from "../../db/models/Contact.js";
import { generateChatReply, summarizeCallTranscript, type ChatMessage } from "../../llms/index.js";
import { buildAgentSystemPrompt } from "../../llms/prompts.js";
import { sendCallNotification } from "../../notifications/index.js";
import { uploadCallRecording } from "../../storage/index.js";
import { synthesizeSpeechMulaw, transcribeAudio } from "../../voice/index.js";
import { getCallProviderSnapshot } from "../../webhooks/shared/callSession.js";
import { mulawToPcm } from "../shared/audioConverter.js";
import { DurationGuard } from "../shared/durationGuard.js";

interface TwilioStreamMessage {
  event: "connected" | "start" | "media" | "stop";
  streamSid?: string;
  start?: {
    streamSid: string;
    callSid: string;
    customParameters?: Record<string, string>;
  };
  media?: {
    payload: string;
  };
}

const SILENCE_RMS_THRESHOLD = 350;
const SILENCE_HANGOVER_MS = 750;
const MIN_SPEECH_BYTES = 1600; // ~200ms at 8kHz mu-law
const MAX_UTTERANCE_BYTES = 8000 * 10; // 10s safety cap

function computeMulawRms(mulawChunk: Buffer): number {
  const pcm = mulawToPcm(mulawChunk);
  if (pcm.length < 2) return 0;
  let sumSq = 0;
  const count = pcm.length / 2;
  for (let i = 0; i < count; i++) {
    const sample = pcm.readInt16LE(i * 2);
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / count);
}

function sendMulawAudioToTwilio(ws: WebSocket, streamSid: string, mulaw: Buffer): void {
  if (ws.readyState !== WebSocket.OPEN || !streamSid || mulaw.length === 0) return;
  const FRAME_SIZE = 160; // 20ms at 8kHz
  for (let offset = 0; offset < mulaw.length; offset += FRAME_SIZE) {
    const chunk = mulaw.subarray(offset, offset + FRAME_SIZE);
    ws.send(
      JSON.stringify({
        event: "media",
        streamSid,
        media: { payload: chunk.toString("base64") },
      })
    );
  }
}

export function createTwilioMediaStreamServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (ws) => {
    console.log("[ws] Twilio Media Stream connected");
    let streamSid = "";
    let callSid = "";
    let activeCfg: RuntimeConfig | null = null;
    let language: LanguageOption = DEFAULT_LANGUAGE;
    let ownerName = "the owner";
    let customInstructions = "";
    let maxTurns = 10;
    let callerName: string | undefined;
    let callerNotes: string | undefined;
    let callerNumber = "";
    let calendarStatus: string | null = null;
    let wrappingUp = false;
    let endedByCutoff = false;
    let finalized = false;
    let processingUtterance = false;

    const startedAt = Date.now();
    const transcript: TranscriptEntry[] = [];
    const chatHistory: ChatMessage[] = [];
    const recordingChunks: Buffer[] = [];
    let recordingEnabled = false;
    let turnCount = 0;

    let speechChunks: Buffer[] = [];
    let speechBytes = 0;
    let lastVoiceAt = 0;
    let hasSpeech = false;
    let guard: DurationGuard | null = null;

    const speak = async (text: string) => {
      if (!text || !activeCfg || ws.readyState !== WebSocket.OPEN) return;
      transcript.push({ role: "agent", text, timestamp: new Date() });
      chatHistory.push({ role: "assistant", content: text });
      try {
        const audio = await synthesizeSpeechMulaw(text, language, activeCfg);
        console.log(`[ws] TTS synthesized ${audio.length}B mu-law for call=${callSid}`);
        sendMulawAudioToTwilio(ws, streamSid, audio);
      } catch (err) {
        console.error(`[ws] TTS failed for call=${callSid}:`, err);
      }
    };

    const finalizeCall = async () => {
      if (finalized) return;
      finalized = true;
      guard?.stop();

      if (!callSid || !activeCfg) return;
      const durationSeconds = Math.round((Date.now() - startedAt) / 1000);
      const { summary, urgency, isSpam } = await summarizeCallTranscript(transcript, activeCfg);

      let recordingKey = "";
      if (recordingEnabled && recordingChunks.length > 0) {
        try {
          recordingKey = (await uploadCallRecording(callSid, recordingChunks, activeCfg)) ?? "";
        } catch (err) {
          console.error(`[ws] Failed to upload recording for ${callSid}:`, err);
        }
      }

      await Call.findOneAndUpdate(
        { callSid },
        {
          userId: activeCfg.userId,
          status: endedByCutoff ? "cutoff_timeout" : "completed",
          durationSeconds,
          turnCount,
          transcript,
          summary,
          urgency,
          isSpam,
          ...(recordingKey ? { recordingKey } : {}),
          ...getCallProviderSnapshot(activeCfg, "/webhooks/voice/incoming"),
          endedAt: new Date(),
        }
      );

      if (isSpam && activeCfg.autoBlockSpam && callerNumber) {
        await Contact.findOneAndUpdate(
          { userId: activeCfg.userId, phoneNumber: callerNumber },
          {
            userId: activeCfg.userId,
            phoneNumber: callerNumber,
            name: "Spam Caller",
            type: "blocklist",
            notes: "Auto-blocked by AI spam detector",
          },
          { upsert: true }
        );
      }

      void sendCallNotification({
        cfg: activeCfg,
        fromNumber: callerNumber,
        languageName: language.name,
        summary,
        urgency,
        isSpam,
        durationSeconds,
      });

      console.log(`[ws] Call finalized sid=${callSid} duration=${durationSeconds}s urgency=${urgency}`);
    };

    const hangupViaTwilio = async () => {
      if (callSid && activeCfg?.twilioAccountSid && activeCfg?.twilioAuthToken) {
        try {
          const client = twilio(activeCfg.twilioAccountSid, activeCfg.twilioAuthToken);
          await client.calls(callSid).update({ status: "completed" });
        } catch (err) {
          console.error(`[ws] Twilio hangup failed for ${callSid}:`, err);
        }
      }
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };

    const processSpeechBuffer = async () => {
      if (processingUtterance || !hasSpeech || !activeCfg || speechBytes < MIN_SPEECH_BYTES) return;
      processingUtterance = true;

      const audioBuffer = Buffer.concat(speechChunks);
      speechChunks = [];
      speechBytes = 0;
      hasSpeech = false;

      try {
        const userText = await transcribeAudio(audioBuffer, language, activeCfg);
        if (!userText) return;

        turnCount += 1;
        transcript.push({ role: "caller", text: userText, timestamp: new Date() });
        chatHistory.push({ role: "user", content: userText });

        if (turnCount >= maxTurns) {
          await speak(language.goodbyePhrase);
          endedByCutoff = true;
          setTimeout(() => void hangupViaTwilio(), 2500);
          return;
        }

        const systemPrompt = buildAgentSystemPrompt({
          ownerName,
          language,
          callerName,
          callerNotes,
          customInstructions,
          calendarStatus,
          wrappingUp,
        });

        const reply = await generateChatReply(
          [{ role: "system", content: systemPrompt }, ...chatHistory.slice(-10)],
          activeCfg
        );

        if (reply) {
          await speak(reply);
        }
      } catch (err) {
        console.error(`[ws] Error handling caller speech (${callSid}):`, err);
      } finally {
        processingUtterance = false;
      }
    };

    ws.on("message", async (raw) => {
      let msg: TwilioStreamMessage;
      try {
        msg = JSON.parse(raw.toString()) as TwilioStreamMessage;
      } catch {
        return;
      }

      if (msg.event === "start" && msg.start) {
        try {
          streamSid = msg.start.streamSid;
          callSid = msg.start.customParameters?.callSid ?? msg.start.callSid ?? "";
          language = getLanguageByCode(msg.start.customParameters?.lang);
          console.log(`[ws] Stream start sid=${callSid} streamSid=${streamSid} lang=${language.code}`);

          const userId = await resolveUserIdForCall(undefined, callSid);
          if (!userId) {
            console.warn(`[ws] No userId found for call=${callSid}, closing WS`);
            ws.close();
            return;
          }
          const cfg = await getRuntimeConfig(userId);
          activeCfg = cfg;
          ownerName = cfg.ownerName;
          customInstructions = cfg.customInstructions;
          maxTurns = cfg.maxTurns;
          recordingEnabled = cfg.recordingEnabled;

          if (callSid) {
            const [callDoc, busy] = await Promise.all([
              Call.findOne({ callSid }).lean(),
              getCurrentBusyStatus(cfg.googleCalendarIcsUrl),
            ]);
            calendarStatus = busy;
            if (callDoc?.fromNumber) {
              callerNumber = callDoc.fromNumber;
              const contact = await Contact.findOne({ userId, phoneNumber: callDoc.fromNumber }).lean();
              callerName = contact?.name;
              callerNotes = contact?.notes;
            }
          } else {
            calendarStatus = await getCurrentBusyStatus(cfg.googleCalendarIcsUrl);
          }

          guard = new DurationGuard({
            maxDurationSec: cfg.maxCallDurationSec,
            wrapUpWarningSec: cfg.wrapUpWarningSec,
            onWrapUpWarning: async () => {
              wrappingUp = true;
              await speak(language.wrapUpPhrase);
            },
            onHardCutoff: async () => {
              endedByCutoff = true;
              await speak(language.goodbyePhrase);
              setTimeout(() => void hangupViaTwilio(), 2500);
            },
          });
          guard.start();

          await speak(language.greetingTemplate(ownerName));
        } catch (err) {
          console.error(`[ws] Error in stream start for call=${callSid}:`, err);
        }
      } else if (msg.event === "media" && msg.media?.payload) {
        const chunk = Buffer.from(msg.media.payload, "base64");
        if (recordingEnabled) {
          recordingChunks.push(chunk);
        }
        const rms = computeMulawRms(chunk);

        if (rms > SILENCE_RMS_THRESHOLD) {
          hasSpeech = true;
          lastVoiceAt = Date.now();
          speechChunks.push(chunk);
          speechBytes += chunk.length;

          if (speechBytes >= MAX_UTTERANCE_BYTES) {
            void processSpeechBuffer();
          }
        } else if (hasSpeech) {
          speechChunks.push(chunk);
          speechBytes += chunk.length;
          if (Date.now() - lastVoiceAt >= SILENCE_HANGOVER_MS) {
            void processSpeechBuffer();
          }
        }
      } else if (msg.event === "stop") {
        await finalizeCall();
      }
    });

    ws.on("close", () => {
      void finalizeCall();
    });
  });

  return wss;
}
