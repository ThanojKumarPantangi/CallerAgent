import { Call } from "../db/models/Call.js";
import {
  getOrCreateSettings,
  Settings,
  type AlertChannel,
  type LlmProvider,
  type StorageProvider,
  type TelephonyProvider,
  type VoiceProvider,
} from "../db/models/Settings.js";
import { decryptSecret, maskSecret } from "../utils/crypto.js";
import type { SupportedLanguageCode } from "./languages.js";

export interface RuntimeConfig {
  userId: string;
  ownerName: string;
  maxCallDurationSec: number;
  wrapUpWarningSec: number;
  maxTurns: number;
  defaultLanguage: SupportedLanguageCode;
  customInstructions: string;

  publicUrl: string;
  telephonyProvider: TelephonyProvider;

  validateTwilioSignature: boolean;
  twilioPhoneNumber: string;
  twilioAccountSid: string;
  twilioAuthToken: string;

  validatePlivoSignature: boolean;
  plivoPhoneNumber: string;
  plivoAuthId: string;
  plivoAuthToken: string;

  exotelPhoneNumber: string;
  exotelSubdomain: string;
  exotelAccountSid: string;
  exotelApiKey: string;
  exotelApiToken: string;
  exotelWebhookSecret: string;

  validateVobizSignature: boolean;
  vobizPhoneNumber: string;
  vobizApiUrl: string;
  vobizAuthId: string;
  vobizAuthToken: string;

  llmProvider: LlmProvider;
  llmModel: string;
  callSummaryEnabled: boolean;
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
  storageProvider: StorageProvider;
  b2Endpoint: string;
  b2Region: string;
  b2Bucket: string;
  b2KeyId: string;
  b2ApplicationKey: string;
  r2Endpoint: string;
  r2Bucket: string;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  s3Region: string;
  s3Bucket: string;
  s3AccessKeyId: string;
  s3SecretAccessKey: string;
  customS3Endpoint: string;
  customS3Region: string;
  customS3Bucket: string;
  customS3AccessKeyId: string;
  customS3SecretAccessKey: string;

  alertChannel: AlertChannel;
  telegramBotToken: string;
  telegramChatId: string;
  notifyEmail: string;
  resendApiKey: string;
  googleCalendarIcsUrl: string;
  autoBlockSpam: boolean;
}

export const SECRET_FIELDS = [
  "twilioAccountSid",
  "twilioAuthToken",
  "plivoAuthId",
  "plivoAuthToken",
  "exotelAccountSid",
  "exotelApiKey",
  "exotelApiToken",
  "exotelWebhookSecret",
  "vobizAuthId",
  "vobizAuthToken",
  "openAiApiKey",
  "anthropicApiKey",
  "geminiApiKey",
  "sarvamApiKey",
  "googleSpeechApiKey",
  "deepgramApiKey",
  "elevenLabsApiKey",
  "b2KeyId",
  "b2ApplicationKey",
  "r2AccessKeyId",
  "r2SecretAccessKey",
  "s3AccessKeyId",
  "s3SecretAccessKey",
  "customS3AccessKeyId",
  "customS3SecretAccessKey",
  "telegramBotToken",
  "resendApiKey",
  "googleCalendarIcsUrl",
] as const;

export type SecretField = (typeof SECRET_FIELDS)[number];

const userConfigCache = new Map<string, { cfg: RuntimeConfig; cachedAt: number }>();
const CACHE_TTL_MS = 30_000;

export function invalidateRuntimeConfig(userId: string): void {
  userConfigCache.delete(userId);
}

