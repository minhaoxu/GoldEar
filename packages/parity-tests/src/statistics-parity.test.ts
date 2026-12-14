import { describe, expect, it } from "vitest";
import {
  buildTrainingTypeStats as buildSourceStats,
  type AttemptV1,
  type ExerciseKind,
  type SessionV1,
} from "@goldear/core";
import { buildTrainingTypeStats as buildGeneratedStats } from "../../../apps/wechat-mini/miniprogram/shared-generated/index.js";

import { readFixture } from "./fixture-reader";

type TrainingSeed = {
  sessionId: string;
  questionCount: 10;
  correctness: boolean[];
  startedAt: number;
  endedAt: number | null;
  expectedScore?: number;
};

function records(seed: TrainingSeed, exerciseKind: ExerciseKind): { session: SessionV1; attempts: AttemptV1[] } {
  const normalizedConfig = {
    version: 1 as const,
    exerciseKind,
    candidateSet: exerciseKind === "scale-degree" ? ["1", "3"] : ["P1", "m3"],
    tonicPitchClass: exerciseKind === "scale-degree" ? 0 : null,
    hintKind: exerciseKind === "scale-degree" ? "tonic" as const : null,
    intervalForms: exerciseKind === "interval" ? ["melodicAscending" as const] : [],
    questionRange: { minMidi: 48, maxMidi: 84 },
    instrumentId: "piano" as const,
    assetVersion: "piano-demo-v1",
    generatorVersion: exerciseKind === "scale-degree" ? "scale-degree-v1" : "interval-v1",
    scoringVersion: "scoring-v1",
  };
  const session: SessionV1 = {
    schemaVersion: 1,
    id: seed.sessionId,
    exerciseKind,
    normalizedConfig,
    configFingerprint: `${seed.sessionId}:hash`,
    questionCount: seed.questionCount,
    startedAt: seed.startedAt,
    endedAt: seed.endedAt,
  };
  const attempts = seed.correctness.map((correct, index): AttemptV1 => ({
    schemaVersion: 1,
    id: `${seed.sessionId}:attempt:${index}`,
    sessionId: seed.sessionId,
    configFingerprint: session.configFingerprint,
    question: {
      schemaVersion: 1,
      id: `${seed.sessionId}:question:${index}`,
      exerciseKind,
      generatorVersion: normalizedConfig.generatorVersion,
      configFingerprintPayload: normalizedConfig,
      cuePlan: null,
      promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v1", events: [] },
      correctAnswer: "answer",
      musicMetadata: {},
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: correct ? "answer" : "wrong",
    isCorrect: correct,
    responseMs: 250,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: seed.startedAt + index + 1,
    feedbackPlans: [],
  }));
  return { session, attempts };
}

describe("statistics parity", () => {
  it("keeps complete kinds isolated and excludes incomplete sessions", async () => {
    const fixture = await readFixture<{ scale: TrainingSeed; interval: TrainingSeed; incomplete: TrainingSeed }>("recent-training.json");
    const scale = records(fixture.scale, "scale-degree");
    const interval = records(fixture.interval, "interval");
    const incomplete = records(fixture.incomplete, "scale-degree");
    const sessions = [scale.session, interval.session, incomplete.session];
    const attempts = [...scale.attempts, ...interval.attempts, ...incomplete.attempts];

    for (const exerciseKind of ["scale-degree", "interval"] as const) {
      const input = { exerciseKind, sessions, attempts };
      const source = buildSourceStats(input);
      const generated = buildGeneratedStats(input);
      expect(generated).toEqual(source);
      expect(source.points).toHaveLength(1);
      expect(source.points[0]?.score).toBe(exerciseKind === "scale-degree"
        ? fixture.scale.expectedScore
        : fixture.interval.expectedScore);
    }
  });
});
