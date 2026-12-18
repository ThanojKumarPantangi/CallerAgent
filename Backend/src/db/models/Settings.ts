import mongoose, { type Document, Schema } from "mongoose";
import type { SupportedLanguageCode } from "../../config/languages.js";

export type TelephonyProvider = "twilio" | "plivo" | "exotel" | "vobiz";
export type LlmProvider = "openai" | "anthropic" | "gemini";
export type VoiceProvider = "sarvam" | "google" | "deepgram_elevenlabs";
export type StorageProvider = "b2" | "r2" | "s3" | "custom_s3";
export type AlertChannel = "all" | "telegram" | "email" | "off";

export interface ISettings extends Document {
  userId: string;
  // Agent behavior
  ownerName: string;
  maxCallDurationSec: number;
  wrapUpWarningSec: number;
  maxTurns: number;
  defaultLanguage: SupportedLanguageCode;
  customInstructions: string;
  // Public & Telephony selection
  publicUrl: string;
  telephonyProvider: TelephonyProvider;
  // Twilio
  validateTwilioSignature: boolean;
  twilioPhoneNumber: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  // Plivo
  validatePlivoSignature: boolean;
  plivoPhoneNumber: string;
  plivoAuthId: string;
  plivoAuthToken: string;
  // Exotel
  exotelPhoneNumber: string;
  exotelSubdomain: string;
  exotelAccountSid: string;
  exotelApiKey: string;
  exotelApiToken: string;
  exotelWebhookSecret: string;
  // Vobiz
  validateVobizSignature: boolean;
  vobizPhoneNumber: string;
  vobizApiUrl: string;
  vobizAuthId: string;
  vobizAuthToken: string;
  // AI & Voice provider selection
  llmProvider: LlmProvider;
  llmModel: string;
  callSummaryEnabled: boolean;
  voiceProvider: VoiceProvider;
  elevenLabsVoiceId: string;
  // Encrypted AI & Voice secrets
  openAiApiKey: string;
  anthropicApiKey: string;
  geminiApiKey: string;
  sarvamApiKey: string;
  googleSpeechApiKey: string;
  deepgramApiKey: string;
  elevenLabsApiKey: string;
  // Cloud Recording Storage (S3-compatible)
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
  // Notifications, Calendar & Auto-Spam
  alertChannel: AlertChannel;
  telegramBotToken: string;
  telegramChatId: string;
  notifyEmail: string;
  resendApiKey: string;
  googleCalendarIcsUrl: string;
  autoBlockSpam: boolean;
}

const SettingsSchema = new Schema<ISettings>(
  {
    userId: { type: String, required: true, unique: true, index: true },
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
    telephonyProvider: {
      type: String,
      enum: ["twilio", "plivo", "exotel", "vobiz"],
      default: "twilio",
    },

    validateTwilioSignature: { type: Boolean, default: false },
    twilioPhoneNumber: { type: String, default: "" },
    twilioAccountSid: { type: String, default: "" },
    twilioAuthToken: { type: String, default: "" },

    validatePlivoSignature: { type: Boolean, default: false },
    plivoPhoneNumber: { type: String, default: "" },
    plivoAuthId: { type: String, default: "" },
    plivoAuthToken: { type: String, default: "" },

    exotelPhoneNumber: { type: String, default: "" },
    exotelSubdomain: { type: String, default: "api.exotel.com" },
    exotelAccountSid: { type: String, default: "" },
    exotelApiKey: { type: String, default: "" },
    exotelApiToken: { type: String, default: "" },
    exotelWebhookSecret: { type: String, default: "" },

    validateVobizSignature: { type: Boolean, default: false },
    vobizPhoneNumber: { type: String, default: "" },
    vobizApiUrl: { type: String, default: "https://api.vobiz.ai" },
    vobizAuthId: { type: String, default: "" },
    vobizAuthToken: { type: String, default: "" },

    llmProvider: { type: String, enum: ["openai", "anthropic", "gemini"], default: "openai" },
    llmModel: { type: String, default: "gpt-4o-mini" },
    callSummaryEnabled: { type: Boolean, default: true },
    voiceProvider: {
      type: String,
      enum: ["sarvam", "google", "deepgram_elevenlabs"],
      default: "sarvam",
    },
    elevenLabsVoiceId: { type: String, default: "" },

    openAiApiKey: { type: String, default: "" },
    anthropicApiKey: { type: String, default: "" },
    geminiApiKey: { type: String, default: "" },
    sarvamApiKey: { type: String, default: "" },
    googleSpeechApiKey: { type: String, default: "" },
    deepgramApiKey: { type: String, default: "" },
    elevenLabsApiKey: { type: String, default: "" },

    recordingEnabled: { type: Boolean, default: false },
    storageProvider: {
      type: String,
      enum: ["b2", "r2", "s3", "custom_s3"],
      default: "b2",
    },
    b2Endpoint: { type: String, default: "" },
    b2Region: { type: String, default: "us-west-004" },
    b2Bucket: { type: String, default: "" },
    b2KeyId: { type: String, default: "" },
    b2ApplicationKey: { type: String, default: "" },
    r2Endpoint: { type: String, default: "" },
    r2Bucket: { type: String, default: "" },
    r2AccessKeyId: { type: String, default: "" },
    r2SecretAccessKey: { type: String, default: "" },
    s3Region: { type: String, default: "us-east-1" },
    s3Bucket: { type: String, default: "" },
    s3AccessKeyId: { type: String, default: "" },
    s3SecretAccessKey: { type: String, default: "" },
    customS3Endpoint: { type: String, default: "" },
    customS3Region: { type: String, default: "us-east-1" },
    customS3Bucket: { type: String, default: "" },
    customS3AccessKeyId: { type: String, default: "" },
    customS3SecretAccessKey: { type: String, default: "" },

    alertChannel: {
      type: String,
      enum: ["all", "telegram", "email", "off"],
      default: "off",
    },
    telegramBotToken: { type: String, default: "" },
    telegramChatId: { type: String, default: "" },
    notifyEmail: { type: String, default: "" },
    resendApiKey: { type: String, default: "" },
    googleCalendarIcsUrl: { type: String, default: "" },
    autoBlockSpam: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>("Settings", SettingsSchema);

export async function getOrCreateSettings(userId: string): Promise<ISettings> {
  let doc = await Settings.findOne({ userId });
  if (!doc) {
    doc = await Settings.create({ userId });
  }
  return doc;
}
