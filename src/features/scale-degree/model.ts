import type { AudioPlanV1 } from "../../audio/types";
import type { MajorDegree, MidiRange, PitchClass } from "../../domain/music";
import { midiForDegreeInRange } from "../../domain/music";
import { ShuffleBag } from "../../domain/shuffle-bag";

import { buildHintPlan, buildPromptPlan, findCueAnchor } from "./hints";

export type HintKind = "tonic" | "scale" | "I-V-I";

export type ScaleDegreeConfig = Readonly<{
  tonicPitchClass: PitchClass;
  candidateSet: readonly MajorDegree[];
  hintKind: HintKind;
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: "piano-demo-v1";
  questionCount: 10 | 20 | 50 | "unlimited";
}>;

export type ScaleDegreeQuestion = Readonly<{
  id: string;
  tonicPitchClass: PitchClass;
  correctAnswer: MajorDegree;
  targetMidi: number;
  questionRange: MidiRange;
  cuePlan: AudioPlanV1;
  promptPlan: AudioPlanV1;
}>;

function clampIndex(value: number, maxInclusive: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > maxInclusive) return maxInclusive;
  return value;
}

function randomIndex(rng: () => number, upperExclusive: number): number {
  if (upperExclusive <= 1) return 0;
  const raw = Math.floor(rng() * upperExclusive);
  return clampIndex(raw, upperExclusive - 1);
}

function intersectRanges(a: MidiRange, b: MidiRange): MidiRange | null {
  const minMidi = Math.max(a.minMidi, b.minMidi);
  const maxMidi = Math.min(a.maxMidi, b.maxMidi);
  if (minMidi > maxMidi) return null;
  return { minMidi, maxMidi };
}

function planEndMs(plan: AudioPlanV1): number {
  let end = 0;
  for (const event of plan.events) {
    end = Math.max(end, event.startMs + event.durationMs);
  }
  return end;
}

function offsetPlan(plan: AudioPlanV1, deltaMs: number): AudioPlanV1 {
  if (deltaMs === 0) return plan;
  return {
    ...plan,
    events: plan.events.map((event) => ({ ...event, startMs: event.startMs + deltaMs })),
  };
}

const PIANO_PLAYABLE_RANGE: MidiRange = { minMidi: 21, maxMidi: 108 };

export function validateScaleDegreeConfig(
  config: ScaleDegreeConfig,
  playableRange: MidiRange,
): { ok: true } | { ok: false; reason: string; candidate?: MajorDegree } {
  if (config.candidateSet.length < 2) {
    return { ok: false, reason: "select-at-least-two-candidates" };
  }

  if (config.questionRange.minMidi > config.questionRange.maxMidi) {
    return { ok: false, reason: "invalid-question-range" };
  }

  const scoredRange = intersectRanges(config.questionRange, playableRange);
  if (scoredRange === null) {
    return { ok: false, reason: "question-range-outside-playable-range" };
  }

  for (const candidate of config.candidateSet) {
    const legal = midiForDegreeInRange(config.tonicPitchClass, candidate, scoredRange);
    if (legal.length === 0) {
      return { ok: false, reason: "candidate-has-no-legal-pitch", candidate };
    }
  }

  if (findCueAnchor(config.tonicPitchClass, config.hintKind, playableRange) === null) {
    return { ok: false, reason: "hint-has-no-legal-anchor" };
  }

  return { ok: true };
}

export class ScaleDegreeGenerator {
  private readonly config: ScaleDegreeConfig;
  private readonly rng: () => number;
  private readonly id: () => string;
  private readonly degreeBag: ShuffleBag<MajorDegree>;
  private readonly cuePlan: AudioPlanV1;
  private readonly scoredRange: MidiRange;
  private readonly promptStartMs: number;

  constructor(config: ScaleDegreeConfig, rng: () => number, id: () => string) {
    const validated = validateScaleDegreeConfig(config, PIANO_PLAYABLE_RANGE);
    if (!validated.ok) {
      throw new Error(`Invalid scale-degree config: ${validated.reason}`);
    }

    const scoredRange = intersectRanges(config.questionRange, PIANO_PLAYABLE_RANGE);
    if (scoredRange === null) {
      throw new Error("Invalid scale-degree config: questionRange outside playableRange");
    }

    this.config = config;
    this.rng = rng;
    this.id = id;
    this.degreeBag = new ShuffleBag<MajorDegree>(config.candidateSet, rng);
    this.cuePlan = buildHintPlan(config, PIANO_PLAYABLE_RANGE);
    this.scoredRange = scoredRange;
    this.promptStartMs = planEndMs(this.cuePlan) + 400;
  }

  next(): ScaleDegreeQuestion {
    const correctAnswer = this.degreeBag.next();
    const legalMidis = midiForDegreeInRange(this.config.tonicPitchClass, correctAnswer, this.scoredRange);
    if (legalMidis.length === 0) {
      throw new Error("Invalid configuration: candidate has no legal target in questionRange");
    }
    const targetMidi = legalMidis[randomIndex(this.rng, legalMidis.length)] as number;
    const promptPlan = offsetPlan(buildPromptPlan(targetMidi), this.promptStartMs);

    return {
      id: this.id(),
      tonicPitchClass: this.config.tonicPitchClass,
      correctAnswer,
      targetMidi,
      questionRange: this.config.questionRange,
      cuePlan: this.cuePlan,
      promptPlan,
    };
  }
}

