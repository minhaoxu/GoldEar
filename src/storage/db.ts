import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from "idb";

import type { AttemptV1, ExerciseKind, SessionV1 } from "../session/types";

type GoldenEarStores = "sessions" | "attempts";
type PersistenceStore = GoldenEarStores | "sessions+attempts";
export const DEFAULT_GOLDEN_EAR_DB_NAME = "golden-ear";

interface GoldenEarDbSchema extends DBSchema {
  sessions: {
    key: string;
    value: SessionV1;
    indexes: {
      startedAt: number;
      endedAt: number;
      exerciseKind: SessionV1["exerciseKind"];
      configFingerprint: string;
    };
  };
  attempts: {
    key: string;
    value: AttemptV1;
    indexes: {
      sessionId: string;
      answeredAt: number;
      inclusion: AttemptV1["inclusion"];
      configFingerprint: string;
    };
  };
}

export class PersistenceError extends Error {
  readonly operation: string;
  readonly store: PersistenceStore;
  override readonly cause: unknown;

  constructor(operation: string, store: PersistenceStore, cause: unknown) {
    super(`Persistence failed during ${operation} on ${store}`);
    this.name = "PersistenceError";
    this.operation = operation;
    this.store = store;
    this.cause = cause;
  }
}

export class SessionNotFoundError extends Error {
  readonly sessionId: string;

  constructor(sessionId: string) {
    super(`Session ${sessionId} not found`);
    this.name = "SessionNotFoundError";
    this.sessionId = sessionId;
  }
}

export interface GoldenEarDb {
  createSession(session: SessionV1): Promise<void>;
  saveAttempt(attempt: AttemptV1): Promise<void>;
  finishSession(sessionId: string, endedAt: number): Promise<void>;
  getSession(sessionId: string): Promise<SessionV1 | undefined>;
  listSessions(exerciseKind?: ExerciseKind): Promise<SessionV1[]>;
  listAttempts(configFingerprint?: string): Promise<AttemptV1[]>;
  resetTrainingData(): Promise<void>;
  close(): void;
}

function wrapPersistenceError(operation: string, store: PersistenceStore, error: unknown): PersistenceError {
  if (error instanceof PersistenceError) return error;
  return new PersistenceError(operation, store, error);
}

async function runWrite<T>(
  db: IDBPDatabase<GoldenEarDbSchema>,
  storeName: GoldenEarStores,
  operation: string,
  action: (store: IDBPObjectStore<GoldenEarDbSchema, [GoldenEarStores], GoldenEarStores, "readwrite">) => Promise<T>,
): Promise<T> {
  const tx = db.transaction(storeName, "readwrite");
  try {
    const result = await action(tx.store as IDBPObjectStore<GoldenEarDbSchema, [GoldenEarStores], GoldenEarStores, "readwrite">);
    await tx.done;
    return result;
  } catch (error) {
    try {
      await tx.done;
    } catch {
      // The original failure is the useful public error; observe tx.done so it does not leak.
    }
    if (error instanceof SessionNotFoundError) {
      throw error;
    }
    throw wrapPersistenceError(operation, storeName, error);
  }
}

export async function openGoldenEarDb(name = DEFAULT_GOLDEN_EAR_DB_NAME): Promise<GoldenEarDb> {
  const db = await openDB<GoldenEarDbSchema>(name, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("sessions")) {
        const sessions = database.createObjectStore("sessions", { keyPath: "id" });
        sessions.createIndex("startedAt", "startedAt");
        sessions.createIndex("endedAt", "endedAt");
        sessions.createIndex("exerciseKind", "exerciseKind");
        sessions.createIndex("configFingerprint", "configFingerprint");
      }

      if (!database.objectStoreNames.contains("attempts")) {
        const attempts = database.createObjectStore("attempts", { keyPath: "id" });
        attempts.createIndex("sessionId", "sessionId");
        attempts.createIndex("answeredAt", "answeredAt");
        attempts.createIndex("inclusion", "inclusion");
        attempts.createIndex("configFingerprint", "configFingerprint");
      }
    },
  });

  return {
    async createSession(session) {
      await runWrite(db, "sessions", "createSession", async (store) => {
        await store.add(session);
      });
    },

    async saveAttempt(attempt) {
      await runWrite(db, "attempts", "saveAttempt", async (store) => {
        await store.add(attempt);
      });
    },

    async finishSession(sessionId, endedAt) {
      await runWrite(db, "sessions", "finishSession", async (store) => {
        const existing = await store.get(sessionId);
        if (existing === undefined) {
          throw new SessionNotFoundError(sessionId);
        }
        await store.put({
          ...existing,
          endedAt,
        });
      });
    },

    async getSession(sessionId) {
      return db.get("sessions", sessionId);
    },

    async listSessions(exerciseKind) {
      if (exerciseKind === undefined) {
        return db.getAll("sessions");
      }

      return db.getAllFromIndex("sessions", "exerciseKind", exerciseKind);
    },

    async listAttempts(configFingerprint) {
      if (configFingerprint === undefined) {
        return db.getAll("attempts");
      }

      return db.getAllFromIndex("attempts", "configFingerprint", configFingerprint);
    },

    async resetTrainingData() {
      const tx = db.transaction(["sessions", "attempts"], "readwrite");
      try {
        await Promise.all([tx.objectStore("sessions").clear(), tx.objectStore("attempts").clear()]);
        await tx.done;
      } catch (error) {
        try {
          await tx.done;
        } catch {
          // Observe an aborted transaction so the original public error stays useful.
        }
        throw wrapPersistenceError("resetTrainingData", "sessions+attempts", error);
      }
    },

    close() {
      db.close();
    },
  };
}
