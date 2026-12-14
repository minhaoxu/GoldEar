import { describe, expect, it } from "vitest";
import {
  createTrainingState as createSourceState,
  trainingReducer as sourceReducer,
  type QuestionV1,
  type SessionV1,
} from "@goldear/core";
import {
  createTrainingState as createGeneratedState,
  trainingReducer as generatedReducer,
} from "../../../apps/wechat-mini/miniprogram/shared-generated/index.js";

import { readFixture } from "./fixture-reader";

describe("session reducer parity", () => {
  it("produces the same locked phase and attempt sequence", async () => {
    const fixture = await readFixture<{ expectedPhases: string[] }>("scale-degree-session.json");
    const normalizedConfig = {
      version: 1 as const,
      exerciseKind: "scale-degree" as const,
      candidateSet: ["1", "3"],
      tonicPitchClass: 0,
      hintKind: "tonic" as const,
      intervalForms: [],
      questionRange: { minMidi: 48, maxMidi: 84 },
      instrumentId: "piano" as const,
      assetVersion: "piano-demo-v1",
      generatorVersion: "scale-degree-v1",
      scoringVersion: "scoring-v1",
    };
    const session: SessionV1 = {
      schemaVersion: 1,
      id: "session",
      exerciseKind: "scale-degree",
      normalizedConfig,
      configFingerprint: "hash",
      questionCount: 10,
      startedAt: 1,
      endedAt: null,
    };
    const question: QuestionV1 = {
      schemaVersion: 1,
      id: "question",
      exerciseKind: "scale-degree",
      generatorVersion: "scale-degree-v1",
      configFingerprintPayload: normalizedConfig,
      cuePlan: null,
      promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v1", events: [] },
      correctAnswer: "1",
      musicMetadata: {},
    };
    const actions = [
      { type: "QUESTION_READY" as const, question },
      { type: "PLAYBACK_COMPLETED" as const, now: 10 },
      { type: "ANSWER" as const, answer: "1", now: 20, feedbackPlans: [] },
      { type: "PERSISTED" as const },
    ];
    let source = createSourceState(session, 10);
    let generated = createGeneratedState(session, 10);
    const phases: string[] = [];
    for (const action of actions) {
      source = sourceReducer(source, action);
      generated = generatedReducer(generated, action);
      phases.push(source.phase);
      expect(generated).toEqual(source);
    }
    expect(phases).toEqual(fixture.expectedPhases);
    expect(source.pendingAttempt).toMatchObject({
      inclusion: "included",
      userAnswer: "1",
      isCorrect: true,
      responseMs: 10,
    });
  });
});
