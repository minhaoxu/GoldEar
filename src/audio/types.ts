export type InstrumentId = "piano";

export type NoteEventV1 = Readonly<{
  midi: number;
  startMs: number;
  durationMs: number;
  velocity: number;
}>;

export type AudioPlanV1 = Readonly<{
  version: 1;
  instrumentId: InstrumentId;
  assetVersion: string;
  events: readonly NoteEventV1[];
}>;

export type FeedbackPlanKind =
  | "selected-answer"
  | "correct-answer"
  | "alternating"
  | "reference-and-correct"
  | "original-question";

export type FeedbackPlanV1 = Readonly<{
  kind: FeedbackPlanKind;
  plan: AudioPlanV1;
}>;

