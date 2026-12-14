import type { ResolvedSampleV1, SampleManifestV1 } from "./types";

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
  samples: [
    {
      "rootMidi": 48,
      "path": "/audio/piano-demo-v2/tone-28.wav",
      "sha256": "e012d4e4db34d8b616afde8d4ce11813b69d55eaa6b59835d8a40ec6b85858dc",
      "tuningCents": 7.735026
    },
    {
      "rootMidi": 54,
      "path": "/audio/piano-demo-v2/tone-34.wav",
      "sha256": "283ff09066ff6fa14d526259c410e08c24bcd078267fa5d92acba5233dfab811",
      "tuningCents": 7.134672
    },
    {
      "rootMidi": 60,
      "path": "/audio/piano-demo-v2/tone-40.wav",
      "sha256": "dc3844b09d6cf9b8b36cffc7bd92dd8131a87210cc47bb08fd12a15bc01794b1",
      "tuningCents": 6.02616
    },
    {
      "rootMidi": 66,
      "path": "/audio/piano-demo-v2/tone-46.wav",
      "sha256": "25cbc80d92834a0fcac304119c3669ce316199f31391eccd80de00cd1f7eacd8",
      "tuningCents": 3.734534
    },
    {
      "rootMidi": 72,
      "path": "/audio/piano-demo-v2/tone-52.wav",
      "sha256": "86dc623823b33cd91cbab8afe3d969ac06b9f43cc98685f9734966a286a0362d",
      "tuningCents": 4.862749
    },
    {
      "rootMidi": 78,
      "path": "/audio/piano-demo-v2/tone-58.wav",
      "sha256": "b142269ca59cf9c8c296aeddcdc72b53a08fe4b4f970dc4b70fe950277ebb5d7",
      "tuningCents": 2.306047
    },
    {
      "rootMidi": 84,
      "path": "/audio/piano-demo-v2/tone-64.wav",
      "sha256": "2eda53404e16d371877e1ffa3474a4791955f09433a17a5de5acb15291ff96f1",
      "tuningCents": 6.604668
    }
  ],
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
