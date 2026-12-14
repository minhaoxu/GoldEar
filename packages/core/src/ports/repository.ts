import type { AttemptV1, ExerciseKind, SessionV1 } from "../session/types";

export interface TrainingRepository {
  createSession(session: SessionV1): Promise<void>;
  saveAttempt(attempt: AttemptV1): Promise<void>;
  finishSession(sessionId: string, endedAt: number): Promise<void>;
  getSession(sessionId: string): Promise<SessionV1 | undefined>;
  listSessions(exerciseKind?: ExerciseKind): Promise<SessionV1[]>;
  listAttempts(configFingerprint?: string): Promise<AttemptV1[]>;
  resetTrainingData(): Promise<void>;
  close(): void;
}
