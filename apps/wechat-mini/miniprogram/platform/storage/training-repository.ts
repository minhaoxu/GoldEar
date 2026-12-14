import type { AttemptV1, ExerciseKind, SessionV1, TrainingRepository } from "@goldear/core";

import {
  ACTIVE_GENERATION_KEY,
  staleGenerationsKey,
  storageEntityKey,
  storageEntityPrefix,
  type StorageEntityKind,
} from "./keys";
import {
  getStorage,
  getStorageKeys,
  removeStorage,
  setStorage,
  type WxStorageApi,
} from "./wx-promises";

export const MAX_STORAGE_VALUE_BYTES = 1024 * 1024;

export class StorageValueTooLargeError extends Error {
  readonly bytes: number;

  constructor(bytes: number) {
    super(`storage-value-too-large:${bytes}`);
    this.name = "StorageValueTooLargeError";
    this.bytes = bytes;
  }
}

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const character of value) {
    const codePoint = character.codePointAt(0) as number;
    if (codePoint <= 0x7f) bytes += 1;
    else if (codePoint <= 0x7ff) bytes += 2;
    else if (codePoint <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

function assertStorageSize(value: unknown): void {
  const bytes = utf8ByteLength(JSON.stringify(value));
  if (bytes > MAX_STORAGE_VALUE_BYTES) throw new StorageValueTooLargeError(bytes);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

async function writeValue(api: WxStorageApi, key: string, value: unknown): Promise<void> {
  assertStorageSize(value);
  await setStorage(api, key, value);
}

async function cleanupStaleGenerations(api: WxStorageApi, activeGeneration: string): Promise<void> {
  const stored = await getStorage<unknown>(api, staleGenerationsKey());
  const stale = isStringArray(stored) ? stored : [];
  if (stale.length === 0) return;
  const keys = await getStorageKeys(api);
  const remaining: string[] = [];

  for (const generation of stale) {
    if (generation === activeGeneration) {
      remaining.push(generation);
      continue;
    }
    const generationKeys = keys.filter((key) => key.startsWith(storageEntityPrefix(generation)));
    const results = await Promise.allSettled(generationKeys.map((key) => removeStorage(api, key)));
    if (results.some((result) => result.status === "rejected")) remaining.push(generation);
  }

  await setStorage(api, staleGenerationsKey(), remaining);
}

async function readEntities<T>(
  api: WxStorageApi,
  generation: string,
  kind: StorageEntityKind,
): Promise<T[]> {
  const prefix = storageEntityPrefix(generation, kind);
  const keys = (await getStorageKeys(api)).filter((key) => key.startsWith(prefix)).sort();
  const values: T[] = [];
  for (const key of keys) {
    const value = await getStorage<T>(api, key);
    if (value !== undefined) values.push(value);
  }
  return values;
}

export async function openWechatTrainingRepository(
  api: WxStorageApi,
  randomUUID: () => string,
): Promise<TrainingRepository> {
  const storedGeneration = await getStorage<unknown>(api, ACTIVE_GENERATION_KEY);
  let activeGeneration = typeof storedGeneration === "string" && storedGeneration.length > 0
    ? storedGeneration
    : randomUUID();
  if (storedGeneration !== activeGeneration) await setStorage(api, ACTIVE_GENERATION_KEY, activeGeneration);
  await cleanupStaleGenerations(api, activeGeneration);

  async function createEntity(kind: StorageEntityKind, id: string, value: unknown): Promise<void> {
    const key = storageEntityKey(activeGeneration, kind, id);
    if (await getStorage(api, key) !== undefined) throw new Error(`duplicate-${kind}-id:${id}`);
    await writeValue(api, key, value);
  }

  return {
    createSession(value) {
      return createEntity("session", value.id, value);
    },
    saveAttempt(value) {
      return createEntity("attempt", value.id, value);
    },
    async finishSession(sessionId, endedAt) {
      const key = storageEntityKey(activeGeneration, "session", sessionId);
      const existing = await getStorage<SessionV1>(api, key);
      if (!existing) throw new Error(`session-not-found:${sessionId}`);
      await writeValue(api, key, { ...existing, endedAt });
    },
    getSession(sessionId) {
      return getStorage<SessionV1>(api, storageEntityKey(activeGeneration, "session", sessionId));
    },
    async listSessions(exerciseKind?: ExerciseKind) {
      const values = await readEntities<SessionV1>(api, activeGeneration, "session");
      return values
        .filter((value) => exerciseKind === undefined || value.exerciseKind === exerciseKind)
        .sort((left, right) => left.startedAt - right.startedAt || left.id.localeCompare(right.id));
    },
    async listAttempts(configFingerprint?: string) {
      const values = await readEntities<AttemptV1>(api, activeGeneration, "attempt");
      return values
        .filter((value) => configFingerprint === undefined || value.configFingerprint === configFingerprint)
        .sort((left, right) => (left.answeredAt ?? Number.MAX_SAFE_INTEGER)
          - (right.answeredAt ?? Number.MAX_SAFE_INTEGER)
          || left.id.localeCompare(right.id));
    },
    async resetTrainingData() {
      const oldGeneration = activeGeneration;
      const storedStale = await getStorage<unknown>(api, staleGenerationsKey());
      const stale = isStringArray(storedStale) ? storedStale : [];
      if (!stale.includes(oldGeneration)) {
        await setStorage(api, staleGenerationsKey(), [...stale, oldGeneration]);
      }
      const nextGeneration = randomUUID();
      await setStorage(api, ACTIVE_GENERATION_KEY, nextGeneration);
      activeGeneration = nextGeneration;
      await cleanupStaleGenerations(api, activeGeneration);
    },
    close() {
      // wx storage is process-managed and has no connection to close.
    },
  };
}
