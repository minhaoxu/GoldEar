import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    __goldenEarE2E?: {
      randomValues: number[];
      now(): number;
      randomUUID(): string;
      audio: {
        completeNext: (() => void) | null;
        lastPlan: unknown;
        playCount: number;
      };
      failSaveAttemptsRemaining: number;
      failCreateSessionsRemaining: number;
    };
  }
}

const webkitOfflineSkipReason =
  "Playwright 1.64.1 + macOS 14 WebKit offline navigation runtime failure; real Safari/iPhone acceptance moved to Task 8 by user approval";
const exactPianoDemoPaths = new Set([
  "/audio/piano-demo/tone-28.wav",
  "/audio/piano-demo/tone-34.wav",
  "/audio/piano-demo/tone-40.wav",
  "/audio/piano-demo/tone-46.wav",
  "/audio/piano-demo/tone-52.wav",
  "/audio/piano-demo/tone-58.wav",
  "/audio/piano-demo/tone-64.wav",
]);

async function readSwControl(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return {
      ready: registration.active?.scriptURL ?? null,
      controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    };
  });
}

async function ensureSwControlsCurrentPage(page: Page) {
  const initial = await readSwControl(page);
  if (initial.controller) {
    return initial;
  }

  await page.reload();
  await page.waitForLoadState("load");

  const reloaded = await readSwControl(page);
  expect(reloaded.ready).not.toBeNull();
  expect(
    reloaded.controller,
    `Expected current page to be SW-controlled before offline reload, got ${JSON.stringify(reloaded)}`,
  ).not.toBeNull();
  return reloaded;
}

function expectExactDemoSubsetPath(pathname: string, label: string) {
  expect(
    exactPianoDemoPaths.has(pathname),
    `${label} must belong to the committed 7-WAV piano demo subset; got ${pathname}`,
  ).toBe(true);
}

async function installDeterministicBridge(page: Page, options: {
  failFirstSaveAttempt?: boolean;
  failFirstCreateSession?: boolean;
} = {}) {
  await page.addInitScript(({ failFirstSaveAttempt, failFirstCreateSession }) => {
    if (!window.sessionStorage.getItem("golden-ear:e2e-cleared")) {
      window.localStorage.clear();
      window.indexedDB.deleteDatabase("golden-ear");
      window.sessionStorage.setItem("golden-ear:e2e-cleared", "1");
    }
    let now = 1_800_000_000_000;
    let id = 0;
    window.__goldenEarE2E = {
      randomValues: [
        0.99, // keep the two-degree shuffle order at [1, 2]
        0.01, // first target MIDI index
        0.20,
        0.20,
      ],
      now() {
        now += 250;
        return now;
      },
      randomUUID() {
        id += 1;
        return `e2e-${String(id).padStart(4, "0")}`;
      },
      audio: {
        completeNext: null,
        lastPlan: null,
        playCount: 0,
      },
      failSaveAttemptsRemaining: failFirstSaveAttempt ? 1 : 0,
      failCreateSessionsRemaining: failFirstCreateSession ? 1 : 0,
    };
  }, options);
}

async function configureTwoDegreeTraining(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /调内音级/ }).click();
  for (const degree of ["3级", "4级", "5级", "6级", "7级"]) {
    await page.getByRole("checkbox", { name: degree }).uncheck();
  }
  await page.getByRole("button", { name: "开始训练" }).click();
}

async function completeControlledPlayback(page: Page) {
  await page.waitForFunction(() => Boolean(window.__goldenEarE2E?.audio.completeNext));
  await page.evaluate(() => window.__goldenEarE2E?.audio.completeNext?.());
}

async function expectSavedStats(page: Page, included: number, correct: number, accuracy: string) {
  await expect(page.getByText(`已保存有效题数：${included}`)).toBeVisible();
  await expect(page.getByText(`答对题数：${correct}`)).toBeVisible();
  await expect(page.getByText(`相同配置正确率：${accuracy}`)).toBeVisible();
}

test("starts training with production piano demo sample requests", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /调内音级/ }).click();

  const sampleRequestPromise = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return request.method() === "GET" && url.pathname.startsWith("/audio/piano-demo/");
  });

  await page.getByRole("button", { name: "开始训练" }).click();

  const sampleRequest = await sampleRequestPromise;
  await expect(page.getByRole("button", { name: "1级" })).toBeVisible();
  expectExactDemoSubsetPath(
    new URL(sampleRequest.url()).pathname,
    "Online sample-path request",
  );
});

