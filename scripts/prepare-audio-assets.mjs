import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const canonicalRoot = resolve(root, "packages/audio-assets/piano-demo-v2");
const outputRoots = [
  resolve(root, "apps/pwa/public/audio/piano-demo-v2"),
  resolve(root, "apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2"),
];
const assets = [
  ["tone-28.wav", "e012d4e4db34d8b616afde8d4ce11813b69d55eaa6b59835d8a40ec6b85858dc"],
  ["tone-34.wav", "283ff09066ff6fa14d526259c410e08c24bcd078267fa5d92acba5233dfab811"],
  ["tone-40.wav", "dc3844b09d6cf9b8b36cffc7bd92dd8131a87210cc47bb08fd12a15bc01794b1"],
  ["tone-46.wav", "25cbc80d92834a0fcac304119c3669ce316199f31391eccd80de00cd1f7eacd8"],
  ["tone-52.wav", "86dc623823b33cd91cbab8afe3d969ac06b9f43cc98685f9734966a286a0362d"],
  ["tone-58.wav", "b142269ca59cf9c8c296aeddcdc72b53a08fe4b4f970dc4b70fe950277ebb5d7"],
  ["tone-64.wav", "2eda53404e16d371877e1ffa3474a4791955f09433a17a5de5acb15291ff96f1"],
];

const expectedOutputs = [
  ["apps", "pwa", "public", "audio", "piano-demo-v2"].join(sep),
  ["apps", "wechat-mini", "miniprogram", "assets", "audio", "piano-demo-v2"].join(sep),
];

function hash(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

for (const [index, outputRoot] of outputRoots.entries()) {
  if (!outputRoot.startsWith(`${root}${sep}`) || !outputRoot.endsWith(expectedOutputs[index])) {
    throw new Error(`unsafe-audio-output:${outputRoot}`);
  }
  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
}

let totalBytes = 0;
for (const [name, expectedHash] of assets) {
  const canonical = await readFile(resolve(canonicalRoot, name));
  if (canonical.length !== 132344) throw new Error(`canonical-size-mismatch:${name}:${canonical.length}`);
  if (hash(canonical) !== expectedHash) throw new Error(`canonical-sha256-mismatch:${name}`);
  totalBytes += canonical.length;
  for (const outputRoot of outputRoots) {
    const outputPath = resolve(outputRoot, name);
    await writeFile(outputPath, canonical);
    const copied = await readFile(outputPath);
    if (!copied.equals(canonical) || hash(copied) !== expectedHash) {
      throw new Error(`generated-audio-mismatch:${outputPath}`);
    }
  }
}

if (totalBytes >= 950000) throw new Error(`canonical-audio-budget-exceeded:${totalBytes}`);
console.log(`PASS prepared ${assets.length} bundled audio roots; ${totalBytes} canonical bytes; ${outputRoots.length} app targets`);
