import { access, readdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const required = ["apps/pwa", "apps/wechat-mini", "packages/core", "packages/parity-tests", "docs"];

await Promise.all(required.map((path) => access(resolve(root, path))));

const pwaEntries = await readdir(resolve(root, "apps/pwa"));
if (!pwaEntries.includes("src") || !pwaEntries.includes("public")) {
  throw new Error("pwa-layout-incomplete");
}

for (const forbidden of ["apps/pwa/resource", "apps/wechat-mini/resource", "packages/core/resource"]) {
  try {
    await access(resolve(root, forbidden));
    throw new Error(`protected-resource-copied:${forbidden}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("protected-resource-copied:")) {
      throw error;
    }
  }
}

console.log("PASS workspace layout and resource boundary");
