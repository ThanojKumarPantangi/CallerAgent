import type { LanguageOption } from "../../config/languages.js";
import type { RuntimeConfig } from "../../config/runtimeConfig.js";

export async function transcribeGoogleAudio(
  mulawAudio: Buffer,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<string> {
  if (!cfg.googleSpeechApiKey) throw new Error("GOOGLE_SPEECH_API_KEY is not configured");
  const res = await fetch(
    `https://speech.googleapis.com/v1/speech:recognize?key=${cfg.googleSpeechApiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        config: {
          encoding: "MULAW",
          sampleRateHertz: 8000,
          languageCode: lang.code,
        },
        audio: { content: mulawAudio.toString("base64") },
      }),
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!res.ok) throw new Error(`Google STT error: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as {
    results?: Array<{ alternatives?: Array<{ transcript?: string }> }>;
  };
  return data.results?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
}

export async function synthesizeGoogleSpeechMulaw(
  text: string,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<Buffer> {
  if (!cfg.googleSpeechApiKey) throw new Error("GOOGLE_SPEECH_API_KEY is not configured");
  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${cfg.googleSpeechApiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: lang.code },
        audioConfig: { audioEncoding: "MULAW", sampleRateHertz: 8000 },
      }),
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!res.ok) throw new Error(`Google TTS error: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { audioContent?: string };
  return data.audioContent ? Buffer.from(data.audioContent, "base64") : Buffer.alloc(0);
}
