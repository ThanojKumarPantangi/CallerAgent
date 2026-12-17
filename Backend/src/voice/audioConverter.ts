/**
 * ITU-T G.711 mu-law codec for Twilio Media Streams (8kHz mono).
 * Pre-computes encode/decode lookup tables at module load.
 */

const MULAW_BIAS = 0x84; // 132
const MULAW_CLIP = 32635;

function encodeSample(sample: number): number {
  let sign = 0;
  if (sample < 0) {
    sign = 0x80;
    sample = -sample;
  }
  if (sample > MULAW_CLIP) {
    sample = MULAW_CLIP;
  }
  sample += MULAW_BIAS;

  let exponent = 0;
  let shifted = sample >> 7;
  while (shifted > 1 && exponent < 7) {
    shifted >>= 1;
    exponent += 1;
  }
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

const ENCODE_TABLE = new Uint8Array(65536);
for (let i = 0; i < 65536; i++) {
  ENCODE_TABLE[i] = encodeSample(i - 32768);
}

const DECODE_TABLE = new Int16Array(256);
for (let mu = 0; mu < 256; mu++) {
  const val = ~mu & 0xff;
  const sign = val & 0x80;
  const exponent = (val >> 4) & 0x07;
  const mantissa = val & 0x0f;
  let sample = ((2 * mantissa + 33) << (exponent + 2)) - MULAW_BIAS;
  if (sign) sample = -sample;
  DECODE_TABLE[mu] = Math.max(-32768, Math.min(32767, sample));
}

/**
 * Convert 16-bit signed LE PCM buffer to 8kHz G.711 mu-law bytes.
 */
export function pcmToMulaw(pcmBuffer: Buffer, sampleRate = 8000): Buffer {
  if (pcmBuffer.length < 2) return Buffer.alloc(0);

  const totalSamples = Math.floor(pcmBuffer.length / 2);
  const ratio = sampleRate > 0 && sampleRate !== 8000 ? sampleRate / 8000 : 1;
  const outCount = Math.floor(totalSamples / ratio);
  const out = Buffer.allocUnsafe(outCount);

  for (let i = 0; i < outCount; i++) {
    const srcIdx = Math.floor(i * ratio);
    const sample = pcmBuffer.readInt16LE(srcIdx * 2);
    out[i] = ENCODE_TABLE[sample + 32768];
  }

  return out;
}

/**
 * Convert 8kHz G.711 mu-law bytes to 16-bit signed LE PCM buffer.
 */
export function mulawToPcm(mulawBuffer: Buffer): Buffer {
  if (mulawBuffer.length === 0) return Buffer.alloc(0);
  const out = Buffer.allocUnsafe(mulawBuffer.length * 2);
  for (let i = 0; i < mulawBuffer.length; i++) {
    out.writeInt16LE(DECODE_TABLE[mulawBuffer[i]], i * 2);
  }
  return out;
}

/**
 * Wrap raw 16-bit PCM bytes into a standard WAV container (for REST STT APIs).
 */
export function pcmToWav(pcmBuffer: Buffer, sampleRate = 8000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}
