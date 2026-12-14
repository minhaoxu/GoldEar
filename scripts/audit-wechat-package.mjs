import { readdir, readFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const root = process.cwd();
const packageRoot = resolve(root, "apps/wechat-mini/miniprogram");
const limit = 1250000;
const expectedWavFiles = [
  "assets/audio/piano-demo-v2/tone-28.wav",
  "assets/audio/piano-demo-v2/tone-34.wav",
  "assets/audio/piano-demo-v2/tone-40.wav",
  "assets/audio/piano-demo-v2/tone-46.wav",
  "assets/audio/piano-demo-v2/tone-52.wav",
  "assets/audio/piano-demo-v2/tone-58.wav",
  "assets/audio/piano-demo-v2/tone-64.wav",
];

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  }));
  return nested.flat();
}

const paths = await files(packageRoot);
const relativePaths = paths.map((path) => relative(packageRoot, path).split(sep).join("/"));
const wavFiles = relativePaths.filter((path) => path.toLowerCase().endsWith(".wav")).sort();
if (JSON.stringify(wavFiles) !== JSON.stringify(expectedWavFiles)) {
  throw new Error(`wechat-package-wav-set-mismatch:${wavFiles.join(",")}`);
}

let bytes = 0;
for (const path of paths) bytes += (await readFile(path)).byteLength;
if (bytes >= limit) throw new Error(`wechat-main-package-too-large:${bytes}`);

const wavBytes = (await Promise.all(paths.filter((path) => path.endsWith(".wav")).map((path) => readFile(path)))).reduce((sum, data) => sum + data.byteLength, 0);
if (wavBytes >= 950000) throw new Error(`wechat-package-audio-too-large:${wavBytes}`);

console.log(`PASS WeChat main package ${bytes} bytes; limit ${limit}; WAV files ${wavFiles.length}; WAV bytes ${wavBytes}`);
