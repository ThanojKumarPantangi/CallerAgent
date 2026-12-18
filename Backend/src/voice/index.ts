import type { LanguageOption } from "../config/languages.js";
import type { RuntimeConfig } from "../config/runtimeConfig.js";
import { mulawToPcm, pcmToWav } from "../streams/shared/audioConverter.js";
import {
  synthesizeElevenLabsSpeechMulaw,
  transcribeDeepgramAudio,
} from "./deepgramElevenlabs/deepgramElevenlabsVoice.js";
import { synthesizeGoogleSpeechMulaw, transcribeGoogleAudio } from "./google/googleVoice.js";
import { synthesizeSarvamSpeechMulaw, transcribeSarvamAudio } from "./sarvam/sarvamVoice.js";

/**
 * Transcribe 8kHz mu-law audio bytes into text for the selected language.
 */
export async function transcribeAudio(
  mulawAudio: Buffer,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<string> {
  if (cfg.voiceProvider === "google") {
    return transcribeGoogleAudio(mulawAudio, lang, cfg);
  }

  const pcm = mulawToPcm(mulawAudio);
  const wav = pcmToWav(pcm, 8000, 1);

  if (cfg.voiceProvider === "sarvam") {
    return transcribeSarvamAudio(wav, lang, cfg);
  }

  return transcribeDeepgramAudio(wav, lang, cfg);
}

/**
 * Synthesize text into 8kHz G.711 mu-law audio bytes ready for telephony Media Streams.
 */
export async function synthesizeSpeechMulaw(
  text: string,
  lang: LanguageOption,
  cfg: RuntimeConfig
): Promise<Buffer> {
  if (cfg.voiceProvider === "sarvam") {
    return synthesizeSarvamSpeechMulaw(text, lang, cfg);
  }
  if (cfg.voiceProvider === "google") {
    return synthesizeGoogleSpeechMulaw(text, lang, cfg);
  }
  return synthesizeElevenLabsSpeechMulaw(text, cfg);
}
