import type { ExerciseKind } from "../session/types";

export interface PreferencesPort {
  loadLastConfig(kind: ExerciseKind): unknown | null;
  saveLastConfig(kind: ExerciseKind, config: unknown): void;
}
