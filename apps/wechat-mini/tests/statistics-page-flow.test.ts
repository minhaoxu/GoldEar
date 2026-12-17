import { describe, expect, it, vi } from "vitest";
import type { AttemptV1, SessionV1, TrainingRepository } from "@goldear/core";
import type { AnalyticsReporter } from "../miniprogram/platform/analytics/analytics";
import { reportStatisticsView } from "../miniprogram/platform/analytics/product-events";

import {
  createStatisticsRequestCoordinator,
  loadStatisticsPage,
  resetStatisticsPage,
  selectStatisticsKind,
} from "../miniprogram/view-models/statistics";

function repository(): TrainingRepository {
  const sessions: SessionV1[] = [
    {
      schemaVersion: 1,
      id: "scale-complete",
      exerciseKind: "scale-degree",
      normalizedConfig: {
        version: 1,
        exerciseKind: "scale-degree",
        candidateSet: ["1", "3"],
        tonicPitchClass: 0,
        hintKind: "tonic",
        intervalForms: [],
        questionRange: { minMidi: 48, maxMidi: 84 },
        instrumentId: "piano",
        assetVersion: "piano-demo-v2",
        generatorVersion: "scale-degree-v1",
        scoringVersion: "scoring-v1",
      },
      configFingerprint: "hash",
      questionCount: 10,
      startedAt: 10,
      endedAt: 20,
    },
  ];
  const attempts = Array.from({ length: 10 }, (_, index): AttemptV1 => ({
    schemaVersion: 1,
    id: `attempt-${index}`,
    sessionId: "scale-complete",
    configFingerprint: "hash",
    question: {
      schemaVersion: 1,
      id: `question-${index}`,
      exerciseKind: "scale-degree",
      generatorVersion: "scale-degree-v1",
      configFingerprintPayload: sessions[0]!.normalizedConfig,
      cuePlan: null,
      promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v2", events: [] },
      correctAnswer: "1",
      musicMetadata: {},
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < 7 ? "1" : "3",
    isCorrect: index < 7,
    responseMs: 250,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 11 + index,
    feedbackPlans: [],
  }));
  return {
    createSession: vi.fn(),
    saveAttempt: vi.fn(),
    finishSession: vi.fn(),
    getSession: vi.fn(),
    listSessions: vi.fn(async () => sessions),
    listAttempts: vi.fn(async () => attempts),
    resetTrainingData: vi.fn(async () => {
      sessions.splice(0);
      attempts.splice(0);
    }),
    close: vi.fn(),
  };
}

describe("native statistics page flow", () => {
  it("invalidates a delayed pre-reset read before publishing empty data", async () => {
    let resolveOld!: (value: SessionV1[]) => void;
    const oldSessions = new Promise<SessionV1[]>((resolve) => { resolveOld = resolve; });
    const current = repository();
    const listSessions = vi.mocked(current.listSessions);
    const listAttempts = vi.mocked(current.listAttempts);
    listSessions
      .mockReturnValueOnce(oldSessions)
      .mockResolvedValueOnce([]);
    listAttempts
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const requests = createStatisticsRequestCoordinator(current);

    const staleLoad = requests.load();
    const reset = requests.reset();
    resolveOld([]);

    await expect(reset).resolves.toEqual(expect.objectContaining({
      "scale-degree": expect.objectContaining({ points: [] }),
      interval: expect.objectContaining({ points: [] }),
    }));
    await expect(staleLoad).resolves.toBeNull();
  });

  it("suppresses a stale read rejection after a newer request succeeds", async () => {
    let rejectOld!: (error: Error) => void;
    const oldSessions = new Promise<SessionV1[]>((_resolve, reject) => { rejectOld = reject; });
    const current = repository();
    const listSessions = vi.mocked(current.listSessions);
    const listAttempts = vi.mocked(current.listAttempts);
    listSessions
      .mockReturnValueOnce(oldSessions)
      .mockResolvedValueOnce([]);
    listAttempts
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const requests = createStatisticsRequestCoordinator(current);

    const staleLoad = requests.load();
    const currentLoad = requests.load();
    const accepted = await currentLoad;
    expect(accepted).toEqual(expect.objectContaining({
      "scale-degree": expect.objectContaining({ points: [] }),
      interval: expect.objectContaining({ points: [] }),
    }));
    const report = vi.fn();
    const analytics = { report } as AnalyticsReporter;
    reportStatisticsView(
      analytics,
      accepted ? selectStatisticsKind(accepted, "scale-degree") : null,
    );
    rejectOld(new Error("stale-read-failed"));
    const stale = await staleLoad;
    expect(stale).toBeNull();
    reportStatisticsView(
      analytics,
      stale ? selectStatisticsKind(stale, "scale-degree") : null,
    );
    expect(report).toHaveBeenCalledOnce();
  });


  it("isolates training kinds and resets raw data through the repository only", async () => {
    const current = repository();
    const loaded = await loadStatisticsPage(current);
    expect(selectStatisticsKind(loaded, "scale-degree")).toMatchObject({
      selectedKind: "scale-degree",
      savedAttemptCount: 10,
      points: [{ scoreLabel: "7/10 · 70%" }],
    });
    expect(selectStatisticsKind(loaded, "interval")).toMatchObject({
      selectedKind: "interval",
      savedAttemptCount: 0,
      points: [],
      emptyMessage: "最近还没有完成的音程训练记录",
    });

    const reset = await resetStatisticsPage(current);
    expect(current.resetTrainingData).toHaveBeenCalledOnce();
    expect(selectStatisticsKind(reset, "scale-degree").points).toEqual([]);
  });
});
