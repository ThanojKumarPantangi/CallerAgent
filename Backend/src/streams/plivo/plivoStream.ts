import type { IncomingMessage } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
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

interface PlivoStreamMessage {
  event: "start" | "media" | "stop" | "dtmf" | "playedStream";
  streamId?: string;
  start?: {
    streamId?: string;
    callId?: string;
    call_uuid?: string;
    extra_headers?: Record<string, string>;
  };
  media?: {
    payload?: string;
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

function sendMulawAudioToPlivo(ws: WebSocket, mulaw: Buffer): void {
  if (ws.readyState !== WebSocket.OPEN || mulaw.length === 0) return;
  const FRAME_SIZE = 160; // 20ms at 8kHz mu-law
  for (let offset = 0; offset < mulaw.length; offset += FRAME_SIZE) {
    const chunk = mulaw.subarray(offset, offset + FRAME_SIZE);
    ws.send(
      JSON.stringify({
        event: "playAudio",
        media: {
          contentType: "audio/x-mulaw",
          sampleRate: 8000,
          payload: chunk.toString("base64"),
        },
      })
    );
  }
}

async function hangupPlivoOrVobizCall(
  provider: "plivo" | "vobiz",
  callSid: string,
  cfg: RuntimeConfig
): Promise<void> {
  if (!callSid) return;
  try {
    if (provider === "vobiz" && cfg.vobizAuthId && cfg.vobizAuthToken) {
      const apiBase = (cfg.vobizApiUrl || "https://api.vobiz.ai").replace(/\/$/, "");
      const auth = Buffer.from(`${cfg.vobizAuthId}:${cfg.vobizAuthToken}`).toString("base64");
      await fetch(`${apiBase}/v1/Account/${cfg.vobizAuthId}/Call/${encodeURIComponent(callSid)}/`, {
        method: "DELETE",
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(5000),
      });
    } else if (provider === "plivo" && cfg.plivoAuthId && cfg.plivoAuthToken) {
      const auth = Buffer.from(`${cfg.plivoAuthId}:${cfg.plivoAuthToken}`).toString("base64");
      await fetch(
        `https://api.plivo.com/v1/Account/${cfg.plivoAuthId}/Call/${encodeURIComponent(callSid)}/`,
        {
          method: "DELETE",
          headers: { Authorization: `Basic ${auth}` },
          signal: AbortSignal.timeout(5000),
        }
      );
    }
  } catch (err) {
    console.error(`[${provider}-ws] Hangup failed for ${callSid}:`, err);
  }
}

/**
 * Bidirectional WebSocket server for Plivo & Vobiz (/ws/plivo-stream).
 * Telephony acts as phone line only; your configured Voice Provider handles both STT and TTS.
 */
export function createPlivoLikeStreamServer(
  defaultProvider: "plivo" | "vobiz" = "plivo"
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const reqUrl = new URL(req.url ?? `/ws/${defaultProvider}-stream`, "http://localhost");
    const initialCallSid = reqUrl.searchParams.get("callSid") ?? "";
    const initialLang = reqUrl.searchParams.get("lang") ?? "";
    const providerParam = reqUrl.searchParams.get("provider");
    const provider: "plivo" | "vobiz" =
      providerParam === "vobiz" || providerParam === "plivo" ? providerParam : defaultProvider;

    console.log(`[${provider}-ws] Stream connected callSid=${initialCallSid} lang=${initialLang}`);

    let callSid = initialCallSid;
    let activeCfg: RuntimeConfig | null = null;
    let language: LanguageOption = getLanguageByCode(initialLang || DEFAULT_LANGUAGE.code);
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
    let initialized = false;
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
        sendMulawAudioToPlivo(ws, audio);
      } catch (err) {
        console.error(`[${provider}-ws] TTS failed for call=${callSid}:`, err);
      }
    };

    const hangup = async () => {
      if (callSid && activeCfg) {
        await hangupPlivoOrVobizCall(provider, callSid, activeCfg);
      }
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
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
          console.error(`[${provider}-ws] Failed to upload recording for ${callSid}:`, err);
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
          ...getCallProviderSnapshot(activeCfg, `/webhooks/${provider}/incoming`),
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

      console.log(
        `[${provider}-ws] Call finalized sid=${callSid} duration=${durationSeconds}s urgency=${urgency}`
      );
    };

    const initializeSession = async (overrideCallSid?: string, overrideLang?: string) => {
      if (initialized) return;
      initialized = true;
      if (overrideCallSid) callSid = overrideCallSid;
      if (overrideLang) language = getLanguageByCode(overrideLang);

      const userId = await resolveUserIdForCall(undefined, callSid);
      if (!userId) {
        console.warn(`[${provider}-ws] No userId found for call=${callSid}, closing WS`);
        ws.close();
        return;
      }

      const cfg = await getRuntimeConfig(userId);
      if (cfg.telephonyProvider !== provider) {
        console.warn(
          `[${provider}-ws] Ignoring stream (active provider is ${cfg.telephonyProvider})`
        );
        ws.close();
        return;
      }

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
          setTimeout(() => void hangup(), 2500);
        },
      });
      guard.start();

      await speak(language.greetingTemplate(ownerName));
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
          setTimeout(() => void hangup(), 2500);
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
        console.error(`[${provider}-ws] Error handling caller speech (${callSid}):`, err);
      } finally {
        processingUtterance = false;
      }
    };

    ws.on("message", async (raw) => {
      let msg: PlivoStreamMessage;
      try {
        msg = JSON.parse(raw.toString()) as PlivoStreamMessage;
      } catch {
        return;
      }

      if (msg.event === "start") {
        try {
          const sidFromStart =
            msg.start?.extra_headers?.callSid ??
            msg.start?.callId ??
            msg.start?.call_uuid ??
            callSid;
          const langFromStart = msg.start?.extra_headers?.lang ?? initialLang;
          await initializeSession(sidFromStart, langFromStart);
        } catch (err) {
          console.error(`[${provider}-ws] Error in stream start for call=${callSid}:`, err);
        }
      } else if (msg.event === "media" && msg.media?.payload) {
        if (!initialized) {
          await initializeSession().catch((err) =>
            console.error(`[${provider}-ws] Lazy init failed:`, err)
          );
        }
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

export function createPlivoStreamServer(): WebSocketServer {
  return createPlivoLikeStreamServer("plivo");
}
