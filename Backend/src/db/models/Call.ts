import mongoose, { type Document, Schema } from "mongoose";
import type { SupportedLanguageCode } from "../../config/languages.js";
import type {
  AlertChannel,
  LlmProvider,
  StorageProvider,
  TelephonyProvider,
  VoiceProvider,
} from "./Settings.js";

export interface TranscriptEntry {
  role: "caller" | "agent";
  text: string;
  timestamp: Date;
}

export type CallStatus = | "ringing" | "language_selection" | "active" | "completed" | "cutoff_timeout" | "blocked";

export type CallUrgency = "low" | "medium" | "high";

export interface ICall extends Document {
  userId: string;
  callSid: string;
  fromNumber: string;
  toNumber: string;
  language: SupportedLanguageCode;
  status: CallStatus;
  durationSeconds: number;
  turnCount: number;
  transcript: TranscriptEntry[];
  summary: string;
  urgency: CallUrgency;
  isSpam: boolean;
  resolved: boolean;
  recordingEnabled?: boolean;
  storageProvider?: StorageProvider;
  recordingKey?: string;
  telephonyProvider?: TelephonyProvider;
  webhookUrl?: string;
  llmProvider?: LlmProvider;
  llmModel?: string;
  callSummaryEnabled?: boolean;
  voiceProvider?: VoiceProvider;
  alertChannel?: AlertChannel;
  alertTargets?: string[];
  startedAt: Date;
  endedAt?: Date;
}

const TranscriptEntrySchema = new Schema<TranscriptEntry>(
  {
    role: { type: String, enum: ["caller", "agent"], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CallSchema = new Schema<ICall>(
  {
    userId: { type: String, required: true, index: true },
    callSid: { type: String, required: true, unique: true, index: true },
    fromNumber: { type: String, required: true, index: true },
    toNumber: { type: String, required: true },
    language: {
      type: String,
      enum: ["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN"],
      default: "en-IN",
    },
    status: {
      type: String,
      enum: ["ringing", "language_selection", "active", "completed", "cutoff_timeout", "blocked"],
      default: "ringing",
    },
    durationSeconds: { type: Number, default: 0 },
    turnCount: { type: Number, default: 0 },
    transcript: { type: [TranscriptEntrySchema], default: [] },
    summary: { type: String, default: "" },
    urgency: { type: String, enum: ["low", "medium", "high"], default: "low" },
    isSpam: { type: Boolean, default: false },
    resolved: { type: Boolean, default: false },
    recordingEnabled: { type: Boolean },
    storageProvider: { type: String, enum: ["b2", "r2", "s3", "custom_s3"] },
    recordingKey: { type: String, default: "" },
    telephonyProvider: { type: String, enum: ["twilio", "plivo", "exotel", "vobiz"] },
    webhookUrl: { type: String, default: "" },
    llmProvider: { type: String, enum: ["openai", "anthropic", "gemini"] },
    llmModel: { type: String, default: "" },
    callSummaryEnabled: { type: Boolean },
    voiceProvider: { type: String, enum: ["sarvam", "google", "deepgram_elevenlabs"] },
    alertChannel: { type: String, enum: ["all", "telegram", "email", "off"] },
    alertTargets: { type: [String], default: [] },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

export const Call = mongoose.model<ICall>("Call", CallSchema);
