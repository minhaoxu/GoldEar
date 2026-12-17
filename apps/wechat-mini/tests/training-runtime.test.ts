import { describe, expect, it, vi } from "vitest";
import { buildTrainingTypeStats } from "@goldear/core";
import type {
  AudioPort,
  QuestionV1,
  SessionV1,
  TrainingExercise,
  TrainingRepository,
} from "@goldear/core";

import type { AnalyticsReporter } from "../miniprogram/platform/analytics/analytics";
import { createAppLifecycle } from "../miniprogram/platform/lifecycle/app-lifecycle";
import { openWechatTrainingRepository } from "../miniprogram/platform/storage/training-repository";
import { buildTrainingView } from "../miniprogram/view-models/training";
import {
  createTrainingRuntime,
  withRememberedTrainingConfig,
} from "../miniprogram/runtime/training-runtime";
import { createWxStorageFixture } from "./wx-storage-fixture";

const session: SessionV1 = {
  schemaVersion: 1,
  id: "session-1",
  exerciseKind: "scale-degree",
  normalizedConfig: {
    version: 1,
    exerciseKind: "scale-degree",
    candidateSet: ["1", "3"],
    tonicPitchClass: 0,
    hintKind: "tonic",
    intervalForms: [],
    questionRange: { minMidi: 48, maxMidi: 72 },
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    generatorVersion: "scale-degree-v1",
    scoringVersion: "scoring-v1",
  },
  configFingerprint: "fingerprint",
  questionCount: 10,
  startedAt: 1,
  endedAt: null,
};

const plan = {
  version: 1 as const,
  instrumentId: "piano" as const,
  assetVersion: "piano-demo-v2",
  events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
};

function question(id: string): QuestionV1 {
  return {
    schemaVersion: 1,
    id,
    exerciseKind: "scale-degree",
    generatorVersion: "scale-degree-v1",
    configFingerprintPayload: session.normalizedConfig,
    cuePlan: null,
    promptPlan: plan,
    correctAnswer: "1",
    musicMetadata: {},
  };
}

