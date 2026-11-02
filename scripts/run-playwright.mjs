import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  buildNodeOptions,
  resolvePlaywrightCliPath,
} from "./playwright-webkit-compat.mjs";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const preloadPath = path.join(__dirname, "playwright-webkit-preload.mjs");
const playwrightPackagePath = require.resolve("playwright/package.json");
const playwrightPackage = require(playwrightPackagePath);
const cliPath = resolvePlaywrightCliPath(
  playwrightPackagePath,
  playwrightPackage.bin.playwright,
);

function withCompatNodeOptions(env) {
  const compatOption = buildNodeOptions(preloadPath);
  return {
    ...env,
    NODE_OPTIONS: [env.NODE_OPTIONS, compatOption].filter(Boolean).join(" "),
  };
}

function runNode(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env,
    });

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal);
        return;
      }
      resolve(code ?? 1);
    });
  });
}

async function main() {
  const [command = "test", ...args] = process.argv.slice(2);
  const env = withCompatNodeOptions(process.env);

  if (command === "bare-webkit-check") {
    const code = await runNode([
      "--input-type=module",
      "-e",
      'import { webkit } from "playwright"; const browser = await webkit.launch({ headless: true }); const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await context.newPage(); console.log(await page.evaluate(() => navigator.userAgent)); await browser.close();',
    ], env);
    process.exit(code);
  }

  const code = await runNode([cliPath, command, ...args], env);
  process.exit(code);
}

await main();
