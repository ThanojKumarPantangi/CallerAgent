import { Router, type Request, type Response } from "express";
import { WebSocket, WebSocketServer } from "ws";
import {
  checkAndInitIncomingCall,
  completeCallSession,
  getCallProviderSnapshot,
  handleLanguageSelection,
  handleSpeechTurn,
} from "../ai/conversationCore.js";
import { generateChatReply, summarizeCallTranscript, type ChatMessage } from "../ai/llm.js";
import { buildAgentSystemPrompt } from "../ai/prompts.js";
import { DEFAULT_LANGUAGE, getLanguageByCode, getLanguageByDigit, type LanguageOption } from "../config/languages.js";
import { getRuntimeConfig, resolveUserIdForCall, type RuntimeConfig } from "../config/runtimeConfig.js";
import { Call, type TranscriptEntry } from "../db/models/Call.js";
import { Contact } from "../db/models/Contact.js";
import { uploadCallRecording } from "../storage/b2Recorder.js";
import { mulawToPcm, pcmToMulaw } from "../voice/audioConverter.js";
import { DurationGuard } from "../voice/durationGuard.js";
import { synthesizeSpeechMulaw, transcribeAudio } from "../voice/voiceProviders.js";

export const exotelWebhooksRouter = Router();

/**
 * Exotel Passthru / Incoming webhook (GET or POST).
 * Checks blocklist (returns 403/302 if Exotel Passthru) or initializes call state.
 */
exotelWebhooksRouter.all("/incoming", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const fromNumber = String(params.From ?? params.CallFrom ?? "");
  const toNumber = String(params.To ?? params.CallTo ?? "");

  const { blocked, inactiveProvider } = await checkAndInitIncomingCall(
    callSid,
    fromNumber,
    toNumber,
    "exotel"
  );
  if (blocked || inactiveProvider) {
    res.status(403).json({ status: blocked ? "blocked" : "inactive_provider" });
    return;
  }

  res.status(200).json({ status: "ok", callSid });
});

/**
 * Exotel Gather / Passthru language selection endpoint.
 */
exotelWebhooksRouter.all("/language", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const digit = String(params.digits ?? params.Digits ?? "1").replace(/"/g, "");
  const { lang, greeting } = await handleLanguageSelection(callSid, digit);
  res.status(200).json({ language: lang.code, greeting });
});

/**
 * Exotel HTTP speech turn (if using Exotel Passthru/Bot).
 */
exotelWebhooksRouter.all("/speech", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const speech = String(params.SpeechResult ?? params.transcript ?? "");
  const result = await handleSpeechTurn(callSid, speech);
  res.status(200).json({
    reply: result.reply,
    language: result.lang.code,
    shouldHangup: result.shouldHangup,
  });
});

exotelWebhooksRouter.all("/status", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  await completeCallSession(callSid);
  res.status(204).send();
});

interface ExotelStreamMessage {
  event: "connected" | "start" | "media" | "dtmf" | "stop";
  stream_sid?: string;
  start?: {
    stream_sid: string;
    call_sid: string;
    from?: string;
    to?: string;
    custom_parameters?: Record<string, string>;
  };
  media?: {
    payload: string; // base64 8kHz 16-bit signed LE PCM
  };
  dtmf?: {
    digit: string;
  };
}

const SILENCE_RMS_THRESHOLD = 350;
const SILENCE_HANGOVER_MS = 750;
const MIN_PCM_BYTES = 3200; // ~200ms at 8kHz 16-bit PCM
const MAX_PCM_BYTES = 16000 * 10;

function computePcmRms(pcm: Buffer): number {
  if (pcm.length < 2) return 0;
  let sumSq = 0;
  const count = Math.floor(pcm.length / 2);
  for (let i = 0; i < count; i++) {
    const sample = pcm.readInt16LE(i * 2);
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / count);
}

function sendPcmToExotel(ws: WebSocket, streamSid: string, mulaw: Buffer): void {
  if (ws.readyState !== WebSocket.OPEN || !streamSid || mulaw.length === 0) return;
  const pcm = mulawToPcm(mulaw);
  const FRAME_SIZE = 320; // 20ms at 8kHz 16-bit PCM
  for (let offset = 0; offset < pcm.length; offset += FRAME_SIZE) {
    const chunk = pcm.subarray(offset, offset + FRAME_SIZE);
    ws.send(
      JSON.stringify({
        event: "media",
        stream_sid: streamSid,
        media: { payload: chunk.toString("base64") },
      })
    );
  }
}

/**
 * Exotel Voicebot Bidirectional WebSocket Server (/ws/exotel-stream).
 */
