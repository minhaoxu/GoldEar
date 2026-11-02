import { describe, expect, it } from "vitest";

import type { AttemptV1 } from "../session/types";

import { summarizeFingerprint } from "./minimum-summary";

function baseAttempt(overrides: Partial<AttemptV1> = {}): AttemptV1 {
  return {
    schemaVersion: 1,
    id: "attempt-1",
    sessionId: "session-1",
    configFingerprint: "fingerprint-1",
    question: {
      schemaVersion: 1,
      id: "question-1",
      exerciseKind: "scale-degree",
      generatorVersion: "scale-degree-generator-v1",
      configFingerprintPayload: {
        version: 1,
        exerciseKind: "scale-degree",
        candidateSet: ["1", "3", "5"],
        tonicPitchClass: 0,
        hintKind: "tonic",
        intervalForms: [],
        questionRange: { minMidi: 60, maxMidi: 72 },
        instrumentId: "piano",
        assetVersion: "piano-demo-v1",
        generatorVersion: "scale-degree-generator-v1",
        scoringVersion: "scale-degree-scoring-v1",
      },
      cuePlan: null,
      promptPlan: {
        version: 1,
        instrumentId: "piano",
        assetVersion: "piano-demo-v1",
        events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
      },
      correctAnswer: "1",
      musicMetadata: {},
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: "1",
    isCorrect: true,
    responseMs: 900,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 1_762_054_401_234,
    feedbackPlans: [],
    ...overrides,
  };
}

function includedAttempt(overrides: Partial<AttemptV1> = {}): AttemptV1 {
  return baseAttempt(overrides);
}

function interruptedAttempt(overrides: Partial<AttemptV1> = {}): AttemptV1 {
  return baseAttempt({
    id: "attempt-interrupted",
    inclusion: "excluded",
    excludedReason: "audio-interrupted",
    userAnswer: null,
    isCorrect: null,
    responseMs: null,
    answeredAt: null,
    ...overrides,
  });
}

describe("summarizeFingerprint", () => {
  it("excludes interrupted attempts from the minimum summary", () => {
    expect(
      summarizeFingerprint([includedAttempt({ isCorrect: true }), interruptedAttempt()]),
    ).toEqual({ includedCount: 1, correctCount: 1, accuracy: 1 });
  });

  it("counts only included attempts with saved scoring fields", () => {
    expect(
      summarizeFingerprint([
        includedAttempt({ id: "attempt-correct", isCorrect: true }),
        includedAttempt({ id: "attempt-wrong", isCorrect: false, userAnswer: "3" }),
        includedAttempt({
          id: "attempt-not-saved",
          isCorrect: null,
          responseMs: null,
          answeredAt: null,
          userAnswer: null,
        }),
      ]),
    ).toEqual({ includedCount: 2, correctCount: 1, accuracy: 0.5 });
  });

  it("returns zero accuracy when there are no included attempts", () => {
    expect(summarizeFingerprint([interruptedAttempt()])).toEqual({
      includedCount: 0,
      correctCount: 0,
      accuracy: 0,
    });
  });
});
