import { expect, test, type Page } from "@playwright/test";

const webkitOfflineSkipReason =
  "Playwright 1.64.1 + macOS 14 WebKit offline navigation runtime failure; real Safari/iPhone acceptance moved to Task 8 by user approval";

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
  expect(new URL(sampleRequest.url()).pathname).toMatch(/^\/audio\/piano-demo\/tone-\d+\.wav$/);
});

test("restarts training offline after an online warm reopen", async ({ page, context, browserName }) => {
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
  expect(new URL(onlineRequest.url()).pathname).toMatch(/^\/audio\/piano-demo\/tone-\d+\.wav$/);

  await context.setOffline(true);
  await page.reload();

  await page.getByRole("button", { name: /调内音级/ }).click();

  const offlineRequestPromise = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return request.method() === "GET" && url.pathname.startsWith("/audio/piano-demo/");
  });

  await page.getByRole("button", { name: "开始训练" }).click();
  const offlineRequest = await offlineRequestPromise;
  await expect(page.getByRole("button", { name: "1级" })).toBeVisible();
  expect(new URL(offlineRequest.url()).pathname).toMatch(/^\/audio\/piano-demo\/tone-\d+\.wav$/);
});