export function createExotelStreamServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (ws) => {
    let streamSid = "";
    let callSid = "";
    let activeCfg: RuntimeConfig | null = null;
    let language: LanguageOption = DEFAULT_LANGUAGE;
    let ownerName = "the owner";
    let customInstructions = "";
    let maxTurns = 10;
    let recordingEnabled = false;
    let callerName: string | undefined;
    let callerNotes: string | undefined;
    let wrappingUp = false;
    let endedByCutoff = false;
    let finalized = false;
    let processingUtterance = false;

    const startedAt = Date.now();
    const transcript: TranscriptEntry[] = [];
    const chatHistory: ChatMessage[] = [];
    const recordingMulawChunks: Buffer[] = [];
    let turnCount = 0;

    let pcmChunks: Buffer[] = [];
    let pcmBytes = 0;
    let lastVoiceAt = 0;
    let hasSpeech = false;
    let guard: DurationGuard | null = null;

    const speak = async (text: string) => {
      if (!text || !activeCfg || ws.readyState !== WebSocket.OPEN) return;
      transcript.push({ role: "agent", text, timestamp: new Date() });
      chatHistory.push({ role: "assistant", content: text });
      try {
        const mulaw = await synthesizeSpeechMulaw(text, language, activeCfg);
        sendPcmToExotel(ws, streamSid, mulaw);
      } catch (err) {
        console.error(`[exotel-ws] TTS failed for ${callSid}:`, err);
      }
    };

    const finalizeCall = async () => {
      if (finalized) return;
      finalized = true;
      guard?.stop();
      if (!callSid || !activeCfg) return;

      const durationSeconds = Math.round((Date.now() - startedAt) / 1000);
      const { summary, urgency } = await summarizeCallTranscript(transcript, activeCfg);

      let recordingKey = "";
      if (recordingEnabled && recordingMulawChunks.length > 0) {
        try {
          recordingKey = (await uploadCallRecording(callSid, recordingMulawChunks, activeCfg)) ?? "";
        } catch (err) {
          console.error(`[exotel-ws] B2 upload failed for ${callSid}:`, err);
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
          ...(recordingKey ? { recordingKey } : {}),
          ...getCallProviderSnapshot(activeCfg, "/webhooks/exotel/incoming"),
          endedAt: new Date(),
        },
        { upsert: true }
      );
    };

    const processSpeechBuffer = async () => {
      if (processingUtterance || !hasSpeech || !activeCfg || pcmBytes < MIN_PCM_BYTES) return;
      processingUtterance = true;

      const pcmBuffer = Buffer.concat(pcmChunks);
      pcmChunks = [];
      pcmBytes = 0;
      hasSpeech = false;

      try {
        const mulaw = pcmToMulaw(pcmBuffer, 8000);
        const userText = await transcribeAudio(mulaw, language, activeCfg);
        if (!userText) return;

        turnCount += 1;
        transcript.push({ role: "caller", text: userText, timestamp: new Date() });
        chatHistory.push({ role: "user", content: userText });

        if (turnCount >= maxTurns) {
          await speak(language.goodbyePhrase);
          endedByCutoff = true;
          setTimeout(() => ws.close(), 2500);
          return;
        }

        const systemPrompt = buildAgentSystemPrompt({
          ownerName,
          language,
          callerName,
          callerNotes,
          customInstructions,
          wrappingUp,
        });

        const reply = await generateChatReply(
          [{ role: "system", content: systemPrompt }, ...chatHistory.slice(-10)],
          activeCfg
        );
        if (reply) await speak(reply);
      } catch (err) {
        console.error(`[exotel-ws] Speech processing error (${callSid}):`, err);
      } finally {
        processingUtterance = false;
      }
    };

    ws.on("message", async (raw) => {
      let msg: ExotelStreamMessage;
      try {
        msg = JSON.parse(raw.toString()) as ExotelStreamMessage;
      } catch {
        return;
      }

      if (msg.event === "start" && msg.start) {
        streamSid = msg.start.stream_sid;
        callSid = msg.start.call_sid || `exotel_${streamSid}`;
        const langParam = msg.start.custom_parameters?.lang;
        language = getLanguageByCode(langParam);

        const userId = await resolveUserIdForCall(msg.start.to, callSid);
        if (!userId) {
          ws.close();
          return;
        }
        const cfg = await getRuntimeConfig(userId);
        activeCfg = cfg;
        ownerName = cfg.ownerName;
        customInstructions = cfg.customInstructions;
        maxTurns = cfg.maxTurns;
        recordingEnabled = cfg.recordingEnabled;

        if (msg.start.from) {
          const contact = await Contact.findOne({ userId, phoneNumber: msg.start.from }).lean();
          callerName = contact?.name;
          callerNotes = contact?.notes;
        }

        await Call.findOneAndUpdate(
          { callSid },
          {
            userId,
            callSid,
            fromNumber: msg.start.from ?? "",
            toNumber: msg.start.to ?? cfg.exotelPhoneNumber,
            language: language.code,
            status: "active",
            startedAt: new Date(),
          },
          { upsert: true }
        );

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
            setTimeout(() => ws.close(), 2500);
          },
        });
        guard.start();

        await speak(language.greetingTemplate(ownerName));
      } else if (msg.event === "dtmf" && msg.dtmf?.digit) {
        language = getLanguageByDigit(msg.dtmf.digit);
        await speak(language.greetingTemplate(ownerName));
      } else if (msg.event === "media" && msg.media?.payload) {
        const pcmChunk = Buffer.from(msg.media.payload, "base64");
        if (recordingEnabled) {
          recordingMulawChunks.push(pcmToMulaw(pcmChunk, 8000));
        }

        const rms = computePcmRms(pcmChunk);
        if (rms > SILENCE_RMS_THRESHOLD) {
          hasSpeech = true;
          lastVoiceAt = Date.now();
          pcmChunks.push(pcmChunk);
          pcmBytes += pcmChunk.length;
          if (pcmBytes >= MAX_PCM_BYTES) void processSpeechBuffer();
        } else if (hasSpeech) {
          pcmChunks.push(pcmChunk);
          pcmBytes += pcmChunk.length;
          if (Date.now() - lastVoiceAt >= SILENCE_HANGOVER_MS) void processSpeechBuffer();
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
