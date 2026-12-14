import { describe, expect, it, vi } from "vitest";

import type { AudioPort } from "../ports/audio";
import type { LifecyclePort } from "../ports/lifecycle";
import type { TrainingRepository } from "../ports/repository";
import type { TrainingExercise } from "./exercise";
import { createTrainingSessionController } from "./controller";
import type { QuestionV1, SessionV1 } from "./types";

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
  startedAt: 500,
  endedAt: null,
};

const plan = {
  version: 1 as const,
  instrumentId: "piano" as const,
  assetVersion: "piano-demo-v1",
  events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
};

const question: QuestionV1 = {
  schemaVersion: 1,
  id: "question-1",
  exerciseKind: "scale-degree",
  generatorVersion: "scale-degree-v1",
  configFingerprintPayload: session.normalizedConfig,
  cuePlan: null,
  promptPlan: plan,
  correctAnswer: "1",
  musicMetadata: {},
};

function fixture() {
  const audioListeners = new Set<() => void>();
  const hiddenListeners = new Set<() => void>();
  const audio: AudioPort = {
    resumeFromUserGesture: vi.fn().mockResolvedValue(undefined),
    play: vi.fn().mockResolvedValue("completed"),
    cancel: vi.fn(),
    currentState: vi.fn(() => "running"),
    subscribeState: vi.fn((listener: () => void) => {
      audioListeners.add(listener);
      return () => audioListeners.delete(listener);
    }),
  };
  const repository: TrainingRepository = {
    createSession: vi.fn().mockResolvedValue(undefined),
    saveAttempt: vi.fn().mockResolvedValue(undefined),
    finishSession: vi.fn().mockResolvedValue(undefined),
    getSession: vi.fn().mockResolvedValue(session),
    listSessions: vi.fn().mockResolvedValue([]),
    listAttempts: vi.fn().mockResolvedValue([]),
    resetTrainingData: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
  };
  const lifecycle: LifecyclePort = {
    isHidden: vi.fn(() => false),
    subscribeHidden: vi.fn((listener: () => void) => {
      hiddenListeners.add(listener);
      return () => hiddenListeners.delete(listener);
    }),
  };
  let questionNumber = 0;
  const exercise: TrainingExercise = {
    kind: "scale-degree",
    title: "调内音级",
    awaitingAnswerText: "请选择你听到的音级",
    promptReplayLabel: "重播目标音",
    answerOptions: [
      { value: "1", label: "1级" },
      { value: "3", label: "3级" },
    ],
    answerLabel: (answer) => `${answer}级`,
    nextQuestion: vi.fn(() => {
      questionNumber += 1;
      return { ...question, id: `question-${questionNumber}` };
    }),
    buildFeedback: vi.fn(() => []),
  };
  let now = 750;
  const controller = createTrainingSessionController({
    audio,
    repository,
    lifecycle,
    exercise,
    now: () => {
      now += 250;
      return now;
    },
    session,
    questionCount: 10,
  });
  return { audio, audioListeners, controller, exercise, hiddenListeners, lifecycle, repository };
}

describe("createTrainingSessionController", () => {
  it("owns the complete persisted ten-question lifecycle", async () => {
    const current = fixture();
    const phases: string[] = [];
    current.controller.subscribe(() => phases.push(current.controller.getState().phase));

    await current.controller.start();
    expect(current.controller.getState().phase).toBe("awaiting-answer");

    for (let index = 0; index < 10; index += 1) {
      await current.controller.answer("1");
      expect(current.controller.getState()).toMatchObject({
        phase: "feedback",
        includedCount: index + 1,
      });
      await current.controller.next();
      if (index < 9) expect(current.controller.getState().phase).toBe("awaiting-answer");
    }

    expect(current.controller.getState().phase).toBe("completed");
    expect(phases.slice(0, 4)).toEqual(["playing", "awaiting-answer", "persisting", "feedback"]);
    expect(phases.at(-1)).toBe("completed");
    expect(current.repository.createSession).toHaveBeenCalledWith(session);
    expect(current.repository.saveAttempt).toHaveBeenCalledTimes(10);
    expect(current.repository.finishSession).toHaveBeenCalledWith(session.id, 6000);
  });

  it("unsubscribes platform listeners and cancels audio on dispose", () => {
    const current = fixture();
    expect(current.audioListeners.size).toBe(1);
    expect(current.hiddenListeners.size).toBe(1);

    current.controller.dispose();

    expect(current.audioListeners.size).toBe(0);
    expect(current.hiddenListeners.size).toBe(0);
    expect(current.audio.cancel).toHaveBeenCalledOnce();
  });
});
