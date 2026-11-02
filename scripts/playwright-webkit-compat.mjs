import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

export const TARGET_PLAYWRIGHT_CORE_VERSION = "1.64.1";
export const PUSH_API_OVERRIDE_STATEMENT = 'promises2.push(session.send("Page.overrideSetting", { setting: "PushAPIEnabled", value: !contextOptions.isMobile }));';

export function shouldEnableWebkitCompat({
  platform,
  osRelease,
  playwrightCoreVersion,
}) {
  return platform === "darwin"
    && osRelease.startsWith("23.")
    && playwrightCoreVersion === TARGET_PLAYWRIGHT_CORE_VERSION;
}

export function patchWebkitCoreBundleSource(source) {
  const matches = source.split(PUSH_API_OVERRIDE_STATEMENT).length - 1;
  if (matches !== 1) {
    throw new Error(`Expected exactly one PushAPIEnabled overrideSetting statement, found ${matches}.`);
  }

  return source.replace(
    PUSH_API_OVERRIDE_STATEMENT,
    '/* stripped by scripts/playwright-webkit-preload.mjs for darwin23 + playwright-core 1.64.1 */',
  );
}

export function buildNodeOptions(preloadPath) {
  return `--import=${pathToFileURL(preloadPath).href}`;
}

export function resolvePlaywrightCliPath(packageJsonPath, binRelativePath) {
  return path.join(path.dirname(packageJsonPath), binRelativePath);
}

export function resolvePackageRelativePath(packageJsonPath, relativePath) {
  return path.join(path.dirname(packageJsonPath), relativePath);
}

export function resolvePlaywrightCompatContext(metaUrl) {
  const require = createRequire(metaUrl);
  const playwrightCorePackagePath = require.resolve("playwright-core/package.json");
  const playwrightCoreVersion = JSON.parse(
    readFileSync(playwrightCorePackagePath, "utf8"),
  ).version;
  const coreBundlePath = resolvePackageRelativePath(
    playwrightCorePackagePath,
    "lib/coreBundle.js",
  );

  return {
    platform: os.platform(),
    osRelease: os.release(),
    playwrightCoreVersion,
    coreBundlePath: path.resolve(coreBundlePath),
  };
}
