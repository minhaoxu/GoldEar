import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { estimateFundamentalHz } from "./lib/audio-analysis.mjs";
import { readPcm16Wav } from "./lib/wav-pcm.mjs";

const root = process.cwd();
const assets = [
  [48, "tone-28.wav"],
  [54, "tone-34.wav"],
  [60, "tone-40.wav"],
  [66, "tone-46.wav"],
  [72, "tone-52.wav"],
  [78, "tone-58.wav"],
  [84, "tone-64.wav"],
];

const samples = [];
for (const [rootMidi, name] of assets) {
  const bytes = await readFile(resolve(root, "packages/audio-assets/piano-demo-v2", name));
  const info = readPcm16Wav(bytes);
  const startFrame = Math.round(0.2 * info.sampleRate);
  const endFrame = Math.round(1.2 * info.sampleRate);
  const frequency = estimateFundamentalHz(info.samples, info.sampleRate, {
    startFrame,
    endFrame,
    minHz: 100,
    maxHz: 1300,
  });
  const expectedFrequency = 440 * 2 ** ((rootMidi - 69) / 12);
  samples.push({
    rootMidi,
    path: `/audio/piano-demo-v2/${name}`,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    tuningCents: Number((1200 * Math.log2(frequency / expectedFrequency)).toFixed(6)),
  });
}

const source = `import type { ResolvedSampleV1, SampleManifestV1 } from "./types";

export const PIANO_DEMO_ASSET_VERSION = "piano-demo-v2" as const;

export const PIANO_DEMO_MANIFEST: SampleManifestV1 = {
  schemaVersion: 1,
  instrumentId: "piano",
  assetVersion: PIANO_DEMO_ASSET_VERSION,
  sourceName: "Bundled compact piano demo v2",
  sourceUrl: "packages/audio-assets/piano-demo-v2/",
  licenseId: "local-demo-only",
  licenseTextPath: "docs/assets/sample-baseline.md",
  playableRange: { minMidi: 48, maxMidi: 84 },
  maxShiftSemitones: 3,
  samples: ${JSON.stringify(samples, null, 2).replaceAll("\n", "\n  ")},
};

export function selectPianoDemoSample(targetMidi: number): ResolvedSampleV1 {
  const manifest = PIANO_DEMO_MANIFEST;
  if (targetMidi < manifest.playableRange.minMidi || targetMidi > manifest.playableRange.maxMidi) {
    throw new Error("target-outside-playable-range");
  }
  const nearest = Array.from(manifest.samples).sort((left, right) => {
    const leftDistance = Math.abs(targetMidi - left.rootMidi);
    const rightDistance = Math.abs(targetMidi - right.rootMidi);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    return left.rootMidi - right.rootMidi;
  })[0];
  if (!nearest) throw new Error("sample-gap-exceeds-3-semitones");
  const shift = targetMidi - nearest.rootMidi;
  if (Math.abs(shift) > manifest.maxShiftSemitones) {
    throw new Error("sample-gap-exceeds-3-semitones");
  }
  return { url: nearest.path, rootMidi: nearest.rootMidi, shift, tuningCents: nearest.tuningCents };
}

export function playbackRateForTuning(shift: number, tuningCents = 0): number {
  return 2 ** ((shift * 100 - tuningCents) / 1200);
}

export function playbackRateForResolvedSample(sample: ResolvedSampleV1): number {
  return playbackRateForTuning(sample.shift, sample.tuningCents);
}
`;

await writeFile(resolve(root, "packages/core/src/audio/piano-demo-manifest.ts"), source);
console.log(`PASS generated piano demo manifest for ${samples.length} exact WAV files`);
