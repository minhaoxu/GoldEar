import { describe, expect, it, vi } from "vitest";
import type {
  AudioPort,
  QuestionV1,
  SessionV1,
  TrainingExercise,
  TrainingRepository,
} from "@goldear/core";

import { createAppLifecycle } from "../miniprogram/platform/lifecycle/app-lifecycle";
import {
  createTrainingRuntime,
  withRememberedTrainingConfig,
} from "../miniprogram/runtime/training-runtime";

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
    assetVersion: "piano-demo-v1",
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
  assetVersion: "piano-demo-v1",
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
    const runtime = createTrainingRuntime({
      audio,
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

    lifecycle.show();
    expect(exercise.nextQuestion).toHaveBeenCalledOnce();
    await runtime.controller.resumeAudioFromUserGesture();
    expect(exercise.nextQuestion).toHaveBeenCalledTimes(2);

    runtime.dispose();
    expect(active.mock.calls).toEqual([[true], [false]]);
  });
});
