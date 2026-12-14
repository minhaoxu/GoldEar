import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";

type SessionSeed = {
  schemaVersion: 1;
  id: string;
  exerciseKind: "scale-degree" | "interval";
  normalizedConfig: {
    version: 1;
    exerciseKind: "scale-degree" | "interval";
    candidateSet: string[];
    tonicPitchClass: number | null;
    hintKind: "tonic" | "scale" | "I-V-I" | null;
    intervalForms: Array<"melodicAscending" | "melodicDescending" | "harmonic">;
    questionRange: {
      minMidi: number;
      maxMidi: number;
    };
    instrumentId: "piano";
    assetVersion: string;
    generatorVersion: string;
    scoringVersion: string;
  };
  configFingerprint: string;
  questionCount?: 10 | 20 | 50;
  startedAt: number;
  endedAt: number | null;
};

type AttemptSeed = {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  configFingerprint: string;
  question: {
    schemaVersion: 1;
    id: string;
    exerciseKind: "scale-degree" | "interval";
    generatorVersion: string;
    configFingerprintPayload: SessionSeed["normalizedConfig"];
    cuePlan: null;
    promptPlan: {
      version: 1;
      instrumentId: "piano";
      assetVersion: string;
      events: unknown[];
    };
    correctAnswer: string;
    musicMetadata: Record<string, unknown>;
  };
  inclusion: "included";
  excludedReason: null;
  userAnswer: string;
  isCorrect: boolean;
  responseMs: number;
  cueReplayCount: number;
  promptReplayCount: number;
  answeredAt: number;
  feedbackPlans: [];
};

