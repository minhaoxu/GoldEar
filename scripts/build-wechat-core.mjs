import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const root = process.cwd();
const output = resolve(root, "apps/wechat-mini/miniprogram/shared-generated");
const expectedSuffix = ["apps", "wechat-mini", "miniprogram", "shared-generated"].join(sep);
if (!output.startsWith(`${root}${sep}`) || !output.endsWith(expectedSuffix)) {
  throw new Error(`unsafe-generated-output:${output}`);
}

await rm(output, { recursive: true, force: true });

const require = createRequire(import.meta.url);
const tsc = require.resolve("typescript/lib/tsc.js");
const result = spawnSync(process.execPath, [tsc, "-p", "apps/wechat-mini/tsconfig.shared.json"], {
  cwd: root,
  encoding: "utf8",
  stdio: "pipe",
});
if (result.status !== 0) {
  process.stderr.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exit(result.status ?? 1);
}

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  }));
  return nested.flat();
}

const generated = (await files(output)).filter((path) => path.endsWith(".js")).sort();
const manifest = [];
for (const path of generated) {
  const bytes = await readFile(path);
  manifest.push({
    path: relative(output, path).split(sep).join("/"),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
await writeFile(resolve(output, "manifest.json"), `${JSON.stringify({ files: manifest }, null, 2)}\n`);
console.log(`PASS generated ${generated.length} shared WeChat modules`);
