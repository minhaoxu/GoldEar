import { describe, expect, it } from "vitest";
import type { AttemptV1, QuestionV1, SessionV1 } from "@goldear/core";

import {
  openWechatTrainingRepository,
  StorageValueTooLargeError,
} from "../miniprogram/platform/storage/training-repository";
import {
  ACTIVE_GENERATION_KEY,
  INTERVAL_CONFIG_KEY,
  staleGenerationsKey,
  storageEntityKey,
} from "../miniprogram/platform/storage/keys";
import { createWxStorageFixture } from "./wx-storage-fixture";

const normalizedConfig = {
  version: 1 as const,
  exerciseKind: "scale-degree" as const,
  candidateSet: ["1", "3"],
  tonicPitchClass: 0,
  hintKind: "tonic" as const,
  intervalForms: [],
  questionRange: { minMidi: 48, maxMidi: 72 },
  instrumentId: "piano" as const,
  assetVersion: "piano-demo-v1",
  generatorVersion: "scale-degree-v1",
  scoringVersion: "scoring-v1",
};

function session(id: string, exerciseKind: SessionV1["exerciseKind"] = "scale-degree"): SessionV1 {
  return {
    schemaVersion: 1,
    id,
    exerciseKind,
    normalizedConfig: exerciseKind === "scale-degree"
      ? normalizedConfig
      : { ...normalizedConfig, exerciseKind: "interval", tonicPitchClass: null, hintKind: null },
    configFingerprint: `${id}:fingerprint`,
    questionCount: 10,
    startedAt: id === "later" ? 20 : 10,
    endedAt: null,
  };
}

function question(nextSession: SessionV1): QuestionV1 {
  return {
    schemaVersion: 1,
    id: `${nextSession.id}:question`,
    exerciseKind: nextSession.exerciseKind,
    generatorVersion: nextSession.normalizedConfig.generatorVersion,
    configFingerprintPayload: nextSession.normalizedConfig,
    cuePlan: null,
    promptPlan: {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      events: [],
    },
    correctAnswer: "1",
    musicMetadata: {},
  };
}

function attempt(nextSession: SessionV1, id = `${nextSession.id}:attempt`): AttemptV1 {
  return {
    schemaVersion: 1,
    id,
    sessionId: nextSession.id,
    configFingerprint: nextSession.configFingerprint,
    question: question(nextSession),
    inclusion: "included",
    excludedReason: null,
    userAnswer: "1",
    isCorrect: true,
    responseMs: 250,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 30,
    feedbackPlans: [],
  };
}

describe("openWechatTrainingRepository", () => {
  it("initializes a generation and rejects duplicate entity IDs", async () => {
    const fixture = createWxStorageFixture();
    const repository = await openWechatTrainingRepository(fixture.api, () => "generation-a");
    const value = session("s");

    await repository.createSession(value);
    await repository.saveAttempt(attempt(value));

    expect(fixture.values.get(ACTIVE_GENERATION_KEY)).toBe("generation-a");
    expect(fixture.values.get(storageEntityKey("generation-a", "session", "s"))).toEqual(value);
    await expect(repository.createSession(value)).rejects.toThrow("duplicate-session-id:s");
    await expect(repository.saveAttempt(attempt(value))).rejects.toThrow("duplicate-attempt-id:s:attempt");
  });

  it("finishes, sorts, and filters sessions and attempts", async () => {
    const fixture = createWxStorageFixture();
    const repository = await openWechatTrainingRepository(fixture.api, () => "generation-a");
    const later = session("later", "interval");
    const earlier = session("earlier");
    await repository.createSession(later);
    await repository.createSession(earlier);
    await repository.saveAttempt(attempt(later));
    await repository.saveAttempt(attempt(earlier));

    await repository.finishSession("earlier", 40);

    expect((await repository.getSession("earlier"))?.endedAt).toBe(40);
    expect((await repository.listSessions()).map((value) => value.id)).toEqual(["earlier", "later"]);
    expect((await repository.listSessions("interval")).map((value) => value.id)).toEqual(["later"]);
    expect(await repository.listAttempts(earlier.configFingerprint)).toEqual([attempt(earlier)]);
    await expect(repository.finishSession("missing", 50)).rejects.toThrow("session-not-found:missing");
  });

  it("rejects one serialized value larger than one MiB", async () => {
    const fixture = createWxStorageFixture();
    const repository = await openWechatTrainingRepository(fixture.api, () => "generation-a");
    const oversized = { ...session("oversized"), configFingerprint: "x".repeat(1024 * 1024) };

    await expect(repository.createSession(oversized)).rejects.toBeInstanceOf(StorageValueTooLargeError);
  });

  it("switches generations atomically, preserves preferences, and retries stale cleanup", async () => {
    const fixture = createWxStorageFixture({
      [INTERVAL_CONFIG_KEY]: { schemaVersion: 1, config: { questionCount: 20 } },
    });
    const generations = ["generation-a", "generation-b", "generation-c"];
    const repository = await openWechatTrainingRepository(fixture.api, () => generations.shift() as string);
    const oldSession = session("old");
    await repository.createSession(oldSession);
    const oldKey = storageEntityKey("generation-a", "session", oldSession.id);
    fixture.failNextRemove(oldKey);

    await repository.resetTrainingData();

    expect(fixture.values.get(ACTIVE_GENERATION_KEY)).toBe("generation-b");
    expect(await repository.listSessions()).toEqual([]);
    expect(fixture.values.get(INTERVAL_CONFIG_KEY)).toEqual({ schemaVersion: 1, config: { questionCount: 20 } });
    expect(fixture.values.has(oldKey)).toBe(true);
    expect(fixture.values.get(staleGenerationsKey())).toEqual(["generation-a"]);

    const reopened = await openWechatTrainingRepository(fixture.api, () => generations.shift() as string);
    expect(await reopened.listSessions()).toEqual([]);
    expect(fixture.values.has(oldKey)).toBe(false);
    expect(fixture.values.get(staleGenerationsKey())).toEqual([]);
  });
});