export async function getRuntimeConfig(userId: string): Promise<RuntimeConfig> {
  const entry = userConfigCache.get(userId);
  if (entry && Date.now() - entry.cachedAt < CACHE_TTL_MS) {
    return entry.cfg;
  }

  const db = await getOrCreateSettings(userId);

  const cfg: RuntimeConfig = {
    userId,
    ownerName: db.ownerName || "the owner",
    maxCallDurationSec: db.maxCallDurationSec ?? 180,
    wrapUpWarningSec: db.wrapUpWarningSec ?? 20,
    maxTurns: db.maxTurns ?? 10,
    defaultLanguage: db.defaultLanguage ?? "en-IN",
    customInstructions: db.customInstructions ?? "",

    publicUrl: db.publicUrl ?? "",
    telephonyProvider: db.telephonyProvider || "twilio",

    validateTwilioSignature: db.validateTwilioSignature ?? false,
    twilioPhoneNumber: db.twilioPhoneNumber ?? "",
    twilioAccountSid: decryptSecret(db.twilioAccountSid),
    twilioAuthToken: decryptSecret(db.twilioAuthToken),

    validatePlivoSignature: db.validatePlivoSignature ?? false,
    plivoPhoneNumber: db.plivoPhoneNumber ?? "",
    plivoAuthId: decryptSecret(db.plivoAuthId),
    plivoAuthToken: decryptSecret(db.plivoAuthToken),

    exotelPhoneNumber: db.exotelPhoneNumber ?? "",
    exotelSubdomain: db.exotelSubdomain || "api.exotel.com",
    exotelAccountSid: decryptSecret(db.exotelAccountSid),
    exotelApiKey: decryptSecret(db.exotelApiKey),
    exotelApiToken: decryptSecret(db.exotelApiToken),
    exotelWebhookSecret: decryptSecret(db.exotelWebhookSecret),

    validateVobizSignature: db.validateVobizSignature ?? false,
    vobizPhoneNumber: db.vobizPhoneNumber ?? "",
    vobizApiUrl: db.vobizApiUrl || "https://api.vobiz.ai",
    vobizAuthId: decryptSecret(db.vobizAuthId),
    vobizAuthToken: decryptSecret(db.vobizAuthToken),

    llmProvider: db.llmProvider || "openai",
    llmModel: db.llmModel || "gpt-4o-mini",
    callSummaryEnabled: db.callSummaryEnabled ?? true,
    openAiApiKey: decryptSecret(db.openAiApiKey),
    anthropicApiKey: decryptSecret(db.anthropicApiKey),
    geminiApiKey: decryptSecret(db.geminiApiKey),

    voiceProvider: db.voiceProvider || "sarvam",
    sarvamApiKey: decryptSecret(db.sarvamApiKey),
    googleSpeechApiKey: decryptSecret(db.googleSpeechApiKey),
    deepgramApiKey: decryptSecret(db.deepgramApiKey),
    elevenLabsApiKey: decryptSecret(db.elevenLabsApiKey),
    elevenLabsVoiceId: db.elevenLabsVoiceId || "",

    recordingEnabled: db.recordingEnabled ?? false,
    storageProvider: db.storageProvider || "b2",
    b2Endpoint: db.b2Endpoint ?? "",
    b2Region: db.b2Region || "us-west-004",
    b2Bucket: db.b2Bucket ?? "",
    b2KeyId: decryptSecret(db.b2KeyId),
    b2ApplicationKey: decryptSecret(db.b2ApplicationKey),
    r2Endpoint: db.r2Endpoint ?? "",
    r2Bucket: db.r2Bucket ?? "",
    r2AccessKeyId: decryptSecret(db.r2AccessKeyId),
    r2SecretAccessKey: decryptSecret(db.r2SecretAccessKey),
    s3Region: db.s3Region || "us-east-1",
    s3Bucket: db.s3Bucket ?? "",
    s3AccessKeyId: decryptSecret(db.s3AccessKeyId),
    s3SecretAccessKey: decryptSecret(db.s3SecretAccessKey),
    customS3Endpoint: db.customS3Endpoint ?? "",
    customS3Region: db.customS3Region || "us-east-1",
    customS3Bucket: db.customS3Bucket ?? "",
    customS3AccessKeyId: decryptSecret(db.customS3AccessKeyId),
    customS3SecretAccessKey: decryptSecret(db.customS3SecretAccessKey),

    alertChannel: db.alertChannel || "off",
    telegramBotToken: decryptSecret(db.telegramBotToken),
    telegramChatId: db.telegramChatId ?? "",
    notifyEmail: db.notifyEmail ?? "",
    resendApiKey: decryptSecret(db.resendApiKey),
    googleCalendarIcsUrl: decryptSecret(db.googleCalendarIcsUrl),
    autoBlockSpam: db.autoBlockSpam ?? false,
  };

  userConfigCache.set(userId, { cfg, cachedAt: Date.now() });
  return cfg;
}

/**
 * Resolve which Clerk userId owns an incoming webhook call by matching
 * the called virtual number (To) or an existing Call record (callSid).
 */
export async function resolveUserIdForCall(
  toNumber?: string,
  callSid?: string
): Promise<string | null> {
  if (callSid) {
    const existing = await Call.findOne({ callSid }).select("userId").lean();
    if (existing?.userId) return existing.userId;
  }

  if (toNumber) {
    const normalized = toNumber.trim();
    const matched = await Settings.findOne({
      $or: [
        { twilioPhoneNumber: normalized },
        { plivoPhoneNumber: normalized },
        { exotelPhoneNumber: normalized },
        { vobizPhoneNumber: normalized },
      ],
    })
      .select("userId")
      .lean();
    if (matched?.userId) return matched.userId;
  }

  // Fallback to first configured user if single-tenant or outbound test
  const first = await Settings.findOne().select("userId").lean();
  return first?.userId ?? null;
}

