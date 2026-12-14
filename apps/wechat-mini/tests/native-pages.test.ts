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
});
