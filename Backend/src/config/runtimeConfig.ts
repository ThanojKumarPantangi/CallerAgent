import { getOrCreateSettings, type LlmProvider, type VoiceProvider } from "../db/models/Settings.js";
import { decryptSecret, maskSecret } from "../utils/crypto.js";
import type { SupportedLanguageCode } from "./languages.js";

export interface RuntimeConfig {
  ownerName: string;
  maxCallDurationSec: number;
  wrapUpWarningSec: number;
  maxTurns: number;
  defaultLanguage: SupportedLanguageCode;
  customInstructions: string;

  publicUrl: string;
  validateTwilioSignature: boolean;
  twilioPhoneNumber: string;
  twilioAccountSid: string;
  twilioAuthToken: string;

  llmProvider: LlmProvider;
  llmModel: string;
  openAiApiKey: string;
  anthropicApiKey: string;
  geminiApiKey: string;

  voiceProvider: VoiceProvider;
  sarvamApiKey: string;
  googleSpeechApiKey: string;
  deepgramApiKey: string;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;

  recordingEnabled: boolean;
  b2Endpoint: string;
  b2Region: string;
  b2Bucket: string;
  b2KeyId: string;
  b2ApplicationKey: string;
}

export const SECRET_FIELDS = [
  "twilioAccountSid",
  "twilioAuthToken",
  "openAiApiKey",
  "anthropicApiKey",
  "geminiApiKey",
  "sarvamApiKey",
  "googleSpeechApiKey",
  "deepgramApiKey",
  "elevenLabsApiKey",
  "b2KeyId",
  "b2ApplicationKey",
] as const;

export type SecretField = (typeof SECRET_FIELDS)[number];

let cachedConfig: RuntimeConfig | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 30_000;

export function invalidateRuntimeConfig(): void {
  cachedConfig = null;
  cachedAt = 0;
}

export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  if (cachedConfig && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  const db = await getOrCreateSettings();

  cachedConfig = {
    ownerName: db.ownerName || "the owner",
    maxCallDurationSec: db.maxCallDurationSec ?? 180,
    wrapUpWarningSec: db.wrapUpWarningSec ?? 20,
    maxTurns: db.maxTurns ?? 10,
    defaultLanguage: db.defaultLanguage ?? "en-IN",
    customInstructions: db.customInstructions ?? "",

    publicUrl: db.publicUrl ?? "",
    validateTwilioSignature: db.validateTwilioSignature ?? true,
    twilioPhoneNumber: db.twilioPhoneNumber ?? "",
    twilioAccountSid: decryptSecret(db.twilioAccountSid),
    twilioAuthToken: decryptSecret(db.twilioAuthToken),

    llmProvider: db.llmProvider || "openai",
    llmModel: db.llmModel || "gpt-4o-mini",
    openAiApiKey: decryptSecret(db.openAiApiKey),
    anthropicApiKey: decryptSecret(db.anthropicApiKey),
    geminiApiKey: decryptSecret(db.geminiApiKey),

    voiceProvider: db.voiceProvider || "sarvam",
    sarvamApiKey: decryptSecret(db.sarvamApiKey),
    googleSpeechApiKey: decryptSecret(db.googleSpeechApiKey),
    deepgramApiKey: decryptSecret(db.deepgramApiKey),
    elevenLabsApiKey: decryptSecret(db.elevenLabsApiKey),
    elevenLabsVoiceId: db.elevenLabsVoiceId || "21m00Tcm4TlvDq8ikWAM",

    recordingEnabled: db.recordingEnabled ?? false,
    b2Endpoint: db.b2Endpoint ?? "",
    b2Region: db.b2Region || "us-west-004",
    b2Bucket: db.b2Bucket ?? "",
    b2KeyId: decryptSecret(db.b2KeyId),
    b2ApplicationKey: decryptSecret(db.b2ApplicationKey),
  };

  cachedAt = Date.now();
  return cachedConfig;
}

export async function getSanitizedDashboardSettings() {
  const cfg = await getRuntimeConfig();

  const secretsMasked: Record<SecretField, string> = {
    twilioAccountSid: maskSecret(cfg.twilioAccountSid),
    twilioAuthToken: maskSecret(cfg.twilioAuthToken),
    openAiApiKey: maskSecret(cfg.openAiApiKey),
    anthropicApiKey: maskSecret(cfg.anthropicApiKey),
    geminiApiKey: maskSecret(cfg.geminiApiKey),
    sarvamApiKey: maskSecret(cfg.sarvamApiKey),
    googleSpeechApiKey: maskSecret(cfg.googleSpeechApiKey),
    deepgramApiKey: maskSecret(cfg.deepgramApiKey),
    elevenLabsApiKey: maskSecret(cfg.elevenLabsApiKey),
    b2KeyId: maskSecret(cfg.b2KeyId),
    b2ApplicationKey: maskSecret(cfg.b2ApplicationKey),
  };

  return {
    ownerName: cfg.ownerName,
    maxCallDurationSec: cfg.maxCallDurationSec,
    wrapUpWarningSec: cfg.wrapUpWarningSec,
    maxTurns: cfg.maxTurns,
    defaultLanguage: cfg.defaultLanguage,
    customInstructions: cfg.customInstructions,
    publicUrl: cfg.publicUrl,
    validateTwilioSignature: cfg.validateTwilioSignature,
    twilioPhoneNumber: cfg.twilioPhoneNumber,
    llmProvider: cfg.llmProvider,
    llmModel: cfg.llmModel,
    voiceProvider: cfg.voiceProvider,
    elevenLabsVoiceId: cfg.elevenLabsVoiceId,
    recordingEnabled: cfg.recordingEnabled,
    b2Endpoint: cfg.b2Endpoint,
    b2Region: cfg.b2Region,
    b2Bucket: cfg.b2Bucket,
    secretsMasked,
  };
}
