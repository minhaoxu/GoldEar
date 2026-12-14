import { describe, expect, it } from "vitest";

import type { AttemptV1, ExerciseKind, QuestionV1, SessionV1 } from "../session/types";

import { buildTrainingTypeStats } from "./recent-training";

const normalizedConfig: SessionV1["normalizedConfig"] = {
  version: 1,
  exerciseKind: "scale-degree",
  candidateSet: ["1", "2", "3", "4", "5", "6", "7"],
  tonicPitchClass: 0,
  hintKind: "tonic",
  intervalForms: [],
  questionRange: { minMidi: 48, maxMidi: 84 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v2",
  generatorVersion: "scale-degree-v1",
  scoringVersion: "scoring-v1",
};

const sessionData: SessionV1 = {
  schemaVersion: 1,
  id: "s",
  exerciseKind: "scale-degree",
  normalizedConfig,
  configFingerprint: "hash",
  startedAt: 1,
  endedAt: null,
};

const question: QuestionV1 = {
  schemaVersion: 1,
  id: "q",
  exerciseKind: "scale-degree",
  generatorVersion: "scale-degree-v1",
  configFingerprintPayload: normalizedConfig,
  cuePlan: null,
  promptPlan: {
    version: 1,
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    events: [],
  },
  correctAnswer: "1",
  musicMetadata: {},
};

function completedSession(overrides: Partial<SessionV1> = {}): SessionV1 {
  return {
    ...sessionData,
    id: "complete-session",
    questionCount: 10,
    endedAt: 1,
    ...overrides,
  };
}

function legacySession(overrides: Partial<SessionV1> = {}): SessionV1 {
  const { questionCount, ...legacy } = completedSession(overrides);
  void questionCount;
  return legacy;
}

function incompleteSession(overrides: Partial<SessionV1> = {}): SessionV1 {
  return completedSession({ endedAt: null, ...overrides });
}

function includedAttempts(
  sessionId: string,
  count: number,
  options: { correct: number; exerciseKind?: ExerciseKind },
): AttemptV1[] {
  const exerciseKind = options.exerciseKind ?? "scale-degree";
  return Array.from({ length: count }, (_, index) => ({
    schemaVersion: 1,
    id: `${sessionId}:attempt:${index}`,
    sessionId,
    configFingerprint: `${sessionId}:fingerprint`,
    question: {
      ...question,
      id: `${sessionId}:question:${index}`,
      exerciseKind,
      correctAnswer: "answer",
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < options.correct ? "answer" : "wrong",
    isCorrect: index < options.correct,
    responseMs: 500,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 100 + index,
    feedbackPlans: [],
  }));
}

describe("buildTrainingTypeStats", () => {
  it("scores only sessions proven complete against their fixed target", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [
        completedSession({ id: "complete", questionCount: 10, endedAt: 200 }),
        completedSession({ id: "short", questionCount: 10, endedAt: 300 }),
        legacySession({ id: "legacy", endedAt: 100 }),
        incompleteSession({ id: "open", questionCount: 10 }),
      ],
      attempts: [
        ...includedAttempts("complete", 10, { correct: 7 }),
        ...includedAttempts("short", 3, { correct: 3 }),
        ...includedAttempts("legacy", 10, { correct: 10 }),
      ],
    });
    expect(result.savedAttemptCount).toBe(23);
    expect(result.points).toEqual([
      {
        sessionId: "complete",
        completedAt: 200,
        questionCount: 10,
        correctCount: 7,
        score: 0.7,
      },
    ]);
  });

  it("groups only by exercise type and mixes fingerprints and question counts", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "interval",
      sessions: [
        completedSession({
          id: "ten",
          exerciseKind: "interval",
          questionCount: 10,
          configFingerprint: "a",
          endedAt: 10,
        }),
        completedSession({
          id: "fifty",
          exerciseKind: "interval",
          questionCount: 50,
          configFingerprint: "b",
          endedAt: 20,
        }),
      ],
      attempts: [
        ...includedAttempts("ten", 10, { correct: 5, exerciseKind: "interval" }),
        ...includedAttempts("fifty", 50, { correct: 40, exerciseKind: "interval" }),
      ],
    });
    expect(result.points.map((point) => [point.questionCount, point.score])).toEqual([
      [10, 0.5],
      [50, 0.8],
    ]);
  });

  it("ignores excluded attempts and sessions cannot be eligible with excluded answers", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 1 })],
      attempts: [
        ...includedAttempts("s", 9, { correct: 9 }),
        {
          ...includedAttempts("s", 1, { correct: 0 })[0],
          id: "s:attempt:excluded",
          inclusion: "excluded",
          excludedReason: "audio-interrupted",
          userAnswer: null,
          isCorrect: null,
          responseMs: null,
          answeredAt: null,
        },
      ],
    });
    expect(result.savedAttemptCount).toBe(9);
    expect(result.points).toEqual([]);
  });

  it("cannot be eligible when included records are missing scoring fields", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 1 })],
      attempts: [
        ...includedAttempts("s", 9, { correct: 9 }),
        {
          ...includedAttempts("s", 1, { correct: 1 })[0],
          id: "s:attempt:missing",
          isCorrect: null,
        },
      ],
    });
    expect(result.savedAttemptCount).toBe(9);
    expect(result.points).toEqual([]);
  });

  it("rejects malformed included attempts with omitted/undefined scoring fields", () => {
    const session = completedSession({ id: "s", questionCount: 10, endedAt: 1 });
    const goodAttempts = includedAttempts("s", 9, { correct: 9 });
    const baseBadAttempt = includedAttempts("s", 1, { correct: 1 })[0];

    const cases: ReadonlyArray<
      Readonly<{
        label: string;
        toAttempt: () => AttemptV1;
      }>
    > = [
      {
        label: "userAnswer undefined",
        toAttempt: () => ({ ...baseBadAttempt, userAnswer: undefined } as unknown as AttemptV1),
      },
      {
        label: "isCorrect undefined",
        toAttempt: () => ({ ...baseBadAttempt, isCorrect: undefined } as unknown as AttemptV1),
      },
      {
        label: "responseMs undefined",
        toAttempt: () => ({ ...baseBadAttempt, responseMs: undefined } as unknown as AttemptV1),
      },
      {
        label: "answeredAt undefined",
        toAttempt: () => ({ ...baseBadAttempt, answeredAt: undefined } as unknown as AttemptV1),
      },
      {
        label: "userAnswer omitted",
        toAttempt: () => {
          const attempt = { ...baseBadAttempt } as Record<string, unknown>;
          delete attempt.userAnswer;
          return attempt as unknown as AttemptV1;
        },
      },
      {
        label: "isCorrect omitted",
        toAttempt: () => {
          const attempt = { ...baseBadAttempt } as Record<string, unknown>;
          delete attempt.isCorrect;
          return attempt as unknown as AttemptV1;
        },
      },
      {
        label: "responseMs omitted",
        toAttempt: () => {
          const attempt = { ...baseBadAttempt } as Record<string, unknown>;
          delete attempt.responseMs;
          return attempt as unknown as AttemptV1;
        },
      },
      {
        label: "answeredAt omitted",
        toAttempt: () => {
          const attempt = { ...baseBadAttempt } as Record<string, unknown>;
          delete attempt.answeredAt;
          return attempt as unknown as AttemptV1;
        },
      },
    ];

    for (const testCase of cases) {
      const result = buildTrainingTypeStats({
        exerciseKind: "scale-degree",
        sessions: [session],
        attempts: [...goodAttempts, testCase.toAttempt()],
      });
      expect(result.savedAttemptCount, testCase.label).toBe(9);
      expect(result.points, testCase.label).toEqual([]);
    }
  });

  it("rejects malformed included attempt values without counting or scoring them", () => {
    const session = completedSession({ id: "s", questionCount: 10, endedAt: 1 });
    const goodAttempts = includedAttempts("s", 9, { correct: 9 });
    const baseBadAttempt = includedAttempts("s", 1, { correct: 1 })[0];
    const cases: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
      ["empty answer", { userAnswer: "" }],
      ["whitespace answer", { userAnswer: "  \n" }],
      ["non-string answer", { userAnswer: 1 }],
      ["non-boolean correctness", { isCorrect: "true" }],
      ["non-finite response", { responseMs: Number.NaN }],
      ["infinite response", { responseMs: Number.POSITIVE_INFINITY }],
      ["negative response", { responseMs: -1 }],
      ["non-numeric answered time", { answeredAt: "100" }],
      ["non-finite answered time", { answeredAt: Number.NaN }],
      ["infinite answered time", { answeredAt: Number.POSITIVE_INFINITY }],
      ["negative answered time", { answeredAt: -1 }],
    ];

    for (const [label, malformedFields] of cases) {
      const malformed = { ...baseBadAttempt, ...malformedFields } as unknown as AttemptV1;
      const result = buildTrainingTypeStats({
        exerciseKind: "scale-degree",
        sessions: [session],
        attempts: [...goodAttempts, malformed],
      });
      expect(result.savedAttemptCount, label).toBe(9);
      expect(result.points, label).toEqual([]);
    }
  });

  it("accepts false correctness and zero response and timestamp values", () => {
    const attempts = includedAttempts("s", 10, { correct: 0 }).map((attempt) => ({
      ...attempt,
      responseMs: 0,
      answeredAt: 0,
    }));
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 0 })],
      attempts,
    });

    expect(result.savedAttemptCount).toBe(10);
    expect(result.points).toEqual([{
      sessionId: "s",
      completedAt: 0,
      questionCount: 10,
      correctCount: 0,
      score: 0,
    }]);
  });

  it("rejects completion timestamps that JavaScript Date cannot render", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 1e30 })],
      attempts: includedAttempts("s", 10, { correct: 8 }),
    });

    expect(result.savedAttemptCount).toBe(10);
    expect(result.points).toEqual([]);
  });

  it("rejects unsupported question counts and invalid completion timestamps", () => {
    const cases: ReadonlyArray<readonly [string, Partial<SessionV1>, number]> = [
      ["unsupported count", { questionCount: 5 as SessionV1["questionCount"] }, 5],
      ["string count", { questionCount: "10" as unknown as SessionV1["questionCount"] }, 10],
      ["non-finite completion", { endedAt: Number.NaN }, 10],
      ["infinite completion", { endedAt: Number.POSITIVE_INFINITY }, 10],
      ["negative completion", { endedAt: -1 }, 10],
    ];

    for (const [label, overrides, attemptCount] of cases) {
      const result = buildTrainingTypeStats({
        exerciseKind: "scale-degree",
        sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 1, ...overrides })],
        attempts: includedAttempts("s", attemptCount, { correct: Math.min(8, attemptCount) }),
      });
      expect(result.savedAttemptCount, label).toBe(attemptCount);
      expect(result.points, label).toEqual([]);
    }
  });

  it("ignores attempts from other sessions and other exercise kinds", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [completedSession({ id: "s", questionCount: 10, endedAt: 1 })],
      attempts: [
        ...includedAttempts("s", 10, { correct: 4 }),
        ...includedAttempts("other", 10, { correct: 10 }),
        ...includedAttempts("s", 10, { correct: 10, exerciseKind: "interval" }),
      ],
    });
    expect(result.savedAttemptCount).toBe(20);
    expect(result.points).toEqual([
      {
        sessionId: "s",
        completedAt: 1,
        questionCount: 10,
        correctCount: 4,
        score: 0.4,
      },
    ]);
  });

  it("chooses the newest 10 points, then returns them oldest-to-newest", () => {
    const sessions = Array.from({ length: 12 }, (_, index) =>
      completedSession({ id: `s${index}`, endedAt: index + 1, questionCount: 10 }),
    );
    const attempts = sessions.flatMap((session) =>
      includedAttempts(session.id, 10, { correct: 10 }),
    );

    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions,
      attempts,
    });

    expect(result.points.map((point) => point.sessionId)).toEqual([
      "s2",
      "s3",
      "s4",
      "s5",
      "s6",
      "s7",
      "s8",
      "s9",
      "s10",
      "s11",
    ]);
  });

  it("uses session ID to deterministically order tied completion timestamps", () => {
    const result = buildTrainingTypeStats({
      exerciseKind: "scale-degree",
      sessions: [
        completedSession({ id: "b", endedAt: 10, questionCount: 10 }),
        completedSession({ id: "a", endedAt: 10, questionCount: 10 }),
      ],
      attempts: [
        ...includedAttempts("a", 10, { correct: 10 }),
        ...includedAttempts("b", 10, { correct: 10 }),
      ],
    });

    expect(result.points.map((point) => point.sessionId)).toEqual(["a", "b"]);
  });
});

