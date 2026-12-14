import { expect, it } from "vitest";

import type { AudioPlanV1 } from "../audio/types";
import { createE2EAppDeps, type GoldenEarE2EBridge } from "./e2e-bridge";
import {
  sessionData,
  trainingAttemptsFixture,
  trainingSessionFixture,
} from "../test/ui-fixtures";

const plan: AudioPlanV1 = {
  version: 1,
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  events: [{ midi: 60, startMs: 0, durationMs: 100, velocity: 0.8 }],
};

const plan2: AudioPlanV1 = {
  ...plan,
  events: [{ midi: 62, startMs: 0, durationMs: 100, velocity: 0.8 }],
};

it("fails creation once while preserving real database finish semantics", async () => {
  const controls = { failCreateSessionsRemaining: 1 };
  const openDb = createE2EAppDeps(controls).openDb;
  expect(openDb).toEqual(expect.any(Function));
  const db = await openDb!();
  const session = { ...sessionData, id: `bridge-create-${crypto.randomUUID()}` };
  try {
    await expect(db.createSession(session)).rejects.toThrow("e2e-create-session-failure");
    expect(await db.getSession(session.id)).toBeUndefined();
    await expect(db.finishSession(session.id, 1000)).rejects.toMatchObject({ name: "SessionNotFoundError" });
    await db.createSession(session);
    await db.finishSession(session.id, 1000);
    expect(await db.getSession(session.id)).toEqual({ ...session, endedAt: 1000 });
    expect(controls.failCreateSessionsRemaining).toBe(0);
  } finally { db.close(); }
});

it("opens a named test database when requested", async () => {
  const name = `bridge-e2e-db-${crypto.randomUUID()}`;
  const openDb = createE2EAppDeps({ dbName: name }).openDb;
  expect(openDb).toEqual(expect.any(Function));
  const db = await openDb!();
  const session = { ...sessionData, id: `bridge-db-${crypto.randomUUID()}` };
  try {
    await db.createSession(session);
    expect(await db.getSession(session.id)).toEqual(session);
  } finally {
    db.close();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
      request.onblocked = () => reject(new Error("delete-db-blocked"));
    });
  }
});

it("seeds complete incomplete and legacy records only when the bridge is configured", async () => {
  const dbName = `bridge-seed-${crypto.randomUUID()}`;
  await deleteDb("golden-ear");
  await deleteDb(dbName);
  const depsWithoutBridge = createE2EAppDeps(undefined);
  expect("seedTrainingData" in depsWithoutBridge).toBe(false);

  const bridge: GoldenEarE2EBridge = { dbName };
  expect(bridge.seedTrainingData).toBeUndefined();
  const deps = createE2EAppDeps(bridge);
  expect(bridge.seedTrainingData).toEqual(expect.any(Function));
  const complete = trainingSessionFixture({ id: "complete", endedAt: 10 });
  const incomplete = trainingSessionFixture({ id: "incomplete", endedAt: null });
  const legacy = (() => {
    const { questionCount, ...session } = trainingSessionFixture({ id: "legacy", endedAt: 30 });
    void questionCount;
    return session;
  })();
  try {
    await bridge.seedTrainingData!({
      sessions: [complete, incomplete, legacy],
      attempts: [
        ...trainingAttemptsFixture({ sessionId: complete.id, count: 10, correct: 7 }),
        ...trainingAttemptsFixture({ sessionId: incomplete.id, count: 3, correct: 3 }),
        ...trainingAttemptsFixture({ sessionId: legacy.id, count: 10, correct: 10 }),
      ],
    });
    const db = await deps.openDb!();
    try {
      expect(await db.listSessions()).toEqual([complete, incomplete, legacy]);
      expect(await db.listAttempts()).toHaveLength(23);
    } finally {
      db.close();
    }
    const defaultDb = await openDbBridgeDefaultDb();
    try {
      expect(await defaultDb.listSessions()).toEqual([]);
      expect(await defaultDb.listAttempts()).toEqual([]);
    } finally {
      defaultDb.close();
    }
  } finally {
    await deleteDb(dbName);
    await deleteDb("golden-ear");
  }
});

it("does not expose raw seeding without an explicit isolated dbName", async () => {
  await deleteDb("golden-ear");
  const controls = bridge();
  expect(controls.seedTrainingData).toBeUndefined();

  const deps = createE2EAppDeps(controls);

  expect(deps.createAudio).toEqual(expect.any(Function));
  expect(deps.openDb).toBeUndefined();
  expect(controls.seedTrainingData).toBeUndefined();

  const audio = deps.createAudio!();
  const playback = audio.play(plan);
  expect(controls.audio?.completeNext).toEqual(expect.any(Function));
  controls.audio?.completeNext?.();
  await expect(playback).resolves.toBe("completed");
});

it("does not expose or run raw seeding for the production default database name", async () => {
  await deleteDb("golden-ear");
  const sentinel = trainingSessionFixture({ id: "production-sentinel", endedAt: 10 });
  const productionDb = await openDbBridgeDefaultDb();
  await productionDb.createSession(sentinel);
  productionDb.close();

  const controls: GoldenEarE2EBridge = { dbName: "golden-ear" };
  const deps = createE2EAppDeps(controls);
  expect(controls.seedTrainingData).toBeUndefined();
  expect(deps.openDb).toEqual(expect.any(Function));

  const reopened = await deps.openDb!();
  try {
    expect(await reopened.listSessions()).toEqual([sentinel]);
    expect(await reopened.listAttempts()).toEqual([]);
  } finally {
    reopened.close();
    await deleteDb("golden-ear");
  }
});

function bridge(): GoldenEarE2EBridge {
  return {
    audio: {
      completeNext: null,
      lastPlan: null,
      playCount: 0,
    },
  };
}

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
    request.onblocked = () => reject(new Error("delete-db-blocked"));
  });
}

async function openDbBridgeDefaultDb() {
  const openDb = createE2EAppDeps({ dbName: "golden-ear" }).openDb;
  if (!openDb) throw new Error("default-openDb-unavailable");
  return openDb();
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

it("settles the active fake playback as cancelled when cancelled", async () => {
  const controls = bridge();
  const audio = createE2EAppDeps(controls).createAudio!();
  let result: unknown;

  const playback = audio.play(plan).then((value) => {
    result = value;
  });
  expect(controls.audio?.completeNext).toEqual(expect.any(Function));

  audio.cancel();
  await flushMicrotasks();

  expect(result).toBe("cancelled");
  expect(controls.audio?.completeNext).toBeNull();
  await expect(playback).resolves.toBeUndefined();
});

it("cancels the previous fake playback when a new one starts", async () => {
  const controls = bridge();
  const audio = createE2EAppDeps(controls).createAudio!();
  let first: unknown;
  let second: unknown;

  const firstPlayback = audio.play(plan).then((value) => {
    first = value;
  });
  const staleComplete = controls.audio?.completeNext;

  const secondPlayback = audio.play(plan2).then((value) => {
    second = value;
  });
  await flushMicrotasks();

  expect(first).toBe("cancelled");
  expect(second).toBeUndefined();
  expect(controls.audio?.lastPlan).toEqual(plan2);
  expect(controls.audio?.completeNext).not.toBe(staleComplete);

  staleComplete?.();
  await flushMicrotasks();
  expect(second).toBeUndefined();

  controls.audio?.completeNext?.();
  await flushMicrotasks();

  expect(second).toBe("completed");
  await expect(firstPlayback).resolves.toBeUndefined();
  await expect(secondPlayback).resolves.toBeUndefined();
});
