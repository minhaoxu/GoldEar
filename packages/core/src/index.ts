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
export { buildTrainingTypeStats } from "./statistics/recent-training";
export type { TrainingTypeStats, TrendPoint } from "./statistics/recent-training";
