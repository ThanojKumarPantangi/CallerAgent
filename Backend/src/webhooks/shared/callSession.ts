import { randomUUID } from "node:crypto";
import { getCurrentBusyStatus } from "../../calendar/google/googleCalendar.js";
import {
  getLanguageByCode,
  getLanguageByDigit,
  SUPPORTED_LANGUAGES,
  type LanguageOption,
} from "../../config/languages.js";
import {
  getRuntimeConfig,
  resolveUserIdForCall,
  type RuntimeConfig,
} from "../../config/runtimeConfig.js";
import { Call } from "../../db/models/Call.js";
import { Contact } from "../../db/models/Contact.js";
import type { TelephonyProvider } from "../../db/models/Settings.js";
import { generateChatReply, summarizeCallTranscript, type ChatMessage } from "../../llms/index.js";
import { buildAgentSystemPrompt } from "../../llms/prompts.js";
import { sendCallNotification } from "../../notifications/index.js";
import { mulawToPcm, pcmToWav } from "../../streams/shared/audioConverter.js";
import { synthesizeSpeechMulaw } from "../../voice/index.js";

const audioClipCache = new Map<string, Buffer>();
const nativeMenuClipIds = new Map<string, { id: string; provider: string }>();

export function getAudioClip(id: string): Buffer | undefined {
  return audioClipCache.get(id);
}

export async function createTtsClipUrl(
  baseUrl: string,
  text: string,
  langCode: string,
  cfg: RuntimeConfig
): Promise<string> {
  const lang = getLanguageByCode(langCode);
  const mulaw = await synthesizeSpeechMulaw(text, lang, cfg);
  const wav = pcmToWav(mulawToPcm(mulaw), 8000, 1);
  const id = randomUUID();
  audioClipCache.set(id, wav);
  setTimeout(() => audioClipCache.delete(id), 120_000);
  return `${baseUrl}/webhooks/voice/audio/${id}.wav`;
}

/**
 * Synthesize and permanently cache the 6-language native menu clip per user + voiceProvider.
 */
export async function getNativeMenuClipUrl(
  baseUrl: string,
  cfg: RuntimeConfig
): Promise<string | null> {
  const cached = nativeMenuClipIds.get(cfg.userId);
  if (cached && cached.provider === cfg.voiceProvider && audioClipCache.has(cached.id)) {
    return `${baseUrl}/webhooks/voice/audio/${cached.id}.wav`;
  }

  try {
    const buffers = await Promise.all(
      SUPPORTED_LANGUAGES.map((lang) => synthesizeSpeechMulaw(lang.nativePrompt, lang, cfg))
    );
    const combinedMulaw = Buffer.concat(buffers);
    if (combinedMulaw.length === 0) return null;

    const wav = pcmToWav(mulawToPcm(combinedMulaw), 8000, 1);
    const id = `menu-${cfg.userId}`;
    audioClipCache.set(id, wav);
    nativeMenuClipIds.set(cfg.userId, { id, provider: cfg.voiceProvider });
    return `${baseUrl}/webhooks/voice/audio/${id}.wav`;
  } catch (err) {
    console.warn("[conversation] Native menu TTS failed, using Say fallback:", err);
    return null;
  }
}

export function getCallProviderSnapshot(
  cfg: RuntimeConfig,
  webhookPathOverride?: string
) {
  const baseUrl = cfg.publicUrl ? cfg.publicUrl.replace(/\/$/, "") : "";
  const defaultPath =
    cfg.telephonyProvider === "plivo"
      ? "/webhooks/plivo/incoming"
      : cfg.telephonyProvider === "vobiz"
        ? "/webhooks/vobiz/incoming"
        : cfg.telephonyProvider === "exotel"
          ? "/webhooks/exotel/incoming"
          : "/webhooks/voice/incoming";
  const path = webhookPathOverride || defaultPath;
  const webhookUrl = baseUrl ? `${baseUrl}${path}` : path;
  const llmModel =
    cfg.llmProvider === "gemini"
      ? cfg.llmModel && cfg.llmModel !== "gpt-4o-mini" && cfg.llmModel !== "gemini-2.5-flash"
        ? cfg.llmModel
        : "gemini-3.5-flash-lite"
      : cfg.llmModel;

  const alertChannel = cfg.alertChannel || "off";
  const telegramReady = Boolean(cfg.telegramBotToken && cfg.telegramChatId);
  const emailReady = Boolean(cfg.resendApiKey && cfg.notifyEmail);
  const alertTargets: string[] = [];
  if (alertChannel !== "off") {
    if ((alertChannel === "all" || alertChannel === "telegram") && telegramReady) {
      alertTargets.push("telegram");
    }
    if ((alertChannel === "all" || alertChannel === "email") && emailReady) {
      alertTargets.push("email");
    }
  }

  return {
    telephonyProvider: cfg.telephonyProvider,
    webhookUrl,
    llmProvider: cfg.llmProvider,
    llmModel,
    callSummaryEnabled: cfg.callSummaryEnabled,
    voiceProvider: cfg.voiceProvider,
    recordingEnabled: cfg.recordingEnabled,
    storageProvider: cfg.storageProvider || "b2",
    alertChannel,
    alertTargets,
  };
}

