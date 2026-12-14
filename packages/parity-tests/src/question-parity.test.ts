import { describe, expect, it } from "vitest";
import {
  PIANO_DEMO_MANIFEST,
  createIntervalExercise as createSourceInterval,
  createScaleDegreeExercise as createSourceScale,
  type IntervalConfig,
  type ScaleDegreeConfig,
  type SessionV1,
} from "@goldear/core";
import {
  createIntervalExercise as createGeneratedInterval,
  createScaleDegreeExercise as createGeneratedScale,
} from "../../../apps/wechat-mini/miniprogram/shared-generated/index.js";

import { randomSequence, readFixture } from "./fixture-reader";

const baseSession: Omit<SessionV1, "exerciseKind" | "normalizedConfig"> = {
  schemaVersion: 1,
  id: "session",
  configFingerprint: "hash",
  questionCount: 10,
  startedAt: 1,
  endedAt: null,
};

describe("question parity", () => {
  it("generates the locked scale-degree question from source and generated core", async () => {
    const fixture = await readFixture<{
      config: ScaleDegreeConfig;
      randomValues: number[];
      questionId: string;
      expectedQuestion: { correctAnswer: string; targetMidi: number; cueEvents: unknown[]; promptEvents: unknown[] };
    }>("scale-degree-session.json");
    const normalizedConfig = {
      version: 1 as const,
      exerciseKind: "scale-degree" as const,
      candidateSet: fixture.config.candidateSet.map(String),
      tonicPitchClass: fixture.config.tonicPitchClass,
      hintKind: fixture.config.hintKind,
      intervalForms: [],
      questionRange: fixture.config.questionRange,
      instrumentId: fixture.config.instrumentId,
      assetVersion: fixture.config.assetVersion,
      generatorVersion: "scale-degree-v1",
      scoringVersion: "scoring-v1",
    };
    const session: SessionV1 = { ...baseSession, exerciseKind: "scale-degree", normalizedConfig };
    const source = createSourceScale(fixture.config, PIANO_DEMO_MANIFEST.playableRange, randomSequence(fixture.randomValues), () => fixture.questionId).nextQuestion(session);
    const generated = createGeneratedScale(fixture.config, PIANO_DEMO_MANIFEST.playableRange, randomSequence(fixture.randomValues), () => fixture.questionId).nextQuestion(session);
    expect(generated).toEqual(source);
    expect(source).toMatchObject({
      correctAnswer: fixture.expectedQuestion.correctAnswer,
      musicMetadata: { targetMidi: fixture.expectedQuestion.targetMidi },
      cuePlan: { events: fixture.expectedQuestion.cueEvents },
      promptPlan: { events: fixture.expectedQuestion.promptEvents },
    });
  });

  it("generates the locked interval question from source and generated core", async () => {
    const fixture = await readFixture<{
      config: IntervalConfig;
      randomValues: number[];
      questionId: string;
      expectedQuestion: { correctAnswer: string; form: string; firstMidi: number; secondMidi: number; promptEvents: unknown[] };
    }>("interval-session.json");
    const normalizedConfig = {
      version: 1 as const,
      exerciseKind: "interval" as const,
      candidateSet: fixture.config.candidateSet,
      tonicPitchClass: null,
      hintKind: null,
      intervalForms: fixture.config.forms,
      questionRange: fixture.config.questionRange,
      instrumentId: fixture.config.instrumentId,
      assetVersion: fixture.config.assetVersion,
      generatorVersion: "interval-v1",
      scoringVersion: "scoring-v1",
    };
    const session: SessionV1 = { ...baseSession, exerciseKind: "interval", normalizedConfig };
    const source = createSourceInterval(fixture.config, PIANO_DEMO_MANIFEST.playableRange, randomSequence(fixture.randomValues), () => fixture.questionId).nextQuestion(session);
    const generated = createGeneratedInterval(fixture.config, PIANO_DEMO_MANIFEST.playableRange, randomSequence(fixture.randomValues), () => fixture.questionId).nextQuestion(session);
    expect(generated).toEqual(source);
    expect(source).toMatchObject({
      correctAnswer: fixture.expectedQuestion.correctAnswer,
      musicMetadata: {
        form: fixture.expectedQuestion.form,
        firstMidi: fixture.expectedQuestion.firstMidi,
        secondMidi: fixture.expectedQuestion.secondMidi,
      },
      promptPlan: { events: fixture.expectedQuestion.promptEvents },
    });
  });
});
