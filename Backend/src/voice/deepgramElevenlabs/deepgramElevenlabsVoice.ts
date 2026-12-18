import type { LanguageOption } from "../../config/languages.js";
import type { RuntimeConfig } from "../../config/runtimeConfig.js";

export async function transcribeDeepgramAudio(
  wav: Buffer,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<string> {
  if (!cfg.deepgramApiKey) throw new Error("DEEPGRAM_API_KEY is not configured");
  const res = await fetch(
    `https://api.deepgram.com/v1/listen?model=nova-2&language=${encodeURIComponent(lang.deepgramCode)}&smart_format=true`,
    {
      method: "POST",
      headers: {
        Authorization: `Token ${cfg.deepgramApiKey}`,
        "Content-Type": "audio/wav",
      },
      body: new Uint8Array(wav),
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!res.ok) throw new Error(`Deepgram STT error: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as {
    results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
  };
  return data.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
}

export async function synthesizeElevenLabsSpeechMulaw(
  text: string,
  cfg: RuntimeConfig
): Promise<Buffer> {
  if (!cfg.elevenLabsApiKey) throw new Error("ELEVENLABS_API_KEY is not configured");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${cfg.elevenLabsVoiceId}?output_format=ulaw_8000`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": cfg.elevenLabsApiKey,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_flash_v2_5",
      }),
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!res.ok) throw new Error(`ElevenLabs TTS error: ${res.status} ${await res.text()}`);
  const arrBuf = await res.arrayBuffer();
  return Buffer.from(arrBuf);
}
