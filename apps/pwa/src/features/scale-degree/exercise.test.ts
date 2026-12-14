import { describe, expect, it } from "vitest";

import { createScaleDegreeExercise } from "./exercise";
import type { ScaleDegreeConfig } from "./model";

const SESSION = {
  schemaVersion: 1,
  id: "scale-session-1",
  exerciseKind: "scale-degree",
  normalizedConfig: {
    version: 1,
    exerciseKind: "scale-degree",
    candidateSet: ["1", "3"],
    tonicPitchClass: 0,
    hintKind: "tonic",
    intervalForms: [],
    questionRange: { minMidi: 60, maxMidi: 72 },
    instrumentId: "piano",
    assetVersion: "piano-demo-v1",
    generatorVersion: "scale-degree-generator-v1",
    scoringVersion: "scale-degree-scoring-v1",
  },
  configFingerprint: "scale-fingerprint",
  questionCount: 10,
  startedAt: 1,
  endedAt: null,
} as const;

const CONFIG: ScaleDegreeConfig = {
  tonicPitchClass: 0,
  candidateSet: [1, 3],
  hintKind: "tonic",
  questionRange: { minMidi: 60, maxMidi: 72 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};

describe("scale-degree exercise", () => {
  it("snapshots the same cue, target midi, and correct answer", () => {
    const exercise = createScaleDegreeExercise(CONFIG, { minMidi: 48, maxMidi: 84 }, () => 0, () => "q-1");

    expect(exercise.nextQuestion(SESSION)).toMatchObject({
      exerciseKind: "scale-degree",
      id: "q-1",
      cuePlan: {
        events: [{ midi: 60, startMs: 0, durationMs: 800, velocity: 0.8 }],
      },
      promptPlan: {
        events: [{ midi: 64, startMs: 1200, durationMs: 900, velocity: 0.8 }],
      },
      correctAnswer: "3",
      musicMetadata: {
        tonicPitchClass: 0,
        targetMidi: 64,
        questionRange: [60, 72],
      },
    });
  });

  it("retains the four existing wrong-answer feedback controls", () => {
    const exercise = createScaleDegreeExercise(CONFIG, { minMidi: 48, maxMidi: 84 }, () => 0, () => "q-1");
    const question = exercise.nextQuestion(SESSION);

    expect(exercise.buildFeedback(question, "1").map((plan) => plan.kind)).toEqual([
      "selected-answer",
      "correct-answer",
      "alternating",
      "reference-and-correct",
    ]);
  });

  it("rejects an invalid selected answer string before feedback casting", () => {
    const exercise = createScaleDegreeExercise(CONFIG, { minMidi: 48, maxMidi: 84 }, () => 0, () => "q-1");
    const question = exercise.nextQuestion(SESSION);

    expect(() => exercise.buildFeedback(question, "bogus")).toThrow("invalid-answer");
  });
});
