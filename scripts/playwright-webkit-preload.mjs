import Module from "node:module";
import { readFileSync } from "node:fs";
import {
  patchWebkitCoreBundleSource,
  resolvePlaywrightCompatContext,
  shouldEnableWebkitCompat,
} from "./playwright-webkit-compat.mjs";

const installKey = Symbol.for("golden-ear.playwright-webkit-compat-installed");

if (!globalThis[installKey]) {
  globalThis[installKey] = true;

  const context = resolvePlaywrightCompatContext(import.meta.url);
  if (shouldEnableWebkitCompat(context)) {
    const originalJsLoader = Module._extensions[".js"];
    Module._extensions[".js"] = function patchedJsLoader(module, filename) {
      if (filename === context.coreBundlePath) {
        const source = readFileSync(filename, "utf8");
        const patched = patchWebkitCoreBundleSource(source);
        module._compile(patched, filename);
        return;
      }

      originalJsLoader(module, filename);
    };
  }
}
