import { describe, expect, it } from "vitest";
// @ts-expect-error The compat module is a Node-only .mjs script exercised here by focused tests.
const compat = await import("../../scripts/playwright-webkit-compat.mjs");
const {
  PUSH_API_OVERRIDE_STATEMENT,
  buildNodeOptions,
  patchWebkitCoreBundleSource,
  resolvePlaywrightCliPath,
  resolvePackageRelativePath,
  shouldEnableWebkitCompat,
} = compat;

describe("playwright webkit compat", () => {
  it("enables only on darwin 23 with playwright-core 1.64.1", () => {
    expect(shouldEnableWebkitCompat({
      platform: "darwin",
      osRelease: "23.6.0",
      playwrightCoreVersion: "1.64.1",
    })).toBe(true);
    expect(shouldEnableWebkitCompat({
      platform: "darwin",
      osRelease: "24.0.0",
      playwrightCoreVersion: "1.64.1",
    })).toBe(false);
    expect(shouldEnableWebkitCompat({
      platform: "linux",
      osRelease: "6.8.0",
      playwrightCoreVersion: "1.64.1",
    })).toBe(false);
    expect(shouldEnableWebkitCompat({
      platform: "darwin",
      osRelease: "23.6.0",
      playwrightCoreVersion: "1.64.2",
    })).toBe(false);
  });

  it("removes exactly one PushAPIEnabled override statement", () => {
    const source = `before\n${PUSH_API_OVERRIDE_STATEMENT}\nafter`;
    const patched = patchWebkitCoreBundleSource(source);
    expect(patched).not.toContain(PUSH_API_OVERRIDE_STATEMENT);
    expect(patched).toContain("before");
    expect(patched).toContain("after");
  });

  it("fails closed when the expected statement is missing or duplicated", () => {
    expect(() => patchWebkitCoreBundleSource("before\nafter")).toThrow(
      "Expected exactly one PushAPIEnabled overrideSetting statement",
    );
    expect(() => patchWebkitCoreBundleSource(
      `${PUSH_API_OVERRIDE_STATEMENT}\n${PUSH_API_OVERRIDE_STATEMENT}`,
    )).toThrow("Expected exactly one PushAPIEnabled overrideSetting statement");
  });

  it("builds a Node preload option string for wrapper propagation", () => {
    expect(buildNodeOptions("/tmp/preload.mjs")).toBe("--import=file:///tmp/preload.mjs");
  });

  it("resolves the local playwright cli from package metadata", () => {
    expect(resolvePlaywrightCliPath("/repo/node_modules/playwright/package.json", "cli.js")).toBe(
      "/repo/node_modules/playwright/cli.js",
    );
  });

  it("resolves package-relative files without relying on package exports", () => {
    expect(resolvePackageRelativePath("/repo/node_modules/playwright-core/package.json", "lib/coreBundle.js")).toBe(
      "/repo/node_modules/playwright-core/lib/coreBundle.js",
    );
  });
});
