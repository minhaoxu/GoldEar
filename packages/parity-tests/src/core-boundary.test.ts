import { access, readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const coreRoot = resolve(process.cwd(), "../core/src");

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    if (entry.isDirectory()) return sourceFiles(resolve(directory, entry.name));
    return Promise.resolve(entry.name.endsWith(".ts") ? [resolve(directory, entry.name)] : []);
  }));
  return nested.flat();
}

describe("core boundary", () => {
  it("contains the required shared modules", async () => {
    const required = [
      "audio/types.ts",
      "domain/music.ts",
      "features/interval/exercise.ts",
      "features/scale-degree/exercise.ts",
      "session/reducer.ts",
      "statistics/recent-training.ts",
    ];
    await expect(Promise.all(required.map((path) => access(resolve(coreRoot, path))))).resolves.toBeDefined();
  });

  it("has no browser, React, idb, or WeChat runtime imports", async () => {
    const files = await sourceFiles(coreRoot);
    const content = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");
    expect(content).not.toMatch(/from ["'](?:react|react-dom|idb)["']/);
    expect(content).not.toMatch(/\b(?:window|document|navigator|indexedDB|wx)\b/);
  });
});
