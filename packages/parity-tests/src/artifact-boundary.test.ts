import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { access, readFile, readdir } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../..");
const miniRoot = resolve(root, "apps/wechat-mini/miniprogram");
const generatedRoot = resolve(miniRoot, "shared-generated");
const execFileAsync = promisify(execFile);

async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  }));
  return nested.flat();
}

describe("artifact boundaries", () => {
  it("keeps only the seven approved v2 WAVs in the Mini Program artifact", async () => {
    const miniFiles = await files(miniRoot);
    const wavFiles = miniFiles.filter((path) => path.toLowerCase().endsWith(".wav")).sort();
    expect(wavFiles.map((path) => relative(miniRoot, path).split(sep).join("/"))).toEqual([
      "assets/audio/piano-demo-v2/tone-28.wav",
      "assets/audio/piano-demo-v2/tone-34.wav",
      "assets/audio/piano-demo-v2/tone-40.wav",
      "assets/audio/piano-demo-v2/tone-46.wav",
      "assets/audio/piano-demo-v2/tone-52.wav",
      "assets/audio/piano-demo-v2/tone-58.wav",
      "assets/audio/piano-demo-v2/tone-64.wav",
    ]);
    for (const path of wavFiles) {
      const canonical = resolve(root, "packages/audio-assets/piano-demo-v2", path.split(sep).at(-1) as string);
      expect(await readFile(path)).toEqual(await readFile(canonical));
    }
    await expect(access(resolve(root, "apps/pwa/resource"))).rejects.toThrow();
    await expect(access(resolve(root, "apps/wechat-mini/resource"))).rejects.toThrow();
    await expect(access(resolve(root, "packages/core/resource"))).rejects.toThrow();
    const privateConfig = "apps/wechat-mini/project.private.config.json";
    const tracked = await execFileAsync("git", ["ls-files", "--full-name", privateConfig], { cwd: root });
    expect(tracked.stdout.trim()).toBe("");
    await expect(execFileAsync("git", ["check-ignore", "-q", privateConfig], { cwd: root })).resolves.toBeDefined();
  });

  it("byte-verifies every generated shared-core module", async () => {
    const manifest = JSON.parse(await readFile(resolve(generatedRoot, "manifest.json"), "utf8")) as {
      files: Array<{ path: string; sha256: string }>;
    };
    expect(manifest.files.length).toBeGreaterThan(20);
    for (const entry of manifest.files) {
      const path = resolve(generatedRoot, entry.path);
      expect(relative(generatedRoot, path).split(sep)[0]).not.toBe("..");
      const actual = createHash("sha256").update(await readFile(path)).digest("hex");
      expect(actual, entry.path).toBe(entry.sha256);
    }
  });

  it("contains no credential-shaped values in committed Mini Program source", async () => {
    const sourceFiles = (await files(resolve(root, "apps/wechat-mini")))
      .filter((path) => !path.includes(`${sep}shared-generated${sep}`));
    const content = (await Promise.all(sourceFiles.map((path) => readFile(path, "utf8")))).join("\n");
    expect(content).not.toMatch(/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/);
    expect(content).not.toMatch(/\bAppSecret\s*[:=]\s*["'][^"']+["']/i);
  });
});
