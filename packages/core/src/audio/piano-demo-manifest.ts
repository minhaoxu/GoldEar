import type { ResolvedSampleV1, SampleManifestV1 } from "./types";

export const PIANO_DEMO_MANIFEST: SampleManifestV1 = {
  schemaVersion: 1,
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  sourceName: "Local demo piano subset",
  sourceUrl: "resource/piano/",
  licenseId: "local-demo-only",
  licenseTextPath: "docs/assets/sample-baseline.md",
  playableRange: { minMidi: 48, maxMidi: 84 },
  maxShiftSemitones: 3,
  samples: [
    {
      "rootMidi": 48,
      "path": "/audio/piano-demo/tone-28.wav",
      "sha256": "2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538"
    },
    {
      "rootMidi": 54,
      "path": "/audio/piano-demo/tone-34.wav",
      "sha256": "14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34"
    },
    {
      "rootMidi": 60,
      "path": "/audio/piano-demo/tone-40.wav",
      "sha256": "a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d"
    },
    {
      "rootMidi": 66,
      "path": "/audio/piano-demo/tone-46.wav",
      "sha256": "e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c"
    },
    {
      "rootMidi": 72,
      "path": "/audio/piano-demo/tone-52.wav",
      "sha256": "fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f"
    },
    {
      "rootMidi": 78,
      "path": "/audio/piano-demo/tone-58.wav",
      "sha256": "1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694"
    },
    {
      "rootMidi": 84,
      "path": "/audio/piano-demo/tone-64.wav",
      "sha256": "189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb"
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
  return { url: nearest.path, rootMidi: nearest.rootMidi, shift };
}
