export type {
  AudioPlanV1,
  FeedbackPlanKind,
  FeedbackPlanV1,
  InstrumentId,
  NoteEventV1,
  ResolvedSampleV1,
  SampleManifestV1,
  SampleRootV1,
} from "./audio/types";
export {
  PIANO_DEMO_ASSET_VERSION,
  PIANO_DEMO_MANIFEST,
  playbackRateForResolvedSample,
  playbackRateForTuning,
  selectPianoDemoSample,
} from "./audio/piano-demo-manifest";
export { sha256Hex } from "./crypto/sha256";
export {
  majorDegreeOffset,
  midiForDegreeInRange,
  midiToFrequency,
  pitchClassOf,
} from "./domain/music";
export type { MajorDegree, MidiRange, PitchClass } from "./domain/music";
export { ShuffleBag } from "./domain/shuffle-bag";
export { buildIntervalPlan } from "./features/interval/audio-plans";
export { createIntervalExercise } from "./features/interval/exercise";
export { buildIntervalFeedback } from "./features/interval/feedback";
export {
  INTERVAL_IDS,
  INTERVAL_LABELS,
  IntervalGenerator,
  intervalSemitones,
  validateIntervalConfig,
} from "./features/interval/model";
export type {
  IntervalConfig,
  IntervalForm,
  IntervalId,
  IntervalQuestion,
} from "./features/interval/model";
export { createScaleDegreeExercise } from "./features/scale-degree/exercise";
export { buildScaleDegreeFeedback } from "./features/scale-degree/feedback";
export { buildHintPlan, buildPromptPlan, findCueAnchor } from "./features/scale-degree/hints";
export { ScaleDegreeGenerator, validateScaleDegreeConfig } from "./features/scale-degree/model";
export type {
  HintKind,
  ScaleDegreeConfig,
  ScaleDegreeQuestion,
} from "./features/scale-degree/model";
export type { AnswerOption, TrainingExercise } from "./session/exercise";
export { createTrainingSessionController } from "./session/controller";
export type { TrainingSessionController } from "./session/controller";
export { createTrainingState, trainingReducer } from "./session/reducer";
export type {
  TrainingAction,
  TrainingPhase,
  TrainingState,
} from "./session/reducer";
export type {
  AttemptInclusion,
  AttemptV1,
  ConfigFingerprintPayloadV1,
  ExcludedReason,
  ExerciseKind,
  HintKindV1,
  IntervalFormV1,
  QuestionCount,
  QuestionV1,
  SessionV1,
} from "./session/types";
export { fingerprintConfig, normalizeFingerprintPayload } from "./statistics/fingerprint";
export type { FingerprintResult, FingerprintSource } from "./statistics/fingerprint";
export { buildTrainingTypeStats } from "./statistics/recent-training";
export type { TrainingTypeStats, TrendPoint } from "./statistics/recent-training";
export type { AudioPlaybackResult, AudioPort } from "./ports/audio";
export type { LifecyclePort } from "./ports/lifecycle";
export type { PreferencesPort } from "./ports/preferences";
export type { TrainingRepository } from "./ports/repository";