declare global {
  interface Window {
    __goldenEarE2E?: {
      dbName?: string;
      seedTrainingData?: (input: {
        sessions: SessionSeed[];
        attempts: AttemptSeed[];
      }) => Promise<void>;
    };
  }
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function dbName(testInfo: TestInfo) {
  return `golden-ear-trends-${slug(testInfo.project.name)}-${slug(testInfo.title)}-${testInfo.retry}`;
}

function baseScaleConfig(questionCount: 10 | 20 = 10) {
  return {
    version: 1 as const,
    exerciseKind: "scale-degree" as const,
    candidateSet: ["1", "2", "3", "4", "5", "6", "7"],
    tonicPitchClass: 0,
    hintKind: "tonic" as const,
    intervalForms: [],
    questionRange: { minMidi: 48, maxMidi: 84 },
    instrumentId: "piano" as const,
    assetVersion: "piano-demo-v2",
    generatorVersion: "scale-degree-v1",
    scoringVersion: "scoring-v1",
    questionCount,
  };
}

function baseIntervalConfig() {
  return {
    version: 1 as const,
    exerciseKind: "interval" as const,
    candidateSet: ["P1", "m3"],
    tonicPitchClass: null,
    hintKind: null,
    intervalForms: ["melodicAscending" as const],
    questionRange: { minMidi: 48, maxMidi: 84 },
    instrumentId: "piano" as const,
    assetVersion: "piano-demo-v2",
    generatorVersion: "interval-v1",
    scoringVersion: "scoring-v1",
  };
}

function sessionSeed(input: {
  id: string;
  exerciseKind?: "scale-degree" | "interval";
  questionCount?: 10 | 20 | 50;
  endedAt: number | null;
  startedAt: number;
}): SessionSeed {
  const exerciseKind = input.exerciseKind ?? "scale-degree";
  const normalizedConfig = exerciseKind === "interval"
    ? baseIntervalConfig()
    : baseScaleConfig(input.questionCount ?? 10);
  return {
    schemaVersion: 1,
    id: input.id,
    exerciseKind,
    normalizedConfig,
    configFingerprint: `${input.id}:fingerprint`,
    questionCount: input.questionCount,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
  };
}

function attemptSeeds(input: {
  session: SessionSeed;
  count: number;
  correct: number;
}): AttemptSeed[] {
  return Array.from({ length: input.count }, (_, index) => ({
    schemaVersion: 1,
    id: `${input.session.id}:attempt:${index}`,
    sessionId: input.session.id,
    configFingerprint: input.session.configFingerprint,
    question: {
      schemaVersion: 1,
      id: `${input.session.id}:question:${index}`,
      exerciseKind: input.session.exerciseKind,
      generatorVersion: input.session.exerciseKind === "interval" ? "interval-v1" : "scale-degree-v1",
      configFingerprintPayload: input.session.normalizedConfig,
      cuePlan: null,
      promptPlan: {
        version: 1,
        instrumentId: "piano",
        assetVersion: "piano-demo-v2",
        events: [],
      },
      correctAnswer: "answer",
      musicMetadata: {},
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < input.correct ? "answer" : "wrong",
    isCorrect: index < input.correct,
    responseMs: 500,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: input.session.startedAt + index + 1,
    feedbackPlans: [],
  }));
}

async function installBridge(page: Page, targetDbName: string) {
  await page.addInitScript(({ seedDbName }) => {
    window.localStorage.clear();
    window.localStorage.setItem("golden-ear:last-config:scale-degree", JSON.stringify({
      schemaVersion: 1,
      config: {
        tonicPitchClass: 0,
        candidateSet: [1, 2, 3, 4, 5, 6, 7],
        hintKind: "tonic",
        questionRange: { minMidi: 48, maxMidi: 84 },
        instrumentId: "piano",
        assetVersion: "piano-demo-v2",
        questionCount: 20,
      },
    }));
    window.localStorage.setItem("golden-ear:last-config:interval", JSON.stringify({
      schemaVersion: 1,
      config: {
        candidateSet: ["P1", "m3"],
        forms: ["melodicAscending"],
        questionRange: { minMidi: 48, maxMidi: 84 },
        instrumentId: "piano",
        assetVersion: "piano-demo-v2",
        questionCount: 10,
      },
    }));
    window.__goldenEarE2E = { dbName: seedDbName };
  }, { seedDbName: targetDbName });
}

async function deleteIndexedDb(browser: Browser, baseURL: string, targetDbName: string) {
  const cleanupContext = await browser.newContext();
  const cleanupPage = await cleanupContext.newPage();
  try {
    await cleanupPage.goto(baseURL);
    await cleanupPage.evaluate(async (db) => {
      await new Promise<void>((resolve, reject) => {
        const request = window.indexedDB.deleteDatabase(db);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
        request.onblocked = () => reject(new Error("delete-db-blocked"));
      });
    }, targetDbName);
  } finally {
    await cleanupContext.close();
  }
}

test("shows recent trends across kinds and clears them on reset while preserving last configs", async ({ browser, baseURL }, testInfo) => {
  if (!baseURL) throw new Error("baseURL-required");
  const targetDbName = dbName(testInfo);
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await installBridge(page, targetDbName);
    await page.goto(baseURL);
    expect(await page.evaluate(() => typeof window.__goldenEarE2E?.seedTrainingData)).toBe("function");

    const scaleIncomplete = sessionSeed({
      id: "scale-open",
      questionCount: 10,
      startedAt: 1_900_000_000_000,
      endedAt: null,
    });
    const scaleEarly = sessionSeed({
      id: "scale-10",
      questionCount: 10,
      startedAt: 1_900_000_000_100,
      endedAt: 1_900_000_000_200,
    });
    const scaleLate = sessionSeed({
      id: "scale-20",
      questionCount: 20,
      startedAt: 1_900_000_000_300,
      endedAt: 1_900_000_000_400,
    });
    const intervalComplete = sessionSeed({
      id: "interval-10",
      exerciseKind: "interval",
      questionCount: 10,
      startedAt: 1_900_000_000_500,
      endedAt: 1_900_000_000_600,
    });
    const legacy = (() => {
      const { questionCount, ...session } = sessionSeed({
        id: "legacy-scale",
        questionCount: 10,
        startedAt: 1_900_000_000_700,
        endedAt: 1_900_000_000_800,
      });
      void questionCount;
      return session;
    })();

    await page.evaluate(async (input) => {
      await window.__goldenEarE2E?.seedTrainingData?.(input);
    }, {
      sessions: [scaleIncomplete, scaleEarly, scaleLate, intervalComplete, legacy],
      attempts: [
        ...attemptSeeds({ session: scaleIncomplete, count: 3, correct: 3 }),
        ...attemptSeeds({ session: scaleEarly, count: 10, correct: 7 }),
        ...attemptSeeds({ session: scaleLate, count: 20, correct: 12 }),
        ...attemptSeeds({ session: intervalComplete, count: 10, correct: 8 }),
        ...attemptSeeds({ session: legacy as SessionSeed, count: 10, correct: 10 }),
      ],
    });

    await page.getByRole("button", { name: "统计" }).click();
    await expect(page.getByRole("img", { name: "调内音级最近2次完整训练得分趋势" })).toHaveAttribute("data-point-count", "2");
    await expect(page.getByText("7/10 · 70%")).toBeVisible();
    await expect(page.getByText("12/20 · 60%")).toBeVisible();
    await expect(page.getByText("3/10 · 30%")).toHaveCount(0);
    await expect(page.locator(".statistics-list li").first()).toContainText("7/10 · 70%");
    await expect(page.locator(".statistics-list li").nth(1)).toContainText("12/20 · 60%");

    await page.getByRole("button", { name: "音程" }).click();
    await expect(page.getByRole("img", { name: "音程最近1次完整训练得分趋势" })).toHaveAttribute("data-point-count", "1");
    await expect(page.getByText("8/10 · 80%")).toBeVisible();

    await page.getByRole("button", { name: "重置统计数据" }).click();
    await page.getByRole("button", { name: "确认删除全部统计" }).click();
    await expect(page.getByText("完成一次训练后将在这里看到趋势")).toBeVisible();
    await page.getByRole("button", { name: "调内音级" }).click();
    await expect(page.getByText("完成一次训练后将在这里看到趋势")).toBeVisible();

    const localStorageState = await page.evaluate(() => ({
      scale: window.localStorage.getItem("golden-ear:last-config:scale-degree"),
      interval: window.localStorage.getItem("golden-ear:last-config:interval"),
    }));
    expect(localStorageState.scale).toContain("\"questionCount\":20");
    expect(localStorageState.interval).toContain("\"questionCount\":10");
  } finally {
    await context.close();
    await deleteIndexedDb(browser, baseURL, targetDbName);
  }
});
