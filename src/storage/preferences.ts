import { validateScaleDegreeConfig, type ScaleDegreeConfig } from "../features/scale-degree/model";
import type { QuestionCount } from "../session/types";
import type { ExerciseKind } from "../session/types";

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;
const key = (kind: ExerciseKind) => `golden-ear:last-config:${kind}`;
export const DEFAULT_SCALE_DEGREE_CONFIG: ScaleDegreeConfig = {
  tonicPitchClass: 0, candidateSet: [1, 2, 3, 4, 5, 6, 7], hintKind: "tonic",
  questionRange: { minMidi: 48, maxMidi: 84 }, instrumentId: "piano",
  assetVersion: "piano-demo-v1", questionCount: 10,
};
function isConfig(value: unknown): value is ScaleDegreeConfig {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  const range = c.questionRange as Record<string, unknown> | null;
  if (!Number.isInteger(c.tonicPitchClass) || Number(c.tonicPitchClass) < 0 || Number(c.tonicPitchClass) > 11
    || !Array.isArray(c.candidateSet) || c.candidateSet.some(d => !Number.isInteger(d) || d < 1 || d > 7)
    || new Set(c.candidateSet).size !== c.candidateSet.length
    || typeof c.hintKind !== "string" || !["tonic", "scale", "I-V-I"].includes(c.hintKind)
    || !([10, 20, 50] as const satisfies readonly QuestionCount[]).includes(c.questionCount as QuestionCount)
    || c.instrumentId !== "piano" || c.assetVersion !== "piano-demo-v1"
    || !range || !Number.isInteger(range.minMidi) || !Number.isInteger(range.maxMidi)
    || Number(range.minMidi) < 48 || Number(range.maxMidi) > 84) return false;
  return validateScaleDegreeConfig(value as ScaleDegreeConfig, { minMidi: 48, maxMidi: 84 }).ok;
}
export function loadLastConfig(storage: PreferenceStorage, exerciseKind: ExerciseKind): ScaleDegreeConfig | null {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key(exerciseKind)) ?? "null");
    if (!parsed || typeof parsed !== "object") return null;
    const saved = parsed as { schemaVersion?: unknown; config?: unknown };
    return exerciseKind === "scale-degree" && saved.schemaVersion === 1 && isConfig(saved.config) ? saved.config : null;
  } catch { return null; }
}
export function saveLastConfig(storage: PreferenceStorage, exerciseKind: ExerciseKind, config: ScaleDegreeConfig): void {
  if (exerciseKind !== "scale-degree" || !isConfig(config)) return;
  try { storage.setItem(key(exerciseKind), JSON.stringify({ schemaVersion: 1, config })); }
  catch { /* Preferences are best effort; committed training data remains in IndexedDB. */ }
}
