import { describe, expect, it } from "vitest";
import type { RuntimeConfig } from "../src/config/runtimeConfig.js";
import { isStorageConfigured, uploadCallRecording } from "../src/storage/index.js";

function baseConfig(overrides: Partial<RuntimeConfig> = {}): RuntimeConfig {
  return {
    userId: "user_test",
    ownerName: "Krish",
    maxCallDurationSec: 180,
    wrapUpWarningSec: 20,
    maxTurns: 10,
    defaultLanguage: "en-IN",
    customInstructions: "",
    publicUrl: "https://example.com",
    telephonyProvider: "twilio",
    validateTwilioSignature: false,
    twilioPhoneNumber: "+15551234567",
    twilioAccountSid: "",
    twilioAuthToken: "",
    validatePlivoSignature: false,
    plivoPhoneNumber: "",
    plivoAuthId: "",
    plivoAuthToken: "",
    exotelPhoneNumber: "",
    exotelSubdomain: "api.exotel.com",
    exotelAccountSid: "",
    exotelApiKey: "",
    exotelApiToken: "",
    exotelWebhookSecret: "",
    validateVobizSignature: false,
    vobizPhoneNumber: "",
    vobizApiUrl: "https://api.vobiz.ai",
    vobizAuthId: "",
    vobizAuthToken: "",
    llmProvider: "openai",
    llmModel: "gpt-4o-mini",
    callSummaryEnabled: true,
    openAiApiKey: "",
    anthropicApiKey: "",
    geminiApiKey: "",
    voiceProvider: "sarvam",
    sarvamApiKey: "",
    googleSpeechApiKey: "",
    deepgramApiKey: "",
    elevenLabsApiKey: "",
    elevenLabsVoiceId: "",
    recordingEnabled: false,
    storageProvider: "b2",
    b2Endpoint: "",
    b2Region: "us-west-004",
    b2Bucket: "",
    b2KeyId: "",
    b2ApplicationKey: "",
    r2Endpoint: "",
    r2Bucket: "",
    r2AccessKeyId: "",
    r2SecretAccessKey: "",
    s3Region: "us-east-1",
    s3Bucket: "",
    s3AccessKeyId: "",
    s3SecretAccessKey: "",
    customS3Endpoint: "",
    customS3Region: "us-east-1",
    customS3Bucket: "",
    customS3AccessKeyId: "",
    customS3SecretAccessKey: "",
    alertChannel: "off",
    telegramBotToken: "",
    telegramChatId: "",
    notifyEmail: "",
    resendApiKey: "",
    googleCalendarIcsUrl: "",
    autoBlockSpam: false,
    ...overrides,
  };
}

describe("b2Recorder", () => {
  it("detects whether Backblaze B2 is configured", () => {
    expect(isStorageConfigured(baseConfig())).toBe(false);
    expect(
      isStorageConfigured(
        baseConfig({
          b2Endpoint: "https://s3.us-west-004.backblazazeb2.com",
          b2Bucket: "my-calls",
          b2KeyId: "key123",
          b2ApplicationKey: "secret123",
        })
      )
    ).toBe(true);
  });

  it("skips upload when recording is disabled", async () => {
    const res = await uploadCallRecording("CA123", [Buffer.from([0xff])], baseConfig());
    expect(res).toBeNull();
  });
});
