import { describe, expect, it } from "vitest";
import type { RuntimeConfig } from "../src/config/runtimeConfig.js";
import { isStorageConfigured, uploadCallRecording } from "../src/storage/index.js";

function baseConfig(overrides: Partial<RuntimeConfig> = {}): RuntimeConfig {
  return {
    ownerName: "Krish",
    maxCallDurationSec: 180,
    wrapUpWarningSec: 20,
    maxTurns: 10,
    defaultLanguage: "en-IN",
    customInstructions: "",
    publicUrl: "https://example.com",
    validateTwilioSignature: true,
    twilioPhoneNumber: "+15551234567",
    twilioAccountSid: "",
    twilioAuthToken: "",
    llmProvider: "openai",
    llmModel: "gpt-4o-mini",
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
    b2Endpoint: "",
    b2Region: "us-west-004",
    b2Bucket: "",
    b2KeyId: "",
    b2ApplicationKey: "",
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