describe("createTrainingRuntime", () => {
  it("completes and scores a persisted ten-question native runtime", async () => {
    const lifecycle = createAppLifecycle();
    const storage = createWxStorageFixture();
    let generation = 0;
    const repository = await openWechatTrainingRepository(
      storage.api,
      () => `generation-${generation += 1}`,
    );
    const audio: AudioPort = {
      resumeFromUserGesture: vi.fn().mockResolvedValue(undefined),
      play: vi.fn().mockResolvedValue("completed"),
      cancel: vi.fn(),
      currentState: vi.fn(() => "running"),
      subscribeState: vi.fn(() => () => undefined),
    };
    let questionNumber = 0;
    const exercise: TrainingExercise = {
      kind: "scale-degree",
      title: "调内音级",
      awaitingAnswerText: "请选择你听到的音级",
      promptReplayLabel: "重播目标音",
      answerOptions: [{ value: "1", label: "1级" }, { value: "3", label: "3级" }],
      answerLabel: (answer) => `${answer}级`,
      nextQuestion: () => question(`persisted-question-${questionNumber += 1}`),
      buildFeedback: () => [],
    };
    let now = 100;
    const report = vi.fn();
    const analytics: AnalyticsReporter = { report };
    const runtime = createTrainingRuntime({
      audio,
      analytics,
      repository,
      lifecycle,
      exercise,
      now: () => now += 10,
      session,
      questionCount: 10,
      onActiveChange: vi.fn(),
    });

    await runtime.controller.start();
    for (let index = 0; index < 10; index += 1) {
      expect(buildTrainingView(runtime.controller.getState(), exercise).answers).toHaveLength(2);
      await runtime.controller.answer("1");
      expect(runtime.controller.getState()).toMatchObject({ phase: "feedback", includedCount: index + 1 });
      await runtime.controller.next();
    }

    expect(runtime.controller.getState().phase).toBe("completed");
    const [sessions, attempts] = await Promise.all([
      repository.listSessions(),
      repository.listAttempts(),
    ]);
    expect(sessions).toEqual([expect.objectContaining({ id: session.id, endedAt: expect.any(Number) })]);
    expect(attempts).toHaveLength(10);
    expect(buildTrainingTypeStats({ exerciseKind: "scale-degree", sessions, attempts }).points).toEqual([
      expect.objectContaining({ questionCount: 10, correctCount: 10, score: 1 }),
    ]);
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_start")).toEqual([
      ["training_start", { exercise_kind: "scale_degree", question_count: 10 }],
    ]);
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_answer")).toHaveLength(10);
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_complete")).toEqual([
      ["training_complete", {
        exercise_kind: "scale_degree",
        question_count: 10,
        correct_count: 10,
        duration_ms: Number(sessions[0]!.endedAt) - session.startedAt,
      }],
    ]);
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_exit")).toEqual([]);
    runtime.dispose();
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_complete")).toHaveLength(1);
  });

  it("keeps durable session creation successful when preference storage throws", async () => {
    const createSession = vi.fn().mockResolvedValue(undefined);
    const base = {
      createSession,
      saveAttempt: vi.fn(),
      finishSession: vi.fn(),
      getSession: vi.fn(),
      listSessions: vi.fn(),
      listAttempts: vi.fn(),
      resetTrainingData: vi.fn(),
      close: vi.fn(),
    } as TrainingRepository;
    const repository = withRememberedTrainingConfig(base, () => {
      throw new Error("preference-quota");
    });

    await expect(repository.createSession(session)).resolves.toBeUndefined();
    expect(createSession).toHaveBeenCalledWith(session);
  });

  it("excludes a hidden question and resumes only from an explicit user gesture", async () => {
    const lifecycle = createAppLifecycle();
    const listeners = new Set<() => void>();
    const audio: AudioPort = {
      resumeFromUserGesture: vi.fn().mockResolvedValue(undefined),
      play: vi.fn().mockResolvedValue("completed"),
      cancel: vi.fn(),
      currentState: vi.fn(() => "running"),
      subscribeState: vi.fn((listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      }),
    };
    const repository: TrainingRepository = {
      createSession: vi.fn().mockResolvedValue(undefined),
      saveAttempt: vi.fn().mockResolvedValue(undefined),
      finishSession: vi.fn().mockResolvedValue(undefined),
      getSession: vi.fn().mockResolvedValue(undefined),
      listSessions: vi.fn().mockResolvedValue([]),
      listAttempts: vi.fn().mockResolvedValue([]),
      resetTrainingData: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    let questionNumber = 0;
    const exercise: TrainingExercise = {
      kind: "scale-degree",
      title: "调内音级",
      awaitingAnswerText: "请选择你听到的音级",
      promptReplayLabel: "重播目标音",
      answerOptions: [{ value: "1", label: "1级" }, { value: "3", label: "3级" }],
      answerLabel: (answer) => `${answer}级`,
      nextQuestion: vi.fn(() => question(`question-${questionNumber += 1}`)),
      buildFeedback: vi.fn(() => []),
    };
    const active = vi.fn();
    const report = vi.fn();
    const runtime = createTrainingRuntime({
      audio,
      analytics: { report },
      repository,
      lifecycle,
      exercise,
      now: () => 100,
      session,
      questionCount: 10,
      onActiveChange: active,
    });

    await runtime.controller.start();
    expect(runtime.controller.getState().phase).toBe("awaiting-answer");

    lifecycle.hide();
    await vi.waitFor(() => expect(runtime.controller.getState().phase).toBe("audio-blocked"));
    expect(repository.saveAttempt).toHaveBeenCalledWith(expect.objectContaining({
      inclusion: "excluded",
      excludedReason: "audio-interrupted",
    }));
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_answer")).toEqual([]);

    lifecycle.show();
    expect(exercise.nextQuestion).toHaveBeenCalledOnce();
    await runtime.controller.resumeAudioFromUserGesture();
    expect(exercise.nextQuestion).toHaveBeenCalledTimes(2);

    runtime.dispose();
    expect(active.mock.calls).toEqual([[true], [false]]);
  });

  it("reports one save failure one durable answer and one incomplete exit", async () => {
    const lifecycle = createAppLifecycle();
    const audio: AudioPort = {
      resumeFromUserGesture: vi.fn().mockResolvedValue(undefined),
      play: vi.fn().mockResolvedValue("completed"),
      cancel: vi.fn(),
      currentState: vi.fn(() => "running"),
      subscribeState: vi.fn(() => () => undefined),
    };
    const saveAttempt = vi.fn()
      .mockRejectedValueOnce(new Error("quota"))
      .mockResolvedValue(undefined);
    const repository: TrainingRepository = {
      createSession: vi.fn().mockResolvedValue(undefined),
      saveAttempt,
      finishSession: vi.fn().mockResolvedValue(undefined),
      getSession: vi.fn().mockResolvedValue(undefined),
      listSessions: vi.fn().mockResolvedValue([]),
      listAttempts: vi.fn().mockResolvedValue([]),
      resetTrainingData: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    let questionNumber = 0;
    const exercise: TrainingExercise = {
      kind: "scale-degree",
      title: "调内音级",
      awaitingAnswerText: "请选择你听到的音级",
      promptReplayLabel: "重播目标音",
      answerOptions: [{ value: "1", label: "1级" }, { value: "3", label: "3级" }],
      answerLabel: (answer) => `${answer}级`,
      nextQuestion: () => question(`retry-question-${questionNumber += 1}`),
      buildFeedback: () => [],
    };
    const report = vi.fn();
    const runtime = createTrainingRuntime({
      audio,
      analytics: { report },
      repository,
      lifecycle,
      exercise,
      now: () => 200,
      session,
      questionCount: 10,
      onActiveChange: vi.fn(),
    });

    await runtime.controller.start();
    await runtime.controller.answer("1");
    expect(runtime.controller.getState().phase).toBe("persistence-blocked");
    expect(report.mock.calls.filter(([eventId]) => eventId === "runtime_failure")).toEqual([
      ["runtime_failure", {
        stage: "attempt_save",
        error_code: "attempt_save_failed",
      }],
    ]);

    await runtime.controller.retryPersistence();
    expect(runtime.controller.getState().phase).toBe("feedback");
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_answer")).toEqual([
      ["training_answer", {
        exercise_kind: "scale_degree",
        question_index: 1,
        correct: 1,
        replayed: 0,
      }],
    ]);

    await runtime.controller.exit();
    await runtime.controller.exit();
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_exit")).toEqual([
      ["training_exit", {
        exercise_kind: "scale_degree",
        answered_count: 1,
        question_count: 10,
      }],
    ]);
    expect(report.mock.calls.filter(([eventId]) => eventId === "training_complete")).toEqual([]);
    runtime.dispose();
  });
});
