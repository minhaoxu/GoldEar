import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../miniprogram");
const pages = [
  "home/home",
  "scale-degree-config/scale-degree-config",
  "interval-config/interval-config",
  "training/training",
  "statistics/statistics",
  "settings/settings",
] as const;

describe("native page artifacts", () => {
  it("provides source, template, style, and config for every registered page", async () => {
    const required = pages.flatMap((page) => ["ts", "wxml", "wxss", "json"].map((extension) =>
      resolve(root, "pages", `${page}.${extension}`)));
    await expect(Promise.all(required.map((path) => access(path)))).resolves.toBeDefined();
  });

  it("binds every WXML event to a page method and contains no implementation markers", async () => {
    for (const page of pages) {
      const [source, template] = await Promise.all([
        readFile(resolve(root, "pages", `${page}.ts`), "utf8"),
        readFile(resolve(root, "pages", `${page}.wxml`), "utf8"),
      ]);
      const bindings = Array.from(template.matchAll(/bind(?:tap|change|apply)="([A-Za-z][A-Za-z0-9]*)"/g), (match) => match[1] as string);
      for (const binding of bindings) {
        expect(source, `${page} must implement ${binding}`).toContain(`${binding}(`);
      }
      expect(`${source}\n${template}`).not.toMatch(/\b(?:TODO|FIXME|TBD)\b/);
    }
  });

  it("keeps the critical PWA copy in native templates", async () => {
    const templates = await Promise.all(pages.map((page) => readFile(resolve(root, "pages", `${page}.wxml`), "utf8")));
    const copy = templates.join("\n");
    for (const phrase of ["调内音级", "音程", "开始训练", "退出训练", "练习表现", "重置统计数据", "播放诊断音", "音频离线缓存"]) {
      expect(copy).toContain(phrase);
    }
  });

  it("keeps 44 CSS-pixel touch targets and visible interaction states", async () => {
    const appStyle = await readFile(resolve(root, "app.wxss"), "utf8");
    const pageStyles = await Promise.all(pages.map((page) => readFile(resolve(root, "pages", `${page}.wxss`), "utf8")));
    expect(appStyle).toMatch(/button:active/);
    expect(appStyle).toMatch(/button:focus/);
    expect(pageStyles.join("\n")).not.toMatch(/min-height:\s*(?:[0-7]?\d|8[0-7])rpx/);
  });

  it("wires core WeAnalysis events only at named product transitions", async () => {
    const [services, home, scaleConfig, intervalConfig, training, statistics, settings] = await Promise.all([
      readFile(resolve(root, "runtime/services.ts"), "utf8"),
      readFile(resolve(root, "pages/home/home.ts"), "utf8"),
      readFile(resolve(root, "pages/scale-degree-config/scale-degree-config.ts"), "utf8"),
      readFile(resolve(root, "pages/interval-config/interval-config.ts"), "utf8"),
      readFile(resolve(root, "pages/training/training.ts"), "utf8"),
      readFile(resolve(root, "pages/statistics/statistics.ts"), "utf8"),
      readFile(resolve(root, "pages/settings/settings.ts"), "utf8"),
    ]);

    expect(services).toContain("analytics: AnalyticsReporter");
    expect(services).toContain("const analytics = getAnalytics()");
    expect(services).toContain("return { appStore, analytics,");
    expect(home).toContain("reportTrainingModuleSelect(getAnalytics(), exerciseKind)");
    expect(home).toContain("reportUpdateApplyFailure(getAnalytics(), error)");
    expect(scaleConfig).toContain('reportRuntimeFailure(ready.analytics, "audio_prepare")');
    expect(intervalConfig).toContain('reportRuntimeFailure(ready.analytics, "audio_prepare")');
    expect(training).toContain('"audio_play"');
    expect(training).toContain('"session_create"');
    expect(training).toContain('"session_finish"');
    expect(statistics).toContain("reportStatisticsView(getAnalytics(), selected)");
    expect(statistics).toContain("reportStatisticsReset(getAnalytics())");
    expect(statistics).toContain('reportRuntimeFailure(getAnalytics(), "statistics_load")');
    expect(statistics).toContain('reportRuntimeFailure(getAnalytics(), "statistics_reset")');
    expect(settings).toContain('reportRuntimeFailure(services.analytics, "audio_play")');
    expect(settings).toContain("reportUpdateApplyFailure(services.analytics, error)");
  });

  it("keeps audio cache status visible while release storage details are conditional", async () => {
    const settings = await readFile(resolve(root, "pages/settings/settings.wxml"), "utf8");
    const audioCard = settings.match(/<view class="card"><view class="section-title">音频<\/view>(.*?)<\/view>/s)?.[1] ?? "";
    expect(audioCard).toContain("{{audioCacheState}}");
    expect(settings).toContain('wx:if="{{showStorageDiagnostics}}"');
    expect(settings).toContain("{{storageState}}");
  });

  it("registers and renders the shared custom navigation on every page", async () => {
    for (const page of pages) {
      const [configSource, template] = await Promise.all([
        readFile(resolve(root, "pages", `${page}.json`), "utf8"),
        readFile(resolve(root, "pages", `${page}.wxml`), "utf8"),
      ]);
      const config = JSON.parse(configSource) as {
        usingComponents?: Record<string, string>;
      };
      expect(config.usingComponents?.["app-navigation"]).toBe(
        "/components/app-navigation/app-navigation",
      );
      expect(template).toContain("<app-navigation");
    }
  });

  it("synchronizes the official custom tab bar from the three tab roots", async () => {
    const [home, statistics, settings] = await Promise.all([
      readFile(resolve(root, "pages/home/home.ts"), "utf8"),
      readFile(resolve(root, "pages/statistics/statistics.ts"), "utf8"),
      readFile(resolve(root, "pages/settings/settings.ts"), "utf8"),
    ]);
    expect(home).toContain("syncCustomTabBar(this, 0)");
    expect(statistics).toContain("syncCustomTabBar(this, 1)");
    expect(settings).toContain("syncCustomTabBar(this, 2)");
  });
});
