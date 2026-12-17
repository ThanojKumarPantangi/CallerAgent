import { Router } from "express";
import { z } from "zod";
import {
  getSanitizedDashboardSettings,
  invalidateRuntimeConfig,
  SECRET_FIELDS,
} from "../config/runtimeConfig.js";
import { getOrCreateSettings, Settings } from "../db/models/Settings.js";
import { requireApiKey } from "../middleware/auth.js";
import { encryptSecret } from "../utils/crypto.js";

const updateSettingsSchema = z.object({
  ownerName: z.string().min(1).max(100).optional(),
  maxCallDurationSec: z.number().int().min(30).max(1800).optional(),
  wrapUpWarningSec: z.number().int().min(5).max(120).optional(),
  maxTurns: z.number().int().min(1).max(50).optional(),
  defaultLanguage: z.enum(["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN"]).optional(),
  customInstructions: z.string().max(1000).optional(),

  publicUrl: z.string().url().or(z.literal("")).optional(),
  validateTwilioSignature: z.boolean().optional(),
  twilioPhoneNumber: z.string().max(30).optional(),

  llmProvider: z.enum(["openai", "anthropic", "gemini"]).optional(),
  llmModel: z.string().min(1).max(100).optional(),
  voiceProvider: z.enum(["sarvam", "google", "deepgram_elevenlabs"]).optional(),
  elevenLabsVoiceId: z.string().max(100).optional(),

  // Backblaze B2 Recording
  recordingEnabled: z.boolean().optional(),
  b2Endpoint: z.string().url().or(z.literal("")).optional(),
  b2Region: z.string().max(50).optional(),
  b2Bucket: z.string().max(100).optional(),

  // Optional encrypted secrets (only updated when a non-empty string is provided)
  twilioAccountSid: z.string().optional(),
  twilioAuthToken: z.string().optional(),
  openAiApiKey: z.string().optional(),
  anthropicApiKey: z.string().optional(),
  geminiApiKey: z.string().optional(),
  sarvamApiKey: z.string().optional(),
  googleSpeechApiKey: z.string().optional(),
  deepgramApiKey: z.string().optional(),
  elevenLabsApiKey: z.string().optional(),
  b2KeyId: z.string().optional(),
  b2ApplicationKey: z.string().optional(),
});

export const settingsRouter = Router();
settingsRouter.use(requireApiKey);

settingsRouter.get("/", async (_req, res) => {
  const settings = await getSanitizedDashboardSettings();
  res.json({ settings });
});

settingsRouter.patch("/", async (req, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  await getOrCreateSettings();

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

  await Settings.findOneAndUpdate({ singletonKey: "default" }, { $set: updatePayload }, { new: true });
  invalidateRuntimeConfig();

  const settings = await getSanitizedDashboardSettings();
  res.json({ settings });
});
