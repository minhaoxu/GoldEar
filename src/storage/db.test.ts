import { afterEach, describe, expect, it, vi } from "vitest";

import type { ConfigFingerprintPayloadV1, SessionV1, AttemptV1, QuestionV1 } from "../session/types";

import { PersistenceError, SessionNotFoundError, openGoldenEarDb } from "./db";

const NORMALIZED_CONFIG: ConfigFingerprintPayloadV1 = {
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
};

const CREATED_DATABASES = new Set<string>();

function uniqueDbName(): string {
  const name = `golden-ear-test-${crypto.randomUUID()}`;
  CREATED_DATABASES.add(name);
  return name;
}

function promptPlan() {
  return {
    version: 1 as const,
    instrumentId: "piano" as const,
    assetVersion: "piano-demo-v1",
    events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
  };
}

function question(overrides: Partial<QuestionV1> = {}): QuestionV1 {
  return {
    schemaVersion: 1,
    id: "question-1",
    exerciseKind: "scale-degree",
    generatorVersion: "scale-degree-generator-v1",
    configFingerprintPayload: NORMALIZED_CONFIG,
    cuePlan: null,
    promptPlan: promptPlan(),
    correctAnswer: "1",
    musicMetadata: {
      tonicPitchClass: 0,
      targetMidi: 60,
      candidateSet: ["1", "3", "5"],
    },
    ...overrides,
  };
}

function session(overrides: Partial<SessionV1> = {}): SessionV1 {
  return {
    schemaVersion: 1,
    id: "session-1",
    exerciseKind: "scale-degree",
    normalizedConfig: NORMALIZED_CONFIG,
    configFingerprint: "fingerprint-1",
    startedAt: 1_762_054_400_000,
    endedAt: null,
    ...overrides,
  };
}

function includedAttempt(overrides: Partial<AttemptV1> = {}): AttemptV1 {
  return {
    schemaVersion: 1,
    id: "attempt-1",
    sessionId: "session-1",
    configFingerprint: "fingerprint-1",
    question: question(),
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

afterEach(async () => {
  await Promise.all(
    [...CREATED_DATABASES].map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.deleteDatabase(name);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error ?? new Error("deleteDatabase failed"));
          request.onblocked = () => reject(new Error("deleteDatabase blocked"));
        }),
    ),
  );
  CREATED_DATABASES.clear();
});