export async function checkAndInitIncomingCall(
  callSid: string,
  fromNumber: string,
  toNumber: string,
  expectedProvider?: TelephonyProvider
): Promise<{ blocked: boolean; inactiveProvider?: boolean; cfg: RuntimeConfig | null }> {
  const userId = await resolveUserIdForCall(toNumber, callSid);
  if (!userId) {
    return { blocked: false, cfg: null };
  }

  const cfg = await getRuntimeConfig(userId);
  if (expectedProvider && cfg.telephonyProvider !== expectedProvider) {
    console.log(
      `[conversation] Ignoring ${expectedProvider} webhook (active provider is ${cfg.telephonyProvider})`
    );
    return { blocked: false, inactiveProvider: true, cfg };
  }

  if (fromNumber) {
    const contact = await Contact.findOne({ userId, phoneNumber: fromNumber }).lean();
    if (contact?.type === "blocklist") {
      if (callSid) {
        await Call.findOneAndUpdate(
          { callSid },
          {
            userId,
            callSid,
            fromNumber,
            toNumber,
            status: "blocked",
            ...getCallProviderSnapshot(cfg),
            endedAt: new Date(),
          },
          { upsert: true }
        );
      }
      return { blocked: true, cfg };
    }
  }

  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid },
      {
        userId,
        callSid,
        fromNumber,
        toNumber,
        status: "language_selection",
        ...getCallProviderSnapshot(cfg),
        startedAt: new Date(),
      },
      { upsert: true }
    );
  }

  return { blocked: false, cfg };
}

export async function handleLanguageSelection(
  callSid: string,
  digit: string,
  toNumber?: string
): Promise<{ lang: LanguageOption; greeting: string; cfg: RuntimeConfig | null }> {
  const lang = getLanguageByDigit(digit);
  const userId = await resolveUserIdForCall(toNumber, callSid);
  if (!userId) {
    return { lang, greeting: lang.greetingTemplate("the owner"), cfg: null };
  }

  const cfg = await getRuntimeConfig(userId);
  const greeting = lang.greetingTemplate(cfg.ownerName);

  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid },
      {
        userId,
        language: lang.code,
        status: "active",
        $push: { transcript: { role: "agent", text: greeting, timestamp: new Date() } },
      },
      { upsert: true }
    );
  }

  return { lang, greeting, cfg };
}

export interface SpeechTurnResult {
  reply: string;
  lang: LanguageOption;
  shouldHangup: boolean;
  llmMs: number;
  cfg: RuntimeConfig | null;
}

async function handleAutoSpamBlock(
  userId: string,
  fromNumber: string | undefined,
  isSpam: boolean,
  cfg: RuntimeConfig
): Promise<void> {
  if (!isSpam || !cfg.autoBlockSpam || !fromNumber) return;
  await Contact.findOneAndUpdate(
    { userId, phoneNumber: fromNumber },
    {
      userId,
      phoneNumber: fromNumber,
      name: "Auto-Blocked Spam",
      type: "blocklist",
      notes: "Automatically flagged as spam by AI",
    },
    { upsert: true }
  );
}

