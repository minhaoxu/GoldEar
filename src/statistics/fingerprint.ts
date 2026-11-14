import type { MajorDegree, MidiRange, PitchClass } from "../domain/music";
import type { HintKind } from "../features/scale-degree/model";
import type { ConfigFingerprintPayloadV1, HintKindV1, QuestionCount } from "../session/types";

const SCALE_DEGREE_ORDER: Readonly<Record<MajorDegree, number>> = {
  1: 0,
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  7: 6,
};

export type FingerprintSource = Readonly<{
  exerciseKind: "scale-degree";
  candidateSet: readonly MajorDegree[];
  tonicPitchClass: PitchClass;
  hintKind: HintKind;
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: string;
  generatorVersion: string;
  scoringVersion: string;
  questionCount?: QuestionCount;
  id?: string;
  startedAt?: number;
}>;

export type FingerprintResult = Readonly<{
  payload: ConfigFingerprintPayloadV1;
  hash: string;
}>;

function normalizeScaleDegreeCandidateSet(candidateSet: readonly MajorDegree[]): readonly string[] {
  return [...candidateSet]
    .sort((left, right) => SCALE_DEGREE_ORDER[left] - SCALE_DEGREE_ORDER[right])
    .map((degree) => String(degree));
}

function assertScaleDegreeSource(source: { exerciseKind: unknown }): asserts source is FingerprintSource {
  if (source.exerciseKind !== "scale-degree") {
    throw new Error(`unsupported-exercise-kind: ${String(source.exerciseKind)}`);
  }
}

export function normalizeFingerprintPayload(
  source: FingerprintSource | { exerciseKind: unknown },
): ConfigFingerprintPayloadV1 {
  assertScaleDegreeSource(source);

  return {
    version: 1 as const,
    exerciseKind: source.exerciseKind,
    candidateSet: normalizeScaleDegreeCandidateSet(source.candidateSet),
    tonicPitchClass: source.tonicPitchClass,
    hintKind: source.hintKind as HintKindV1,
    intervalForms: [],
    questionRange: {
      minMidi: source.questionRange.minMidi,
      maxMidi: source.questionRange.maxMidi,
    },
    instrumentId: source.instrumentId,
    assetVersion: source.assetVersion,
    generatorVersion: source.generatorVersion,
    scoringVersion: source.scoringVersion,
  };
}

function stableJsonStringify(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJsonStringify(item)).join(",")}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) =>
      left.localeCompare(right),
    );
    return `{${entries
      .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableJsonStringify(entryValue)}`)
      .join(",")}}`;
  }

  throw new TypeError(`Unsupported fingerprint value type: ${typeof value}`);
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function fingerprintConfig(source: FingerprintSource | { exerciseKind: unknown }): Promise<FingerprintResult> {
  const payload = normalizeFingerprintPayload(source);
  const hash = await sha256Hex(stableJsonStringify(payload));
  return { payload, hash };
}
