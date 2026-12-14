import { describe, expect, it } from "vitest";
import {
  createTrainingState,
  trainingReducer,
  type QuestionV1,
  type SessionV1,
  type TrainingExercise,
} from "@goldear/core";

import {
  buildStartFailureView,
  buildTrainingView,
} from "../miniprogram/view-models/training";

const session = {
  schemaVersion: 1,
  id: "s",
  exerciseKind: "interval",
  normalizedConfig: {
    version: 1,
    exerciseKind: "interval",
    candidateSet: ["P1", "m3"],
    tonicPitchClass: null,
    hintKind: null,
    intervalForms: ["melodicAscending"],
    questionRange: { minMidi: 48, maxMidi: 84 },
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    generatorVersion: "interval-v1",
    scoringVersion: "scoring-v1",
  },
  configFingerprint: "hash",
  questionCount: 10,
  startedAt: 1,
  endedAt: null,
} as const satisfies SessionV1;

const question: QuestionV1 = {
  schemaVersion: 1,
  id: "q",
  exerciseKind: "interval",
  generatorVersion: "interval-v1",
  configFingerprintPayload: session.normalizedConfig,
  cuePlan: null,
  promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v2", events: [] },
  correctAnswer: "P1",
  musicMetadata: {},
};

const exercise: TrainingExercise = {
  kind: "interval",
  title: "音程",
  awaitingAnswerText: "请选择你听到的音程",
  promptReplayLabel: "重播整道音程",
  answerOptions: [{ value: "P1", label: "纯一度" }, { value: "m3", label: "小三度" }],
  answerLabel: (answer) => answer === "P1" ? "纯一度" : "小三度",
  nextQuestion: () => question,
  buildFeedback: () => [],
};

describe("native training page flow", () => {
  it("offers retry for a prepared runtime and back navigation for initialization failure", () => {
    expect(buildStartFailureView(true, "preparing")).toEqual({
      showStartRetry: true,
      showInitializationBack: false,
    });
    expect(buildStartFailureView(false, "preparing")).toEqual({
      showStartRetry: false,
      showInitializationBack: true,
    });
  });

  it("maps persistence failure, retry, feedback, and completion states without enabling next early", () => {
    let state = createTrainingState(session, 10);
    state = trainingReducer(state, { type: "QUESTION_READY", question });
    state = trainingReducer(state, { type: "PLAYBACK_COMPLETED", now: 10 });
    state = trainingReducer(state, { type: "ANSWER", answer: "P1", now: 20, feedbackPlans: [] });
    state = trainingReducer(state, { type: "PERSIST_FAILED" });
    expect(buildTrainingView(state, exercise)).toMatchObject({
      status: "保存失败，本题尚未计入统计",
      showPersistenceRetry: true,
      showNext: false,
    });

    state = trainingReducer(state, { type: "PERSISTED" });
    expect(buildTrainingView(state, exercise)).toMatchObject({
      status: "答案已保存",
      result: "答对了",
      showNext: true,
    });
  });
});
