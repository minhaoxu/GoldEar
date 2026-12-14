import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../..");

describe("workspace layout", () => {
  it("keeps PWA, Mini Program, core, and parity packages separate", async () => {
    const required = [
      "apps/pwa/src/main.tsx",
      "apps/pwa/public/audio/piano-demo-v2/tone-28.wav",
      "apps/wechat-mini",
      "packages/core/src/index.ts",
      "packages/parity-tests/src/workspace-layout.test.ts",
    ];

    await expect(
      Promise.all(required.map((path) => access(resolve(root, path)))),
    ).resolves.toBeDefined();
  });
});
