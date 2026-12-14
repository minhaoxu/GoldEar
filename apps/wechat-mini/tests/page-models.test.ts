import { describe, expect, it } from "vitest";
import {
  createTrainingState,
  trainingReducer,
  type QuestionV1,
  type SessionV1,
  type TrainingExercise,
} from "@goldear/core";

import {
  DEFAULT_INTERVAL_CONFIG,
  DEFAULT_SCALE_DEGREE_CONFIG,
  HOME_MODULES,
  intervalValidationMessage,
  scaleDegreeValidationMessage,
} from "../miniprogram/view-models/config";
import { buildTrainingView } from "../miniprogram/view-models/training";

const session: SessionV1 = {
  schemaVersion: 1,
  id: "s",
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
  startedAt: 1,
  endedAt: null,
};

const question: QuestionV1 = {
  schemaVersion: 1,
  id: "q",
  exerciseKind: "scale-degree",
  generatorVersion: "scale-degree-v1",
  configFingerprintPayload: session.normalizedConfig,
  cuePlan: null,
  promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v2", events: [] },
  correctAnswer: "1",
  musicMetadata: {},
};

const exercise: TrainingExercise = {
  kind: "scale-degree",
  title: "调内音级",
  awaitingAnswerText: "请选择你听到的音级",
  promptReplayLabel: "重播目标音",
  answerOptions: [{ value: "1", label: "1级" }, { value: "3", label: "3级" }],
  answerLabel: (answer) => `${answer}级`,
  nextQuestion: () => question,
  buildFeedback: () => [],
};

describe("native configuration view models", () => {
  it("preserves PWA home copy and exact default configurations", () => {
    expect(HOME_MODULES.map((module) => module.title)).toEqual(["调内音级", "音程"]);
    expect(HOME_MODULES[0]?.description).toContain("1–7 级");
    expect(DEFAULT_SCALE_DEGREE_CONFIG).toMatchObject({
      tonicPitchClass: 0,
      candidateSet: [1, 2, 3, 4, 5, 6, 7],
      hintKind: "tonic",
      questionCount: 10,
    });
    expect(DEFAULT_INTERVAL_CONFIG).toMatchObject({
      forms: ["melodicAscending"],
      questionCount: 10,
    });
    expect(DEFAULT_INTERVAL_CONFIG.candidateSet).toHaveLength(13);
  });

  it("returns the same visible validation messages as the PWA", () => {
    expect(scaleDegreeValidationMessage({
      ...DEFAULT_SCALE_DEGREE_CONFIG,
      candidateSet: [1],
    })).toBe("请至少选择两个候选音级");
    expect(intervalValidationMessage({
      ...DEFAULT_INTERVAL_CONFIG,
      forms: [],
    })).toBe("至少选择一种播放形式");
    expect(scaleDegreeValidationMessage({
      ...DEFAULT_SCALE_DEGREE_CONFIG,
      candidateSet: [1, 2],
      questionRange: { minMidi: 48, maxMidi: 48 },
    })).toBe("当前音域无法生成2级音");
  });
});

describe("buildTrainingView", () => {
  it("hides answers during playback and shows them only after completion", () => {
    const initial = createTrainingState(session, 10);
    const playing = trainingReducer(initial, { type: "QUESTION_READY", question });
    const awaiting = trainingReducer(playing, { type: "PLAYBACK_COMPLETED", now: 10 });

    expect(buildTrainingView(playing, exercise)).toMatchObject({
      status: "正在播放，请仔细听",
      answers: [],
      showListening: true,
    });
    expect(buildTrainingView(awaiting, exercise)).toMatchObject({
      status: "请选择你听到的音级",
      answers: exercise.answerOptions,
      showReplay: true,
    });
  });
});
