import type { LanguageOption } from "../../config/languages.js";
import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import { pcmToMulaw } from "../../streams/shared/audioConverter.js";

export async function transcribeSarvamAudio(
  wav: Buffer,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<string> {
  if (!cfg.sarvamApiKey) throw new Error("SARVAM_API_KEY is not configured");
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "audio.wav");
  form.append("language_code", lang.code);
  form.append("model", "saaras:v3");

  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": cfg.sarvamApiKey },
    body: form,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Sarvam STT error: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { transcript?: string };
  return data.transcript?.trim() ?? "";
}

export async function synthesizeSarvamSpeechMulaw(
  text: string,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<Buffer> {
  if (!cfg.sarvamApiKey) throw new Error("SARVAM_API_KEY is not configured");
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": cfg.sarvamApiKey,
    },
    body: JSON.stringify({
      inputs: [text.slice(0, 450)],
      target_language_code: lang.code,
      speech_sample_rate: 8000,
      enable_preprocessing: true,
      model: "bulbul:v3",
    }),
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) throw new Error(`Sarvam TTS error: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { audios?: string[] };
  const wavB64 = data.audios?.[0];
  if (!wavB64) return Buffer.alloc(0);
  const wavBuf = Buffer.from(wavB64, "base64");
  const pcmBuf = wavBuf.length > 44 ? wavBuf.subarray(44) : wavBuf;
  return pcmToMulaw(pcmBuf, 8000);
}
