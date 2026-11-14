import type { AudioEngine, PlaybackResult } from "../audio/audio-engine";
import type { AudioPlanV1 } from "../audio/types";
import type { AttemptV1, SessionV1 } from "../session/types";
import type { GoldenEarDb } from "../storage/db";
import { DEFAULT_GOLDEN_EAR_DB_NAME, openGoldenEarDb } from "../storage/db";

type E2EAudioControls = {
  completeNext: (() => void) | null;
  lastPlan: AudioPlanV1 | null;
  playCount: number;
};

export type GoldenEarE2EBridge = {
  randomValues?: number[];
  now?: () => number;
  randomUUID?: () => string;
  dbName?: string;
  audio?: E2EAudioControls;
  failSaveAttemptsRemaining?: number;
  failCreateSessionsRemaining?: number;
  seedTrainingData?: (input: {
    sessions: readonly SessionV1[];
    attempts: readonly AttemptV1[];
  }) => Promise<void>;
};

export type E2EAppDeps = {
  createAudio?: () => AudioEngine;
  openDb?: () => Promise<GoldenEarDb>;
  now?: () => number;
  random?: () => number;
  randomUUID?: () => string;
};

function createControlledAudio(controls: E2EAudioControls): AudioEngine {
  let state: ReturnType<AudioEngine["currentState"]> = "running";
  let active: { resolve: (result: PlaybackResult) => void } | null = null;
  const cancelActive = () => {
    const playback = active;
    active = null;
    controls.completeNext = null;
    playback?.resolve("cancelled");
  };
  return {
    currentState: () => state,
    subscribeState: () => () => {},
    async resumeFromUserGesture() {
      state = "running";
    },
    play(plan: AudioPlanV1) {
      cancelActive();
      controls.lastPlan = plan;
      controls.playCount += 1;
      return new Promise<PlaybackResult>((resolve) => {
        const playback = { resolve };
        active = playback;
        controls.completeNext = () => {
          if (active !== playback) return;
          active = null;
          controls.completeNext = null;
          resolve("completed");
        };
      });
    },
    cancel() {
      cancelActive();
    },
  } as unknown as AudioEngine;
}

function createOpenDb(bridge: GoldenEarE2EBridge): () => Promise<GoldenEarDb> {
  return async () => {
    const db = await openGoldenEarDb(bridge.dbName);
    return {
      ...db,
      async createSession(session) {
        if ((bridge.failCreateSessionsRemaining ?? 0) > 0) {
          bridge.failCreateSessionsRemaining = (bridge.failCreateSessionsRemaining ?? 0) - 1;
          throw new Error("e2e-create-session-failure");
        }
        await db.createSession(session);
      },
      async saveAttempt(attempt) {
        if ((bridge.failSaveAttemptsRemaining ?? 0) > 0) {
          bridge.failSaveAttemptsRemaining = (bridge.failSaveAttemptsRemaining ?? 0) - 1;
          throw new Error("e2e-save-attempt-failure");
        }
        await db.saveAttempt(attempt);
      },
    };
  };
}

function createSeedTrainingData(bridge: GoldenEarE2EBridge & { dbName: string }) {
  return async (input: {
    sessions: readonly SessionV1[];
    attempts: readonly AttemptV1[];
  }) => {
    const db = await openGoldenEarDb(bridge.dbName);
    try {
      await db.resetTrainingData();
      for (const session of input.sessions) {
        await db.createSession({ ...session, endedAt: null });
      }
      for (const attempt of input.attempts) {
        await db.saveAttempt(attempt);
      }
      for (const session of input.sessions) {
        if (typeof session.endedAt === "number") {
          await db.finishSession(session.id, session.endedAt);
        }
      }
    } finally {
      db.close();
    }
  };
}

export function createE2EAppDeps(bridge: GoldenEarE2EBridge | undefined): E2EAppDeps {
  if (!bridge) return {};
  const seedableBridge = typeof bridge.dbName === "string" &&
    bridge.dbName.trim().length > 0 &&
    bridge.dbName !== DEFAULT_GOLDEN_EAR_DB_NAME
    ? bridge as GoldenEarE2EBridge & { dbName: string }
    : null;
  if (seedableBridge && !bridge.seedTrainingData) {
    bridge.seedTrainingData = createSeedTrainingData(seedableBridge);
  }
  const values = bridge.randomValues ?? [];
  const deps: E2EAppDeps = {
    random: () => values.shift() ?? 0,
  };
  if (bridge.now) deps.now = bridge.now;
  if (bridge.randomUUID) deps.randomUUID = bridge.randomUUID;
  if (bridge.audio) deps.createAudio = () => createControlledAudio(bridge.audio!);
  if (
    bridge.dbName !== undefined ||
    (bridge.failSaveAttemptsRemaining ?? 0) > 0 ||
    (bridge.failCreateSessionsRemaining ?? 0) > 0
  ) {
    deps.openDb = createOpenDb(bridge);
  }
  return deps;
}
