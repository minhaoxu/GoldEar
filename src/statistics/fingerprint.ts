import type { MajorDegree, MidiRange, PitchClass } from "../domain/music";
import type { HintKind } from "../features/scale-degree/model";
import type {
  ConfigFingerprintPayloadV1,
  ExerciseKind,
  HintKindV1,
  IntervalFormV1,
} from "../session/types";

const SCALE_DEGREE_ORDER: Readonly<Record<MajorDegree, number>> = {
  1: 0,
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  7: 6,
};

const INTERVAL_CANDIDATE_ORDER = [
  "P1",
  "m2",
  "M2",
  "m3",
  "M3",
  "P4",
  "TT",
  "P5",
  "m6",
  "M6",
  "m7",
  "M7",
  "P8",
] as const;

const INTERVAL_CANDIDATE_INDEX = Object.fromEntries(
  INTERVAL_CANDIDATE_ORDER.map((candidate, index) => [candidate, index]),
) as Readonly<Record<(typeof INTERVAL_CANDIDATE_ORDER)[number], number>>;

const INTERVAL_FORM_ORDER = [
  "melodicAscending",
  "melodicDescending",
  "harmonic",
] as const satisfies readonly IntervalFormV1[];

const INTERVAL_FORM_INDEX = Object.fromEntries(
  INTERVAL_FORM_ORDER.map((form, index) => [form, index]),
) as Readonly<Record<IntervalFormV1, number>>;

type ScaleDegreeFingerprintSource = Readonly<{
  exerciseKind: "scale-degree";
  candidateSet: readonly MajorDegree[];
  tonicPitchClass: PitchClass;
  hintKind: HintKind;
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: string;
  generatorVersion: string;
  scoringVersion: string;
  questionCount?: 10 | 20 | 50 | "unlimited";
  id?: string;
  startedAt?: number;
}>;

type IntervalCandidate = (typeof INTERVAL_CANDIDATE_ORDER)[number];

type IntervalFingerprintSource = Readonly<{
  exerciseKind: "interval";
  candidateSet: readonly IntervalCandidate[];
  tonicPitchClass?: null;
  hintKind?: null;
  intervalForms: readonly IntervalFormV1[];
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: string;
  generatorVersion: string;
  scoringVersion: string;
  questionCount?: 10 | 20 | 50 | "unlimited";
  id?: string;
  startedAt?: number;
}>;

export type FingerprintSource = ScaleDegreeFingerprintSource | IntervalFingerprintSource;

export type FingerprintResult = Readonly<{
  payload: ConfigFingerprintPayloadV1;
  hash: string;
}>;

function normalizeScaleDegreeCandidateSet(candidateSet: readonly MajorDegree[]): readonly string[] {
  return [...candidateSet]
    .sort((left, right) => SCALE_DEGREE_ORDER[left] - SCALE_DEGREE_ORDER[right])
    .map((degree) => String(degree));
}

function normalizeIntervalCandidateSet(candidateSet: readonly IntervalCandidate[]): readonly string[] {
  return [...candidateSet].sort(
    (left, right) => INTERVAL_CANDIDATE_INDEX[left] - INTERVAL_CANDIDATE_INDEX[right],
  );
}

function normalizeIntervalForms(forms: readonly IntervalFormV1[]): readonly IntervalFormV1[] {
  return [...forms].sort((left, right) => INTERVAL_FORM_INDEX[left] - INTERVAL_FORM_INDEX[right]);
}

export function normalizeFingerprintPayload(source: FingerprintSource): ConfigFingerprintPayloadV1 {
  const shared = {
    version: 1 as const,
    exerciseKind: source.exerciseKind satisfies ExerciseKind,
    questionRange: {
      minMidi: source.questionRange.minMidi,
      maxMidi: source.questionRange.maxMidi,
    },
    instrumentId: source.instrumentId,
    assetVersion: source.assetVersion,
    generatorVersion: source.generatorVersion,
    scoringVersion: source.scoringVersion,
  };

  if (source.exerciseKind === "scale-degree") {
    return {
      ...shared,
      candidateSet: normalizeScaleDegreeCandidateSet(source.candidateSet),
      tonicPitchClass: source.tonicPitchClass,
      hintKind: source.hintKind as HintKindV1,
      intervalForms: [],
    };
  }

  return {
    ...shared,
    candidateSet: normalizeIntervalCandidateSet(source.candidateSet),
    tonicPitchClass: null,
    hintKind: null,
    intervalForms: normalizeIntervalForms(source.intervalForms),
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

export async function fingerprintConfig(source: FingerprintSource): Promise<FingerprintResult> {
  const payload = normalizeFingerprintPayload(source);
  const hash = await sha256Hex(stableJsonStringify(payload));
  return { payload, hash };
}
