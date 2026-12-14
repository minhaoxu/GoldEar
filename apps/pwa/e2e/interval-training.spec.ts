import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";

declare global {
  interface Window {
    __goldenEarE2E?: {
      randomValues: number[];
      now(): number;
      randomUUID(): string;
      dbName?: string;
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

const intervalAnswerLabels = ["纯一度", "小三度"] as const;
const deterministicAnswers = [
  "纯一度",
  "小三度",
  "纯一度",
  "小三度",
  "纯一度",
  "小三度",
  "纯一度",
  "小三度",
  "纯一度",
  "小三度",
] as const;
const deterministicRandomValues = Array.from({ length: 15 }, () => 0.99);

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function intervalDbName(testInfo: TestInfo) {
  return `golden-ear-interval-${slug(testInfo.project.name)}-${slug(testInfo.title)}-${testInfo.retry}`;
}

function intervalUuidPrefix(testInfo: TestInfo) {
  return `interval-${slug(testInfo.project.name)}-${testInfo.retry}`;
}

async function installDeterministicBridge(page: Page, options: { dbName: string; uuidPrefix: string }) {
  await page.addInitScript(({ dbName, randomValues, uuidPrefix }) => {
    window.localStorage.clear();
    let now = 1_900_000_000_000;
    let id = 0;
    window.__goldenEarE2E = {
      randomValues,
      dbName,
      now() {
        now += 250;
        return now;
      },
      randomUUID() {
        id += 1;
        return `${uuidPrefix}-${String(id).padStart(4, "0")}`;
      },
      audio: {
        completeNext: null,
        lastPlan: null,
        playCount: 0,
      },
      failSaveAttemptsRemaining: 0,
      failCreateSessionsRemaining: 0,
    };
  }, { dbName: options.dbName, randomValues: deterministicRandomValues, uuidPrefix: options.uuidPrefix });
}

async function deleteIndexedDb(browser: Browser, baseURL: string, dbName: string) {
  const cleanupContext = await browser.newContext();
  const cleanupPage = await cleanupContext.newPage();
  try {
    await cleanupPage.goto(baseURL);
    await cleanupPage.evaluate(async (targetDbName) => {
      await new Promise<void>((resolve, reject) => {
        const request = window.indexedDB.deleteDatabase(targetDbName);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
        request.onblocked = () => reject(new Error("delete-db-blocked"));
      });
    }, dbName);
  } finally {
    await cleanupContext.close();
  }
}

async function configureTwoCandidateIntervalTraining(page: Page, baseURL: string) {
  await page.goto(baseURL);
  await page.getByRole("button", { name: /音程/ }).click();
  for (const name of [
    "小二度",
    "大二度",
    "大三度",
    "纯四度",
    "三全音",
    "纯五度",
    "小六度",
    "大六度",
    "小七度",
    "大七度",
    "纯八度",
  ]) {
    await page.getByRole("checkbox", { name }).uncheck();
  }
  await page.getByRole("button", { name: "开始训练" }).click();
}

async function completeControlledPlayback(page: Page) {
  await page.waitForFunction(() => Boolean(window.__goldenEarE2E?.audio.completeNext));
  await page.evaluate(() => window.__goldenEarE2E?.audio.completeNext?.());
}

async function readPersistedIntervalData(page: Page, dbName: string) {
  return page.evaluate(async (targetDbName) => {
    function readStore<T>(db: IDBDatabase, storeName: string) {
      return new Promise<T[]>((resolve, reject) => {
        const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
        request.onsuccess = () => resolve(request.result as T[]);
        request.onerror = () => reject(request.error ?? new Error(`read-${storeName}-failed`));
      });
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = window.indexedDB.open(targetDbName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("open-db-failed"));
    });
    try {
      const [sessions, attempts] = await Promise.all([
        readStore<Record<string, unknown>>(db, "sessions"),
        readStore<Record<string, unknown>>(db, "attempts"),
      ]);
      return { sessions, attempts };
    } finally {
      db.close();
    }
  }, dbName);
}

test("completes a ten-question interval session with persisted answers", async ({ browser, baseURL }, testInfo) => {
  if (!baseURL) throw new Error("baseURL-required");
  const dbName = intervalDbName(testInfo);
  const uuidPrefix = intervalUuidPrefix(testInfo);
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await installDeterministicBridge(page, { dbName, uuidPrefix });
    await configureTwoCandidateIntervalTraining(page, baseURL);

    for (const [index, answer] of deterministicAnswers.entries()) {
      await expect(page.getByText("正在播放，请仔细听")).toBeVisible();
      for (const label of intervalAnswerLabels) {
        await expect(page.getByRole("button", { name: label })).toHaveCount(0);
      }
      await completeControlledPlayback(page);
      for (const label of intervalAnswerLabels) {
        await expect(page.getByRole("button", { name: label })).toBeVisible();
      }
      await page.getByRole("button", { name: answer }).click();
      await expect(page.getByText("答案已保存")).toBeVisible();
      await expect(page.getByText(`已保存有效题数：${index + 1} / 10`)).toBeVisible();
      await page.getByRole("button", { name: index === 9 ? "结束训练" : "下一题" }).click();
    }

    await expect(page.getByRole("heading", { name: "训练结束" })).toBeVisible();

    const persisted = await readPersistedIntervalData(page, dbName);
    expect(persisted.sessions).toHaveLength(1);
    expect(persisted.attempts).toHaveLength(10);
    expect(persisted.sessions[0]).toMatchObject({
      id: `${uuidPrefix}-0001`,
      exerciseKind: "interval",
      questionCount: 10,
      endedAt: expect.any(Number),
      normalizedConfig: {
        exerciseKind: "interval",
        candidateSet: ["P1", "m3"],
        intervalForms: ["melodicAscending"],
      },
    });
    expect(
      persisted.attempts.map((attempt) => ({
        inclusion: attempt.inclusion,
        userAnswer: attempt.userAnswer,
        exerciseKind: (attempt.question as { exerciseKind?: string }).exerciseKind,
      })),
    ).toEqual(
      deterministicAnswers.map((currentAnswer) => ({
        inclusion: "included",
        userAnswer: currentAnswer === "纯一度" ? "P1" : "m3",
        exerciseKind: "interval",
      })),
    );
  } finally {
    await context.close();
    await deleteIndexedDb(browser, baseURL, dbName);
  }
});
