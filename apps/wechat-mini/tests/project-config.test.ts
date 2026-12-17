import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(resolve(projectRoot, path), "utf8")) as Record<string, unknown>;
}

describe("native Mini Program project", () => {
  it("uses a safe tourist project and the supported WebAudio base library", async () => {
    const project = await readJson("project.config.json");
    expect(project).toMatchObject({
      appid: "touristappid",
      compileType: "miniprogram",
      libVersion: "2.19.0",
      miniprogramRoot: "miniprogram/",
      setting: {
        urlCheck: false,
        useCompilerPlugins: ["typescript"],
      },
    });
    expect(JSON.stringify(project)).not.toMatch(/(?:secret|credential|privateKey)/i);
    const privateExample = await readJson("project.private.config.json.example");
    expect(privateExample).toMatchObject({ setting: { urlCheck: true } });
  });

  it("registers the six exact pages and three PWA-equivalent tabs", async () => {
    const app = await readJson("miniprogram/app.json");
    expect(app.pages).toEqual([
      "pages/home/home",
      "pages/scale-degree-config/scale-degree-config",
      "pages/interval-config/interval-config",
      "pages/training/training",
      "pages/statistics/statistics",
      "pages/settings/settings",
    ]);
    expect(app.tabBar).toMatchObject({
      custom: true,
      list: [
        { pagePath: "pages/home/home", text: "训练" },
        { pagePath: "pages/statistics/statistics", text: "统计" },
        { pagePath: "pages/settings/settings", text: "设置" },
      ],
    });
    expect(JSON.stringify(app.tabBar)).not.toContain("iconPath");
    expect(app.window).toMatchObject({ navigationStyle: "custom" });
  });

  it("wires production audio to the bundled v2 path without a remote base URL", async () => {
    const [services, runtime] = await Promise.all([
      readFile(resolve(projectRoot, "miniprogram/runtime/services.ts"), "utf8"),
      readFile(resolve(projectRoot, "miniprogram/config/runtime.ts"), "utf8"),
    ]);
    expect(services).toContain('bundledBasePath: "assets/audio/piano-demo-v2"');
    expect(`${services}\n${runtime}`).not.toContain("PIANO_DEMO_BASE_URL");
  });
});
