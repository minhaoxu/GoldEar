import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const miniRoot = resolve(import.meta.dirname, "../miniprogram");

function selectorRule(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "s"))?.[1] ?? "";
}

describe("native Mini Program layout contract", () => {
  it("resets native buttons into a stable centered border box", async () => {
    const source = await readFile(resolve(miniRoot, "app.wxss"), "utf8");
    const button = selectorRule(source, "button");

    expect(button).toMatch(/box-sizing:\s*border-box/);
    expect(button).toMatch(/display:\s*flex/);
    expect(button).toMatch(/align-items:\s*center/);
    expect(button).toMatch(/justify-content:\s*center/);
    expect(button).toMatch(/min-width:\s*0/);
    expect(button).toMatch(/min-height:\s*88rpx/);
    expect(button).toMatch(/margin:\s*0/);
    expect(button).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("constrains page width and prevents grid content from widening its track", async () => {
    const source = await readFile(resolve(miniRoot, "app.wxss"), "utf8");

    expect(selectorRule(source, ".page-shell")).toMatch(/max-width:\s*560px/);
    expect(selectorRule(source, ".page-shell")).toMatch(/margin:\s*0 auto/);
    expect(selectorRule(source, ".choice-grid")).toMatch(/repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(source).not.toMatch(/\.choice-grid\s*>\s*\*/);
    expect(selectorRule(source, ".range-field")).toMatch(/min-width:\s*0/);
    expect(source).toMatch(/@media\s*\(max-width:\s*350px\)/);
  });

  it("aligns form controls and keeps shared action rows evenly sized", async () => {
    const source = await readFile(resolve(miniRoot, "app.wxss"), "utf8");
    const choice = selectorRule(source, ".choice");
    const picker = selectorRule(source, ".picker");

    expect(choice).toMatch(/display:\s*flex/);
    expect(choice).toMatch(/align-items:\s*center/);
    expect(choice).toMatch(/min-height:\s*88rpx/);
    expect(picker).toMatch(/display:\s*flex/);
    expect(picker).toMatch(/align-items:\s*center/);
    expect(picker).toMatch(/width:\s*100%/);
    expect(picker).toMatch(/min-height:\s*88rpx/);
    expect(selectorRule(source, ".actions button")).toMatch(/flex:\s*1 1 0/);
    expect(selectorRule(source, ".pill-row button")).toMatch(/flex:\s*1 1 0/);
    expect(selectorRule(source, ".full-width")).toMatch(/width:\s*100%/);
  });

  it("gives home cards and configuration controls stable semantic hooks", async () => {
    const [homeStyle, scaleTemplate, intervalTemplate] = await Promise.all([
      readFile(resolve(miniRoot, "pages/home/home.wxss"), "utf8"),
      readFile(resolve(miniRoot, "pages/scale-degree-config/scale-degree-config.wxml"), "utf8"),
      readFile(resolve(miniRoot, "pages/interval-config/interval-config.wxml"), "utf8"),
    ]);

    expect(selectorRule(homeStyle, ".module-card")).toMatch(/box-sizing:\s*border-box/);
    expect(selectorRule(homeStyle, ".module-card")).toMatch(/width:\s*100%/);
    expect(selectorRule(homeStyle, ".module-card")).toMatch(/justify-content:\s*stretch/);
    expect(selectorRule(homeStyle, ".module-card")).toMatch(/justify-items:\s*start/);
    expect(scaleTemplate.match(/class="range-field"/g)).toHaveLength(2);
    expect(intervalTemplate.match(/class="range-field"/g)).toHaveLength(2);
    expect(scaleTemplate).toContain("item.checked ? 'selected' : ''");
    expect(intervalTemplate).toContain("item.checked ? 'selected' : ''");
    expect(scaleTemplate).toContain("config.questionCount === item ? 'selected' : ''");
    expect(intervalTemplate).toContain("config.questionCount === item ? 'selected' : ''");
    for (const value of ["tonic", "scale", "I-V-I"]) {
      expect(scaleTemplate).toContain(`config.hintKind === '${value}' ? 'selected' : ''`);
    }
  });

  it("keeps training headers, answers, and feedback stable across dynamic phases", async () => {
    const [template, style] = await Promise.all([
      readFile(resolve(miniRoot, "pages/training/training.wxml"), "utf8"),
      readFile(resolve(miniRoot, "pages/training/training.wxss"), "utf8"),
    ]);

    expect(template).toContain('class="training-progress"');
    expect(template).toContain('class="training-exit"');
    expect(template).toContain('class="card feedback-card"');
    expect(template).toContain('class="feedback-control"');
    expect(selectorRule(style, ".training-top")).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*1fr\) auto/,
    );
    expect(selectorRule(style, ".answer-grid")).toMatch(
      /repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
    );
    expect(selectorRule(style, ".feedback-control button")).toMatch(/width:\s*100%/);
  });

  it("makes statistics, settings, and the update prompt responsive", async () => {
    const [statisticsStyle, settingsStyle, updateStyle] = await Promise.all([
      readFile(resolve(miniRoot, "pages/statistics/statistics.wxss"), "utf8"),
      readFile(resolve(miniRoot, "pages/settings/settings.wxss"), "utf8"),
      readFile(resolve(miniRoot, "components/update-prompt/update-prompt.wxss"), "utf8"),
    ]);

    expect(selectorRule(statisticsStyle, ".statistics-header")).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*1fr\) auto/,
    );
    expect(selectorRule(statisticsStyle, ".statistics-header button")).toMatch(
      /white-space:\s*nowrap/,
    );
    expect(selectorRule(statisticsStyle, ".point-copy")).toMatch(/flex-wrap:\s*wrap/);
    expect(settingsStyle).toMatch(/overflow-wrap:\s*anywhere/);
    expect(selectorRule(updateStyle, ".update-prompt")).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*1fr\) auto/,
    );
    expect(statisticsStyle).toMatch(/@media\s*\(max-width:\s*350px\)/);
    expect(updateStyle).toMatch(/@media\s*\(max-width:\s*350px\)/);
  });

  it("keeps custom navigation readable capsule-safe and compiler-safe", async () => {
    const [template, style] = await Promise.all([
      readFile(resolve(miniRoot, "components/app-navigation/app-navigation.wxml"), "utf8"),
      readFile(resolve(miniRoot, "components/app-navigation/app-navigation.wxss"), "utf8"),
    ]);
    const title = selectorRule(style, ".app-navigation__title");
    const back = selectorRule(style, ".app-navigation__back");
    const row = selectorRule(style, ".app-navigation__row");

    expect(template).toContain("{{titleSidePadding}}px");
    expect(title).toMatch(/font-size:\s*38rpx/);
    expect(title).toMatch(/font-weight:\s*700/);
    expect(title).toMatch(/white-space:\s*nowrap/);
    expect(title).toMatch(/text-overflow:\s*ellipsis/);
    expect(back).toMatch(/width:\s*88rpx/);
    expect(back).toMatch(/height:\s*88rpx/);
    expect(back).toMatch(/min-width:\s*44px/);
    expect(back).toMatch(/min-height:\s*44px/);
    expect(row).toMatch(/min-height:\s*88rpx/);
    expect(`${template}\n${style}`).not.toMatch(/>\s*\*/);
  });

  it("keeps the custom tab bar readable touchable and safe-area aware", async () => {
    const [template, style] = await Promise.all([
      readFile(resolve(miniRoot, "custom-tab-bar/index.wxml"), "utf8"),
      readFile(resolve(miniRoot, "custom-tab-bar/index.wxss"), "utf8"),
    ]);
    const bar = selectorRule(style, ".custom-tab-bar");
    const item = selectorRule(style, ".custom-tab-bar__item");
    const selected = selectorRule(style, ".custom-tab-bar__item--selected");

    expect(template.match(/class="custom-tab-bar__item/g)).toHaveLength(1);
    expect(template).toContain("wx:for=\"{{items}}\"");
    expect(template).not.toContain("<image");
    expect(bar).toMatch(/padding-bottom:\s*env\(safe-area-inset-bottom\)/);
    expect(item).toMatch(/height:\s*88rpx/);
    expect(item).toMatch(/min-height:\s*44px/);
    expect(item).toMatch(/font-size:\s*28rpx/);
    expect(item).toMatch(/font-weight:\s*600/);
    expect(selected).toMatch(/font-weight:\s*700/);
    expect(selected).toMatch(/color:\s*#a47a29/);
  });

  it("lets the complete page own viewport height without forced shell overscroll", async () => {
    const source = await readFile(resolve(miniRoot, "app.wxss"), "utf8");
    expect(selectorRule(source, "page")).toMatch(/min-height:\s*100vh/);
    expect(selectorRule(source, ".page-shell")).not.toMatch(/min-height:\s*100vh/);
  });
});
