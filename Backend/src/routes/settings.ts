import { Router } from "express";
import { z } from "zod";
import {
  getSanitizedDashboardSettings,
  invalidateRuntimeConfig,
  SECRET_FIELDS,
} from "../config/runtimeConfig.js";
import { getOrCreateSettings, Settings } from "../db/models/Settings.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { encryptSecret } from "../utils/crypto.js";

const updateSettingsSchema = z.object({
  ownerName: z.string().min(1).max(100).optional(),
  maxCallDurationSec: z.number().int().min(30).max(1800).optional(),
  wrapUpWarningSec: z.number().int().min(5).max(120).optional(),
  maxTurns: z.number().int().min(1).max(50).optional(),
  defaultLanguage: z.enum(["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN"]).optional(),
  customInstructions: z.string().max(1000).optional(),

  publicUrl: z.string().url().or(z.literal("")).optional(),
  telephonyProvider: z.enum(["twilio", "plivo", "exotel", "vobiz"]).optional(),

  validateTwilioSignature: z.boolean().optional(),
  twilioPhoneNumber: z.string().max(30).optional(),

  validatePlivoSignature: z.boolean().optional(),
  plivoPhoneNumber: z.string().max(30).optional(),
  exotelPhoneNumber: z.string().max(30).optional(),
  exotelSubdomain: z.string().max(100).optional(),
  validateVobizSignature: z.boolean().optional(),
  vobizPhoneNumber: z.string().max(30).optional(),
  vobizApiUrl: z.string().url().or(z.literal("")).optional(),

  llmProvider: z.enum(["openai", "anthropic", "gemini"]).optional(),
  llmModel: z.string().min(1).max(100).optional(),
  callSummaryEnabled: z.boolean().optional(),
  voiceProvider: z.enum(["sarvam", "google", "deepgram_elevenlabs"]).optional(),
  elevenLabsVoiceId: z.string().max(100).optional(),

  recordingEnabled: z.boolean().optional(),
  storageProvider: z.enum(["b2", "r2", "s3", "custom_s3"]).optional(),
  b2Endpoint: z.string().url().or(z.literal("")).optional(),
  b2Region: z.string().max(50).optional(),
  b2Bucket: z.string().max(100).optional(),
  r2Endpoint: z.string().url().or(z.literal("")).optional(),
  r2Bucket: z.string().max(100).optional(),
  s3Region: z.string().max(50).optional(),
  s3Bucket: z.string().max(100).optional(),
  customS3Endpoint: z.string().url().or(z.literal("")).optional(),
  customS3Region: z.string().max(50).optional(),
  customS3Bucket: z.string().max(100).optional(),

  alertChannel: z.enum(["all", "telegram", "email", "off"]).optional(),
  telegramChatId: z.string().max(64).optional(),
  notifyEmail: z.string().email().or(z.literal("")).optional(),
  autoBlockSpam: z.boolean().optional(),

  // Optional encrypted secrets
  twilioAccountSid: z.string().optional(),
  twilioAuthToken: z.string().optional(),
  plivoAuthId: z.string().optional(),
  plivoAuthToken: z.string().optional(),
  exotelAccountSid: z.string().optional(),
  exotelApiKey: z.string().optional(),
  exotelApiToken: z.string().optional(),
  exotelWebhookSecret: z.string().optional(),
  vobizAuthId: z.string().optional(),
  vobizAuthToken: z.string().optional(),
  openAiApiKey: z.string().optional(),
  anthropicApiKey: z.string().optional(),
  geminiApiKey: z.string().optional(),
  sarvamApiKey: z.string().optional(),
  googleSpeechApiKey: z.string().optional(),
  deepgramApiKey: z.string().optional(),
  elevenLabsApiKey: z.string().optional(),
  b2KeyId: z.string().optional(),
  b2ApplicationKey: z.string().optional(),
  r2AccessKeyId: z.string().optional(),
  r2SecretAccessKey: z.string().optional(),
  s3AccessKeyId: z.string().optional(),
  s3SecretAccessKey: z.string().optional(),
  customS3AccessKeyId: z.string().optional(),
  customS3SecretAccessKey: z.string().optional(),
  telegramBotToken: z.string().optional(),
  resendApiKey: z.string().optional(),
  googleCalendarIcsUrl: z.string().optional(),
});

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const settings = await getSanitizedDashboardSettings(req.userId!);
  res.json({ settings });
});

settingsRouter.patch("/", async (req: AuthenticatedRequest, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const userId = req.userId!;
  await getOrCreateSettings(userId);

  const updatePayload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    if ((SECRET_FIELDS as readonly string[]).includes(key)) {
      if (typeof value === "string" && value.trim() !== "") {
        updatePayload[key] = encryptSecret(value.trim());
      }
    } else {
      updatePayload[key] = value;
    }
  }

  await Settings.findOneAndUpdate({ userId }, { $set: updatePayload }, { new: true });
  invalidateRuntimeConfig(userId);

  const settings = await getSanitizedDashboardSettings(userId);
  res.json({ settings });
});
