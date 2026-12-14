import { readdir, readFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const root = process.cwd();
const packageRoot = resolve(root, "apps/wechat-mini/miniprogram");
const limit = 2 * 1024 * 1024;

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
const wavFiles = relativePaths.filter((path) => path.toLowerCase().endsWith(".wav"));
if (wavFiles.length > 0) throw new Error(`wechat-package-contains-wav:${wavFiles.join(",")}`);

let bytes = 0;
for (const path of paths) bytes += (await readFile(path)).byteLength;
if (bytes >= limit) throw new Error(`wechat-main-package-too-large:${bytes}`);

console.log(`PASS WeChat main package ${bytes} bytes; limit ${limit}; WAV files 0`);
