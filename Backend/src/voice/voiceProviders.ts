import type { RuntimeConfig } from "../config/runtimeConfig.js";
import type { LanguageOption } from "../config/languages.js";
import { mulawToPcm, pcmToMulaw, pcmToWav } from "./audioConverter.js";

/**
 * Transcribe 8kHz mu-law audio bytes into text for the selected language.
 */
export async function transcribeAudio(
  mulawAudio: Buffer,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<string> {
  const pcm = mulawToPcm(mulawAudio);
  const wav = pcmToWav(pcm, 8000, 1);

  if (cfg.voiceProvider === "sarvam") {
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

  if (cfg.voiceProvider === "google") {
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

  // Deepgram REST STT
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

/**
 * Synthesize text into 8kHz G.711 mu-law audio bytes ready for Twilio Media Streams.
 */
export async function synthesizeSpeechMulaw(
  text: string,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<Buffer> {

  if (cfg.voiceProvider === "sarvam") {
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

  if (cfg.voiceProvider === "google") {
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

  // ElevenLabs direct ulaw_8000 output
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
