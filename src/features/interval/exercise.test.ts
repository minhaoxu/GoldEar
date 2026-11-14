import { describe, expect, it } from "vitest";

import { createIntervalExercise } from "./exercise";
import type { IntervalConfig } from "./model";

const PLAYABLE_RANGE = { minMidi: 48, maxMidi: 84 } as const;
const INTERVAL_SESSION = {
  schemaVersion: 1,
  id: "interval-session-1",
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
    assetVersion: "piano-demo-v1",
    generatorVersion: "interval-generator-v1",
    scoringVersion: "interval-scoring-v1",
  },
  configFingerprint: "interval-fingerprint",
  questionCount: 10,
  startedAt: 1,
  endedAt: null,
} as const;

const DEFAULT_INTERVAL_CONFIG: IntervalConfig = {
  candidateSet: ["m3", "P1"],
  forms: ["melodicAscending"],
  questionRange: PLAYABLE_RANGE,
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};

describe("interval exercise", () => {
  it("snapshots an interval question without a tonal cue", () => {
    const exercise = createIntervalExercise(
      DEFAULT_INTERVAL_CONFIG,
      PLAYABLE_RANGE,
      () => 0,
      () => "q-1",
    );

    expect(exercise.nextQuestion(INTERVAL_SESSION)).toMatchObject({
      exerciseKind: "interval",
      id: "q-1",
      correctAnswer: "P1",
      cuePlan: null,
      musicMetadata: {
        form: "melodicAscending",
        firstMidi: 48,
        secondMidi: 48,
        questionRange: [48, 84],
      },
    });
  });

  it("uses the interval-specific whole-question replay label", () => {
    const exercise = createIntervalExercise(
      DEFAULT_INTERVAL_CONFIG,
      PLAYABLE_RANGE,
      () => 0,
      () => "q-1",
    );

    expect(exercise.promptReplayLabel).toBe("重播整道音程");
  });

  it("rejects a globally known interval id when it is not configured for this exercise", () => {
    const exercise = createIntervalExercise(
      DEFAULT_INTERVAL_CONFIG,
      PLAYABLE_RANGE,
      () => 0,
      () => "q-1",
    );
    const question = exercise.nextQuestion(INTERVAL_SESSION);

    expect(() => exercise.buildFeedback(question, "M7")).toThrow("invalid-answer");
  });
});
