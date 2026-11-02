import { expect, test, type Page } from "@playwright/test";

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