export async function getSanitizedDashboardSettings(userId: string) {
  const cfg = await getRuntimeConfig(userId);

  const secretsMasked: Record<SecretField, string> = {
    twilioAccountSid: maskSecret(cfg.twilioAccountSid),
    twilioAuthToken: maskSecret(cfg.twilioAuthToken),
    plivoAuthId: maskSecret(cfg.plivoAuthId),
    plivoAuthToken: maskSecret(cfg.plivoAuthToken),
    exotelAccountSid: maskSecret(cfg.exotelAccountSid),
    exotelApiKey: maskSecret(cfg.exotelApiKey),
    exotelApiToken: maskSecret(cfg.exotelApiToken),
    exotelWebhookSecret: maskSecret(cfg.exotelWebhookSecret),
    vobizAuthId: maskSecret(cfg.vobizAuthId),
    vobizAuthToken: maskSecret(cfg.vobizAuthToken),
    openAiApiKey: maskSecret(cfg.openAiApiKey),
    anthropicApiKey: maskSecret(cfg.anthropicApiKey),
    geminiApiKey: maskSecret(cfg.geminiApiKey),
    sarvamApiKey: maskSecret(cfg.sarvamApiKey),
    googleSpeechApiKey: maskSecret(cfg.googleSpeechApiKey),
    deepgramApiKey: maskSecret(cfg.deepgramApiKey),
    elevenLabsApiKey: maskSecret(cfg.elevenLabsApiKey),
    b2KeyId: maskSecret(cfg.b2KeyId),
    b2ApplicationKey: maskSecret(cfg.b2ApplicationKey),
    r2AccessKeyId: maskSecret(cfg.r2AccessKeyId),
    r2SecretAccessKey: maskSecret(cfg.r2SecretAccessKey),
    s3AccessKeyId: maskSecret(cfg.s3AccessKeyId),
    s3SecretAccessKey: maskSecret(cfg.s3SecretAccessKey),
    customS3AccessKeyId: maskSecret(cfg.customS3AccessKeyId),
    customS3SecretAccessKey: maskSecret(cfg.customS3SecretAccessKey),
    telegramBotToken: maskSecret(cfg.telegramBotToken),
    resendApiKey: maskSecret(cfg.resendApiKey),
    googleCalendarIcsUrl: maskSecret(cfg.googleCalendarIcsUrl),
  };

  return {
    ownerName: cfg.ownerName,
    maxCallDurationSec: cfg.maxCallDurationSec,
    wrapUpWarningSec: cfg.wrapUpWarningSec,
    maxTurns: cfg.maxTurns,
    defaultLanguage: cfg.defaultLanguage,
    customInstructions: cfg.customInstructions,
    publicUrl: cfg.publicUrl,
    telephonyProvider: cfg.telephonyProvider,
    validateTwilioSignature: cfg.validateTwilioSignature,
    twilioPhoneNumber: cfg.twilioPhoneNumber,
    validatePlivoSignature: cfg.validatePlivoSignature,
    plivoPhoneNumber: cfg.plivoPhoneNumber,
    exotelPhoneNumber: cfg.exotelPhoneNumber,
    exotelSubdomain: cfg.exotelSubdomain,
    validateVobizSignature: cfg.validateVobizSignature,
    vobizPhoneNumber: cfg.vobizPhoneNumber,
    vobizApiUrl: cfg.vobizApiUrl,
    llmProvider: cfg.llmProvider,
    llmModel: cfg.llmModel,
    callSummaryEnabled: cfg.callSummaryEnabled,
    voiceProvider: cfg.voiceProvider,
    elevenLabsVoiceId: cfg.elevenLabsVoiceId,
    recordingEnabled: cfg.recordingEnabled,
    storageProvider: cfg.storageProvider,
    b2Endpoint: cfg.b2Endpoint,
    b2Region: cfg.b2Region,
    b2Bucket: cfg.b2Bucket,
    r2Endpoint: cfg.r2Endpoint,
    r2Bucket: cfg.r2Bucket,
    s3Region: cfg.s3Region,
    s3Bucket: cfg.s3Bucket,
    customS3Endpoint: cfg.customS3Endpoint,
    customS3Region: cfg.customS3Region,
    customS3Bucket: cfg.customS3Bucket,
    alertChannel: cfg.alertChannel,
    telegramChatId: cfg.telegramChatId,
    notifyEmail: cfg.notifyEmail,
    autoBlockSpam: cfg.autoBlockSpam,
    secretsMasked,
  };
}