test("saves one scale-degree attempt and reloads exact-fingerprint stats", async ({ page }) => {
  await installDeterministicBridge(page);
  await configureTwoDegreeTraining(page);

  await expect(page.getByText("正在播放，请仔细听")).toBeVisible();
  await expect(page.getByRole("button", { name: "1级" })).toBeHidden();

  await completeControlledPlayback(page);
  await expect(page.getByRole("button", { name: "1级" })).toBeVisible();
  await page.getByRole("button", { name: "1级" }).click();

  await expect(page.getByText("答案已保存")).toBeVisible();
  await expect(page.getByText("答对了")).toBeVisible();
  await expect(page.getByText("你的答案：1级")).toBeVisible();

  await page.getByRole("button", { name: "退出训练" }).click();
  await expect(page.getByRole("heading", { name: "训练结束" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "统计" }).click();
  await expectSavedStats(page, 1, 1, "100%");
});

test("blocks progression on one failed save and retries without double counting", async ({ page }) => {
  await installDeterministicBridge(page, { failFirstSaveAttempt: true });
  await configureTwoDegreeTraining(page);
  await completeControlledPlayback(page);

  await page.getByRole("button", { name: "1级" }).click();
  await expect(page.getByText("保存失败，本题尚未计入统计")).toBeVisible();
  await expect(page.getByText("已保存有效题数：0 / 10")).toBeVisible();
  await expect(page.getByRole("button", { name: "下一题" })).toBeDisabled();

  await page.getByRole("button", { name: "重试保存" }).click();
  await expect(page.getByText("答案已保存")).toBeVisible();
  await expect(page.getByText("已保存有效题数：1 / 10")).toBeVisible();
});

test("unlocks navigation after failed unlimited session creation and local exit", async ({ page }) => {
  await installDeterministicBridge(page, { failFirstCreateSession: true });
  await page.goto("/");
  await page.getByRole("button", { name: /调内音级/ }).click();
  await page.getByRole("radio", { name: "不限", exact: true }).click();
  await page.getByRole("button", { name: "开始训练" }).click();
  await expect(page.getByRole("alert")).toHaveText(/无法开始训练/);
  await expect(page.getByRole("status")).toHaveText("正在准备训练…");
  await expect(page.getByRole("button", { name: "统计", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => window.__goldenEarE2E?.audio.playCount)).toBe(0);
  await page.getByRole("button", { name: "退出训练" }).click();
  await expect(page.getByRole("heading", { name: "训练结束", exact: true })).toBeVisible();
  for (const name of ["训练", "统计", "设置"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
  }
  await page.getByRole("button", { name: "统计", exact: true }).click();
  await expect(page.getByRole("heading", { name: "练习表现" })).toBeVisible();
  await page.getByRole("button", { name: "训练", exact: true }).click();
  await expect(page.getByRole("button", { name: /调内音级/ })).toBeVisible();
});

test("restarts training offline after an online warm reload", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", webkitOfflineSkipReason);

  await page.goto("/");
  const swControl = await ensureSwControlsCurrentPage(page);
  expect(swControl.ready).not.toBeNull();
  expect(swControl.controller).not.toBeNull();

  await page.getByRole("button", { name: /调内音级/ }).click();

  const onlineRequestPromise = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return request.method() === "GET" && url.pathname.startsWith("/audio/piano-demo/");
  });

  await page.getByRole("button", { name: "开始训练" }).click();
  const onlineRequest = await onlineRequestPromise;
  await expect(page.getByRole("button", { name: "1级" })).toBeVisible();
  expectExactDemoSubsetPath(
    new URL(onlineRequest.url()).pathname,
    "Chromium online warm request",
  );

  await context.setOffline(true);
  await page.reload();
  const offlineReloadedControl = await readSwControl(page);
  expect(offlineReloadedControl.ready).not.toBeNull();
  expect(
    offlineReloadedControl.controller,
    `Expected offline reloaded page to remain SW-controlled, got ${JSON.stringify(offlineReloadedControl)}`,
  ).not.toBeNull();

  await page.getByRole("button", { name: /调内音级/ }).click();

  const offlineRequestPromise = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return request.method() === "GET" && url.pathname.startsWith("/audio/piano-demo/");
  });

  await page.getByRole("button", { name: "开始训练" }).click();
  const offlineRequest = await offlineRequestPromise;
  await expect(page.getByRole("button", { name: "1级" })).toBeVisible();
  expectExactDemoSubsetPath(
    new URL(offlineRequest.url()).pathname,
    "Chromium offline reload request",
  );
});
