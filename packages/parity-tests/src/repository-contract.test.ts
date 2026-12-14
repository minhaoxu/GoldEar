import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";
import type { AttemptV1, SessionV1, TrainingRepository } from "@goldear/core";

import { openGoldenEarDb } from "../../../apps/pwa/src/storage/db";
import { openWechatTrainingRepository } from "../../../apps/wechat-mini/miniprogram/platform/storage/training-repository";
import { createWxStorageFixture } from "../../../apps/wechat-mini/tests/wx-storage-fixture";

const openedPwaDatabases: string[] = [];

function session(id: string): SessionV1 {
  return {
    schemaVersion: 1,
    id,
    exerciseKind: "scale-degree",
    normalizedConfig: {
      version: 1,
      exerciseKind: "scale-degree",
      candidateSet: ["1", "3"],
      tonicPitchClass: 0,
      hintKind: "tonic",
      intervalForms: [],
      questionRange: { minMidi: 48, maxMidi: 72 },
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      generatorVersion: "scale-degree-v1",
      scoringVersion: "scoring-v1",
    },
    configFingerprint: `${id}:fingerprint`,
    questionCount: 10,
    startedAt: 10,
    endedAt: null,
  };
}

function attempt(nextSession: SessionV1): AttemptV1 {
  return {
    schemaVersion: 1,
    id: `${nextSession.id}:attempt`,
    sessionId: nextSession.id,
    configFingerprint: nextSession.configFingerprint,
    question: {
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
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: "1",
    isCorrect: true,
    responseMs: 250,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 20,
    feedbackPlans: [],
  };
}

async function pwaRepository(): Promise<TrainingRepository> {
  const name = `parity-${openedPwaDatabases.length}`;
  openedPwaDatabases.push(name);
  return openGoldenEarDb(name);
}

async function wechatRepository(): Promise<TrainingRepository> {
  let generation = 0;
  return openWechatTrainingRepository(
    createWxStorageFixture().api,
    () => `generation-${generation += 1}`,
  );
}

afterEach(async () => {
  await Promise.all(openedPwaDatabases.splice(0).map((name) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
  })));
});

describe.each([
  ["PWA IndexedDB", pwaRepository],
  ["WeChat generation storage", wechatRepository],
] as const)("TrainingRepository contract: %s", (_label, createRepository) => {
  it("creates, reads, finishes, filters, and resets the same records", async () => {
    const repository = await createRepository();
    const nextSession = session("s");
    const nextAttempt = attempt(nextSession);

    await repository.createSession(nextSession);
    await repository.saveAttempt(nextAttempt);
    await repository.finishSession(nextSession.id, 30);

    expect(await repository.getSession(nextSession.id)).toMatchObject({ id: "s", endedAt: 30 });
    expect(await repository.listSessions("scale-degree")).toHaveLength(1);
    expect(await repository.listAttempts(nextSession.configFingerprint)).toEqual([nextAttempt]);

    await repository.resetTrainingData();
    expect(await repository.listSessions()).toEqual([]);
    expect(await repository.listAttempts()).toEqual([]);
    repository.close();
  });
});
