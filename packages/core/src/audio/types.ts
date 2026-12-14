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
  note?: string;
}>;

export type SampleRootV1 = Readonly<{
  rootMidi: number;
  path: string;
  sha256: string;
  tuningCents: number;
}>;

export type SampleManifestV1 = Readonly<{
  schemaVersion: 1;
  instrumentId: "piano";
  assetVersion: string;
  sourceName: string;
  sourceUrl: string;
  licenseId: string;
  licenseTextPath: string;
  playableRange: Readonly<{
    minMidi: number;
    maxMidi: number;
  }>;
  maxShiftSemitones: 3;
  samples: readonly SampleRootV1[];
}>;

export type ResolvedSampleV1 = Readonly<{
  url: string;
  rootMidi: number;
  shift: number;
  tuningCents: number;
}>;

