import mongoose, { type Document, Schema } from "mongoose";
import type { SupportedLanguageCode } from "../../config/languages.js";

export type LlmProvider = "openai" | "anthropic" | "gemini";
export type VoiceProvider = "sarvam" | "google" | "deepgram_elevenlabs";

export interface ISettings extends Document {
  singletonKey: string;
  // Agent behavior
  ownerName: string;
  maxCallDurationSec: number;
  wrapUpWarningSec: number;
  maxTurns: number;
  defaultLanguage: SupportedLanguageCode;
  customInstructions: string;
  // Public & Telephony config
  publicUrl: string;
  validateTwilioSignature: boolean;
  twilioPhoneNumber: string;
  // AI & Voice provider selection
  llmProvider: LlmProvider;
  llmModel: string;
  voiceProvider: VoiceProvider;
  elevenLabsVoiceId: string;
  // Encrypted secrets (AES-256-GCM stored as "enc:v1:...")
  twilioAccountSid: string;
  twilioAuthToken: string;
  openAiApiKey: string;
  anthropicApiKey: string;
  geminiApiKey: string;
  sarvamApiKey: string;
  googleSpeechApiKey: string;
  deepgramApiKey: string;
  elevenLabsApiKey: string;
  // Backblaze B2 Recording (S3-compatible)
  recordingEnabled: boolean;
  b2Endpoint: string;
  b2Region: string;
  b2Bucket: string;
  b2KeyId: string;
  b2ApplicationKey: string;
}

const SettingsSchema = new Schema<ISettings>(
  {
    singletonKey: { type: String, default: "default", unique: true },
    ownerName: { type: String, default: "the owner" },
    maxCallDurationSec: { type: Number, default: 180, min: 30, max: 1800 },
    wrapUpWarningSec: { type: Number, default: 20, min: 5, max: 120 },
    maxTurns: { type: Number, default: 10, min: 1, max: 50 },
    defaultLanguage: {
      type: String,
      enum: ["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN"],
      default: "en-IN",
    },
    customInstructions: { type: String, default: "" },

    publicUrl: { type: String, default: "" },
    validateTwilioSignature: { type: Boolean, default: true },
    twilioPhoneNumber: { type: String, default: "" },

    llmProvider: { type: String, enum: ["openai", "anthropic", "gemini"], default: "openai" },
    llmModel: { type: String, default: "gpt-4o-mini" },
    voiceProvider: {
      type: String,
      enum: ["sarvam", "google", "deepgram_elevenlabs"],
      default: "sarvam",
    },
    elevenLabsVoiceId: { type: String, default: "21m00Tcm4TlvDq8ikWAM" },

    twilioAccountSid: { type: String, default: "" },
    twilioAuthToken: { type: String, default: "" },
    openAiApiKey: { type: String, default: "" },
    anthropicApiKey: { type: String, default: "" },
    geminiApiKey: { type: String, default: "" },
    sarvamApiKey: { type: String, default: "" },
    googleSpeechApiKey: { type: String, default: "" },
    deepgramApiKey: { type: String, default: "" },
    elevenLabsApiKey: { type: String, default: "" },

    recordingEnabled: { type: Boolean, default: false },
    b2Endpoint: { type: String, default: "" },
    b2Region: { type: String, default: "us-west-004" },
    b2Bucket: { type: String, default: "" },
    b2KeyId: { type: String, default: "" },
    b2ApplicationKey: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>("Settings", SettingsSchema);

export async function getOrCreateSettings(): Promise<ISettings> {
  let doc = await Settings.findOne({ singletonKey: "default" });
  if (!doc) {
    doc = await Settings.create({ singletonKey: "default" });
  }
  return doc;
}