export async function handleSpeechTurn(
  callSid: string,
  speechResult: string
): Promise<SpeechTurnResult> {
  const callDoc = callSid ? await Call.findOne({ callSid }) : null;
  const userId = callDoc?.userId ?? (await resolveUserIdForCall(undefined, callSid));
  if (!userId) {
    const lang = getLanguageByCode("en-IN");
    return { reply: lang.goodbyePhrase, lang, shouldHangup: true, llmMs: 0, cfg: null };
  }

  const cfg = await getRuntimeConfig(userId);
  const lang = getLanguageByCode(callDoc?.language ?? cfg.defaultLanguage);

  if (!speechResult.trim()) {
    await completeCallSession(callSid);
    return { reply: lang.goodbyePhrase, lang, shouldHangup: true, llmMs: 0, cfg };
  }

  const startedAtMs = callDoc?.startedAt ? new Date(callDoc.startedAt).getTime() : Date.now();
  const elapsedSec = Math.round((Date.now() - startedAtMs) / 1000);
  const nextTurnCount = (callDoc?.turnCount ?? 0) + 1;

  const transcript = [...(callDoc?.transcript ?? [])];
  transcript.push({ role: "caller", text: speechResult.trim(), timestamp: new Date() });

  if (elapsedSec >= cfg.maxCallDurationSec || nextTurnCount >= cfg.maxTurns) {
    transcript.push({ role: "agent", text: lang.goodbyePhrase, timestamp: new Date() });
    const { summary, urgency, isSpam } = await summarizeCallTranscript(transcript, cfg);

    if (callSid) {
      await Call.findOneAndUpdate(
        { callSid },
        {
          status: "cutoff_timeout",
          durationSeconds: elapsedSec,
          turnCount: nextTurnCount,
          transcript,
          summary,
          urgency,
          isSpam,
          endedAt: new Date(),
        }
      );
    }

    await handleAutoSpamBlock(userId, callDoc?.fromNumber, isSpam, cfg);
    void sendCallNotification({
      cfg,
      fromNumber: callDoc?.fromNumber ?? "",
      languageName: lang.name,
      summary,
      urgency,
      isSpam,
      durationSeconds: elapsedSec,
    });

    return { reply: lang.goodbyePhrase, lang, shouldHangup: true, llmMs: 0, cfg };
  }

  const [contact, calendarStatus] = await Promise.all([
    callDoc?.fromNumber
      ? Contact.findOne({ userId, phoneNumber: callDoc.fromNumber }).lean()
      : Promise.resolve(null),
    getCurrentBusyStatus(cfg.googleCalendarIcsUrl),
  ]);

  const wrappingUp = elapsedSec >= Math.max(10, cfg.maxCallDurationSec - cfg.wrapUpWarningSec);
  const systemPrompt = buildAgentSystemPrompt({
    ownerName: cfg.ownerName,
    language: lang,
    callerName: contact?.name,
    callerNotes: contact?.notes,
    customInstructions: cfg.customInstructions,
    calendarStatus,
    wrappingUp,
  });

  const history: ChatMessage[] = transcript.slice(-10).map((t) => ({
    role: t.role === "caller" ? "user" : "assistant",
    content: t.text,
  }));

  let reply = "I have noted that. Is there anything else you would like to add?";
  const t0 = Date.now();
  try {
    reply =
      (await generateChatReply([{ role: "system", content: systemPrompt }, ...history], cfg)) ||
      reply;
  } catch (err) {
    console.error("[conversation] LLM reply failed:", err);
  }
  const llmMs = Date.now() - t0;

  transcript.push({ role: "agent", text: reply, timestamp: new Date() });

  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid },
      {
        durationSeconds: elapsedSec,
        turnCount: nextTurnCount,
        transcript,
      }
    );

    if (cfg.callSummaryEnabled) {
      void summarizeCallTranscript(transcript, cfg)
        .then(async ({ summary, urgency, isSpam }) => {
          await Call.findOneAndUpdate({ callSid }, { summary, urgency, isSpam });
          await handleAutoSpamBlock(userId, callDoc?.fromNumber, isSpam, cfg);
        })
        .catch((err) => console.error("[conversation] Background summary failed:", err));
    }
  }

  return { reply, lang, shouldHangup: false, llmMs, cfg };
}

export function estimateCallDurationSeconds(
  startedAt: Date | undefined,
  transcript: Array<{ timestamp?: Date }>,
  maxCallDurationSec: number
): number {
  if (!startedAt || transcript.length === 0) return 0;
  const startMs = new Date(startedAt).getTime();
  const lastTs = transcript[transcript.length - 1]?.timestamp;
  const endMs = lastTs ? new Date(lastTs).getTime() : startMs;
  const rawSec = Math.max(0, Math.round((endMs - startMs) / 1000));
  return Math.min(rawSec, maxCallDurationSec);
}

export async function completeCallSession(callSid: string): Promise<void> {
  if (!callSid) return;
  const endedAt = new Date();
  const updated = await Call.findOneAndUpdate(
    { callSid, status: { $in: ["ringing", "language_selection", "active"] } },
    { status: "completed", endedAt },
    { new: true }
  );

  if (!updated) return;

  const cfg = await getRuntimeConfig(updated.userId);
  let summary = updated.summary;
  let urgency = updated.urgency;
  let isSpam = updated.isSpam;
  let durationSeconds = updated.durationSeconds;

  if (durationSeconds === 0 && updated.startedAt && updated.transcript.length > 0) {
    durationSeconds = estimateCallDurationSeconds(
      updated.startedAt,
      updated.transcript,
      cfg.maxCallDurationSec
    );
  }

  if (!summary && cfg.callSummaryEnabled) {
    if (updated.transcript.length > 0) {
      const result = await summarizeCallTranscript(updated.transcript, cfg);
      summary = result.summary;
      urgency = result.urgency;
      isSpam = result.isSpam;
    } else {
      summary = "Caller hung up without leaving a message.";
    }
  }

  await Call.updateOne(
    { _id: updated._id },
    {
      $set: {
        summary,
        urgency,
        isSpam,
        durationSeconds,
        ...(updated.telephonyProvider ? {} : getCallProviderSnapshot(cfg)),
      },
    }
  );

  if (updated.transcript.length > 0) {
    const lang = getLanguageByCode(updated.language);
    void sendCallNotification({
      cfg,
      fromNumber: updated.fromNumber,
      languageName: lang.name,
      summary: summary || "Call completed.",
      urgency,
      isSpam,
      durationSeconds,
    });
  }
}
