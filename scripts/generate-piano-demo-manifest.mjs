import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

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
  const bytes = await readFile(resolve(root, "apps/pwa/public/audio/piano-demo", name));
  samples.push({
    rootMidi,
    path: `/audio/piano-demo/${name}`,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}

const source = `import type { ResolvedSampleV1, SampleManifestV1 } from "./types";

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
  return { url: nearest.path, rootMidi: nearest.rootMidi, shift };
}
`;

await writeFile(resolve(root, "packages/core/src/audio/piano-demo-manifest.ts"), source);
console.log(`PASS generated piano demo manifest for ${samples.length} exact WAV files`);
