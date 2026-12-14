import { describe, expect, it } from "vitest";

// @ts-expect-error The Node-only asset authoring module is plain ESM JavaScript.
import {
  convertStereoPcm16ToMonoWav,
  readPcm16Wav,
} from "../../../scripts/lib/wav-pcm.mjs";
// @ts-expect-error The Node-only DSP analysis module is plain ESM JavaScript.
import {
  applyGainToPcm16,
  applyGainWithLookaheadPeakLimiterToPcm16,
  estimateFundamentalHz,
  measurePcm16,
  normalizationGain,
} from "../../../scripts/lib/audio-analysis.mjs";

function pcmWav(channels: number, samples: readonly number[], sampleRate = 44100): Buffer {
  const dataBytes = samples.length * 2;
  const output = Buffer.alloc(44 + dataBytes);
  output.write("RIFF", 0, "ascii");
  output.writeUInt32LE(output.length - 8, 4);
  output.write("WAVE", 8, "ascii");
  output.write("fmt ", 12, "ascii");
  output.writeUInt32LE(16, 16);
  output.writeUInt16LE(1, 20);
  output.writeUInt16LE(channels, 22);
  output.writeUInt32LE(sampleRate, 24);
  output.writeUInt32LE(sampleRate * channels * 2, 28);
  output.writeUInt16LE(channels * 2, 32);
  output.writeUInt16LE(16, 34);
  output.write("data", 36, "ascii");
  output.writeUInt32LE(dataBytes, 40);
  samples.forEach((sample, index) => output.writeInt16LE(sample, 44 + index * 2));
  return output;
}

describe("PCM WAV authoring", () => {
  it("converts exact stereo frames to deterministic mono without mutating the source", () => {
    const source = pcmWav(2, [1000, 2000, -1000, -2000, 32767, -32768, 4000, 6000]);
    const before = Buffer.from(source);

    const converted = convertStereoPcm16ToMonoWav(source, 3);
    const info = readPcm16Wav(converted);

    expect(info).toMatchObject({
      audioFormat: 1,
      channels: 1,
      sampleRate: 44100,
      bitsPerSample: 16,
      frameCount: 3,
      durationSeconds: 3 / 44100,
    });
    expect(Array.from(info.samples)).toEqual([1500, -1500, 0]);
    expect(source).toEqual(before);
    expect(converted).toHaveLength(50);
  });

  it("rejects unsupported or too-short source files", () => {
    expect(() => convertStereoPcm16ToMonoWav(pcmWav(1, [100, 200, 300]), 2)).toThrow(
      "wav-source-must-be-stereo",
    );
    expect(() => convertStereoPcm16ToMonoWav(pcmWav(2, [100, 200]), 2)).toThrow(
      "wav-source-too-short",
    );
    expect(() => readPcm16Wav(Buffer.from("not-wave"))).toThrow("wav-riff-header-invalid");
  });
});

describe("audio analysis", () => {
  it("estimates sine-wave pitch within half a cent", () => {
    const sampleRate = 44100;
    const expected = 440;
    const samples = Int16Array.from({ length: sampleRate }, (_, index) =>
      Math.round(Math.sin((2 * Math.PI * expected * index) / sampleRate) * 12000));
    const measured = estimateFundamentalHz(samples, sampleRate, {
      startFrame: 0,
      endFrame: samples.length,
      minHz: 100,
      maxHz: 1200,
    });
    const cents = 1200 * Math.log2(measured / expected);
    expect(Math.abs(cents)).toBeLessThanOrEqual(0.5);
  });

  it("normalizes stable RMS while respecting the peak ceiling", () => {
    const samples = Int16Array.from([1000, -1000, 2000, -2000]);
    const before = measurePcm16(samples, 0, samples.length);
    const gain = normalizationGain(before, -20, -1);
    const normalized = applyGainToPcm16(samples, gain);
    const after = measurePcm16(normalized, 0, normalized.length);
    expect(after.rmsDbfs).toBeCloseTo(-20, 2);
    expect(after.peakDbfs).toBeLessThanOrEqual(-1);
  });

  it("limits full-file transients without changing samples outside the look-ahead and release envelope", () => {
    const sampleRate = 1000;
    const samples = Int16Array.from({ length: 400 }, (_, index) =>
      index === 100 ? 30000 : 1000);

    const limited = applyGainWithLookaheadPeakLimiterToPcm16(samples, 2, sampleRate, -1, {
      lookAheadSeconds: 0.01,
      releaseSeconds: 0.05,
    });

    expect(measurePcm16(limited).peakDbfs).toBeLessThanOrEqual(-1);
    expect(Array.from(limited).filter((sample) => sample === -32768 || sample === 32767)).toHaveLength(0);
    expect(limited[0]).toBe(2000);
    expect(limited[250]).toBe(2000);
  });
});
