import { describe, expect, it } from "vitest";
import { mulawToPcm, pcmToMulaw, pcmToWav } from "../src/streams/shared/audioConverter.js";

describe("audioConverter", () => {
  it("round-trips 16-bit PCM through mu-law", () => {
    const pcm = Buffer.alloc(160 * 2);
    for (let i = 0; i < 160; i++) {
      const sample = Math.round(Math.sin((i / 160) * Math.PI * 2) * 12000);
      pcm.writeInt16LE(sample, i * 2);
    }

    const mulaw = pcmToMulaw(pcm, 8000);
    expect(mulaw.length).toBe(160);

    const decoded = mulawToPcm(mulaw);
    expect(decoded.length).toBe(320);
  });

  it("downsamples 16kHz PCM to 8kHz mu-law", () => {
    const pcm16k = Buffer.alloc(320 * 2);
    const mulaw8k = pcmToMulaw(pcm16k, 16000);
    expect(mulaw8k.length).toBe(160);
  });

  it("wraps PCM in a valid WAV header", () => {
    const pcm = Buffer.alloc(100);
    const wav = pcmToWav(pcm, 8000, 1);
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(wav.subarray(8, 12).toString()).toBe("WAVE");
    expect(wav.length).toBe(144);
  });
});
