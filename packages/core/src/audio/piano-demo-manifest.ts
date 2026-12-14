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
      "sha256": "1fb470cc5e20ea3c83c517b2949466a7308e1336d521b3236b66c8ebcb7cd530",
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
      "sha256": "e2966ec0179db5aee740f7586cee1c9532e7fd407f5aa6b60bacb46178db750d",
      "tuningCents": 2.306047
    },
    {
      "rootMidi": 84,
      "path": "/audio/piano-demo-v2/tone-64.wav",
      "sha256": "9d2ff88415b814f44e873e2acf36e9a78d5ec59712e798da1252c299ee418667",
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
