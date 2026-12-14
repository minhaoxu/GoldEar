import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error Node-only authoring modules are plain ESM JavaScript.
import { estimateFundamentalHz, measurePcm16 } from "../../../scripts/lib/audio-analysis.mjs";
// @ts-expect-error Node-only authoring modules are plain ESM JavaScript.
import { readPcm16Wav } from "../../../scripts/lib/wav-pcm.mjs";

const root = resolve(import.meta.dirname, "../../..");
const canonicalRoot = resolve(root, "packages/audio-assets/piano-demo-v2");
const pwaRoot = resolve(root, "apps/pwa/public/audio/piano-demo-v2");
const wechatRoot = resolve(root, "apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2");
const assets = [
  { name: "tone-28.wav", rootMidi: 48, sha256: "e012d4e4db34d8b616afde8d4ce11813b69d55eaa6b59835d8a40ec6b85858dc", tuningCents: 7.735026 },
  { name: "tone-34.wav", rootMidi: 54, sha256: "283ff09066ff6fa14d526259c410e08c24bcd078267fa5d92acba5233dfab811", tuningCents: 7.134672 },
  { name: "tone-40.wav", rootMidi: 60, sha256: "1fb470cc5e20ea3c83c517b2949466a7308e1336d521b3236b66c8ebcb7cd530", tuningCents: 6.02616 },
  { name: "tone-46.wav", rootMidi: 66, sha256: "25cbc80d92834a0fcac304119c3669ce316199f31391eccd80de00cd1f7eacd8", tuningCents: 3.734534 },
  { name: "tone-52.wav", rootMidi: 72, sha256: "86dc623823b33cd91cbab8afe3d969ac06b9f43cc98685f9734966a286a0362d", tuningCents: 4.862749 },
  { name: "tone-58.wav", rootMidi: 78, sha256: "e2966ec0179db5aee740f7586cee1c9532e7fd407f5aa6b60bacb46178db750d", tuningCents: 2.306047 },
  { name: "tone-64.wav", rootMidi: 84, sha256: "9d2ff88415b814f44e873e2acf36e9a78d5ec59712e798da1252c299ee418667", tuningCents: 6.604668 },
] as const;

function midiFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

describe("canonical bundled piano-demo-v2", () => {
  it("contains seven deterministic 1.5-second mono PCM roots under the size budget", async () => {
    let totalBytes = 0;
    for (const asset of assets) {
      const bytes = await readFile(resolve(canonicalRoot, asset.name));
      const info = readPcm16Wav(bytes);
      totalBytes += bytes.length;
      expect(createHash("sha256").update(bytes).digest("hex"), asset.name).toBe(asset.sha256);
      expect(bytes.length, asset.name).toBe(132344);
      expect(info, asset.name).toMatchObject({
        audioFormat: 1,
        channels: 1,
        sampleRate: 44100,
        bitsPerSample: 16,
        frameCount: 66150,
        durationSeconds: 1.5,
      });
    }
    expect(totalBytes).toBe(926408);
    expect(totalBytes).toBeLessThan(950000);
  });

  it("meets locked pitch, loudness, peak, and correction thresholds", async () => {
    for (const asset of assets) {
      const info = readPcm16Wav(await readFile(resolve(canonicalRoot, asset.name)));
      const start = Math.round(0.2 * info.sampleRate);
      const end = Math.round(1.2 * info.sampleRate);
      const measurement = measurePcm16(info.samples, start, end);
      const fullFileMeasurement = measurePcm16(info.samples);
      const saturatedSamples = Array.from(info.samples).filter(
        (sample) => sample === -32768 || sample === 32767,
      );
      const frequency = estimateFundamentalHz(info.samples, info.sampleRate, {
        startFrame: start,
        endFrame: end,
        minHz: 100,
        maxHz: 1300,
      });
      const rawCents = 1200 * Math.log2(frequency / midiFrequency(asset.rootMidi));
      const correctedCents = rawCents - asset.tuningCents;
      expect(rawCents, asset.name).toBeCloseTo(asset.tuningCents, 4);
      expect(Math.abs(rawCents), asset.name).toBeLessThanOrEqual(10);
      expect(Math.abs(correctedCents), asset.name).toBeLessThanOrEqual(0.0001);
      expect(measurement.rmsDbfs, asset.name).toBeCloseTo(-20, 2);
      expect(fullFileMeasurement.peakDbfs, asset.name).toBeLessThanOrEqual(-1);
      expect(saturatedSamples, asset.name).toHaveLength(0);
    }
  });

  it("generates byte-identical PWA and WeChat package copies", async () => {
    for (const asset of assets) {
      const [canonical, pwa, wechat] = await Promise.all([
        readFile(resolve(canonicalRoot, asset.name)),
        readFile(resolve(pwaRoot, asset.name)),
        readFile(resolve(wechatRoot, asset.name)),
      ]);
      expect(pwa, `PWA ${asset.name}`).toEqual(canonical);
      expect(wechat, `WeChat ${asset.name}`).toEqual(canonical);
    }
  });
});

export const BUNDLED_AUDIO_V2_ASSETS = assets;