describe("openGoldenEarDb", () => {
  it("resolves saveAttempt only after the transaction commits", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      await db.createSession(session());

      const attempt = includedAttempt({ id: "attempt-committed" });
      await db.saveAttempt(attempt);

      expect(await db.listAttempts(attempt.configFingerprint)).toEqual([attempt]);
    } finally {
      db.close();
    }
  });

  it("retains unfinished sessions with endedAt null after reopening the database", async () => {
    const name = uniqueDbName();
    const firstDb = await openGoldenEarDb(name);
    const unfinished = session({ id: "session-open", endedAt: null });

    try {
      await firstDb.createSession(unfinished);
    } finally {
      firstDb.close();
    }

    const reopened = await openGoldenEarDb(name);
    try {
      expect(await reopened.getSession(unfinished.id)).toEqual(unfinished);
    } finally {
      reopened.close();
    }
  });

  it("persists finished sessions and filters attempts by exact config fingerprint", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      const currentSession = session({ id: "session-finished" });
      await db.createSession(currentSession);

      await db.saveAttempt(includedAttempt({ id: "attempt-matching", sessionId: currentSession.id }));
      await db.saveAttempt(
        includedAttempt({
          id: "attempt-other-fingerprint",
          sessionId: currentSession.id,
          configFingerprint: "fingerprint-2",
        }),
      );
      await db.finishSession(currentSession.id, 1_762_054_499_999);

      expect(await db.getSession(currentSession.id)).toEqual({
        ...currentSession,
        endedAt: 1_762_054_499_999,
      });
      expect(await db.listAttempts("fingerprint-1")).toEqual([
        includedAttempt({ id: "attempt-matching", sessionId: currentSession.id }),
      ]);
    } finally {
      db.close();
    }
  });

  it("lists sessions by exercise type without changing stored records", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      await db.createSession(session({ id: "scale", exerciseKind: "scale-degree" }));
      await db.createSession(session({ id: "interval", exerciseKind: "interval" }));

      expect(await db.listSessions("interval")).toEqual([
        session({ id: "interval", exerciseKind: "interval" }),
      ]);
      expect(await db.listSessions()).toHaveLength(2);
    } finally {
      db.close();
    }
  });

  it("clears sessions and attempts in one transaction", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      await db.createSession(session({ id: "complete" }));
      await db.saveAttempt(includedAttempt({ sessionId: "complete" }));

      await db.resetTrainingData();

      expect(await db.listSessions()).toEqual([]);
      expect(await db.listAttempts()).toEqual([]);
    } finally {
      db.close();
    }
  });

  it("rejects finishSession for a missing session with SessionNotFoundError instead of PersistenceError", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      const rejection = db.finishSession("missing-session", 1_762_054_499_999);

      await expect(rejection).rejects.toMatchObject({
        name: "SessionNotFoundError",
        sessionId: "missing-session",
        message: "Session missing-session not found",
      });
      await expect(rejection).rejects.not.toBeInstanceOf(PersistenceError);
      await expect(rejection).rejects.toBeInstanceOf(SessionNotFoundError);
    } finally {
      db.close();
    }
  });

  it("propagates transaction failures as PersistenceError through the public API", async () => {
    const db = await openGoldenEarDb(uniqueDbName());
    try {
      await db.createSession(session());

      const duplicate = includedAttempt({ id: "attempt-duplicate" });
      await db.saveAttempt(duplicate);

      await expect(db.saveAttempt(duplicate)).rejects.toBeInstanceOf(PersistenceError);
      expect(await db.listAttempts(duplicate.configFingerprint)).toEqual([duplicate]);
    } finally {
      db.close();
    }
  });

  it("rejects saveAttempt when the native transaction aborts after add succeeds and does not commit the attempt", async () => {
    const name = uniqueDbName();
    const db = await openGoldenEarDb(name);
    await db.createSession(session());

    const nativeAdd = IDBObjectStore.prototype.add;
    const abortSpy = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(function (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore["add"]>
      ): IDBRequest<IDBValidKey> {
        const request = nativeAdd.apply(this, args);
        if (this.transaction.db.name === name && this.name === "attempts") {
          request.addEventListener(
            "success",
            () => {
              this.transaction.abort();
            },
            { once: true },
          );
        }
        return request;
      });

    const doomedAttempt = includedAttempt({ id: "attempt-aborted" });

    try {
      await expect(db.saveAttempt(doomedAttempt)).rejects.toBeInstanceOf(PersistenceError);
      expect(await db.listAttempts(doomedAttempt.configFingerprint)).toEqual([]);
    } finally {
      abortSpy.mockRestore();
      db.close();
    }
  });

  it("rejects resetTrainingData when the native transaction aborts and rolls back both stores after reopening", async () => {
    const name = uniqueDbName();
    const db = await openGoldenEarDb(name);

    const originalSession = session({ id: "session-to-keep" });
    const originalAttempt = includedAttempt({ id: "attempt-to-keep", sessionId: originalSession.id });

    await db.createSession(originalSession);
    await db.saveAttempt(originalAttempt);

    const nativeClear = IDBObjectStore.prototype.clear;
    const abortSpy = vi
      .spyOn(IDBObjectStore.prototype, "clear")
      .mockImplementation(function (this: IDBObjectStore): IDBRequest<undefined> {
        const request = nativeClear.apply(this);
        if (this.transaction.db.name === name && this.name === "attempts") {
          request.addEventListener(
            "success",
            () => {
              this.transaction.abort();
            },
            { once: true },
          );
        }
        return request;
      });

    try {
      await expect(db.resetTrainingData()).rejects.toMatchObject({
        name: "PersistenceError",
        operation: "resetTrainingData",
        store: "sessions+attempts",
        message: "Persistence failed during resetTrainingData on sessions+attempts",
      });
    } finally {
      abortSpy.mockRestore();
      db.close();
    }

    const reopened = await openGoldenEarDb(name);
    try {
      expect(await reopened.listSessions()).toEqual([originalSession]);
      expect(await reopened.listAttempts()).toEqual([originalAttempt]);
    } finally {
      reopened.close();
    }
  });
});
