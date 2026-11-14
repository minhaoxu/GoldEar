import type { AudioPlanV1, FeedbackPlanV1, InstrumentId } from "../audio/types";

export type ExerciseKind = "scale-degree" | "interval";
export type AttemptInclusion = "included" | "excluded";
export type ExcludedReason = "audio-interrupted" | null;
export type HintKindV1 = "tonic" | "scale" | "I-V-I";
export type IntervalFormV1 = "melodicAscending" | "melodicDescending" | "harmonic";
export type QuestionCount = 10 | 20 | 50;

export type ConfigFingerprintPayloadV1 = Readonly<{
  version: 1;
  exerciseKind: ExerciseKind;
  candidateSet: readonly string[];
  tonicPitchClass: number | null;
  hintKind: HintKindV1 | null;
  intervalForms: readonly IntervalFormV1[];
  questionRange: Readonly<{
    minMidi: number;
    maxMidi: number;
  }>;
  instrumentId: InstrumentId;
  assetVersion: string;
  generatorVersion: string;
  scoringVersion: string;
}>;

export type QuestionV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  exerciseKind: ExerciseKind;
  generatorVersion: string;
  configFingerprintPayload: ConfigFingerprintPayloadV1;
  cuePlan: AudioPlanV1 | null;
  promptPlan: AudioPlanV1;
  correctAnswer: string;
  musicMetadata: Readonly<Record<string, string | number | readonly string[] | readonly number[]>>;
}>;

export type SessionV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  exerciseKind: ExerciseKind;
  normalizedConfig: ConfigFingerprintPayloadV1;
  configFingerprint: string;
  questionCount?: QuestionCount;
  startedAt: number;
  endedAt: number | null;
}>;

export type AttemptV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  sessionId: string;
  configFingerprint: string;
  question: QuestionV1;
  inclusion: AttemptInclusion;
  excludedReason: ExcludedReason;
  userAnswer: string | null;
  isCorrect: boolean | null;
  responseMs: number | null;
  cueReplayCount: number;
  promptReplayCount: number;
  answeredAt: number | null;
  feedbackPlans: readonly FeedbackPlanV1[];
}>;
