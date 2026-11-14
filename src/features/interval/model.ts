import type { AssetVersion, AudioPlanV1 } from "../../audio/types";
import type { MidiRange } from "../../domain/music";
import { ShuffleBag } from "../../domain/shuffle-bag";
import type { QuestionCount } from "../../session/types";

import { buildIntervalPlan } from "./audio-plans";

export const INTERVAL_IDS = [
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

export type IntervalId = (typeof INTERVAL_IDS)[number];
export type IntervalForm = "melodicAscending" | "melodicDescending" | "harmonic";

export const INTERVAL_LABELS: Readonly<Record<IntervalId, string>> = {
  P1: "Perfect Unison",
  m2: "Minor Second",
  M2: "Major Second",
  m3: "Minor Third",
  M3: "Major Third",
  P4: "Perfect Fourth",
  TT: "Tritone",
  P5: "Perfect Fifth",
  m6: "Minor Sixth",
  M6: "Major Sixth",
  m7: "Minor Seventh",
  M7: "Major Seventh",
  P8: "Perfect Octave",
};

export type IntervalConfig = Readonly<{
  candidateSet: readonly IntervalId[];
  forms: readonly IntervalForm[];
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: AssetVersion;
  questionCount: QuestionCount;
}>;

export type IntervalQuestion = Readonly<{
  id: string;
  correctAnswer: IntervalId;
  form: IntervalForm;
  firstMidi: number;
  secondMidi: number;
  questionRange: MidiRange;
  cuePlan: null;
  promptPlan: AudioPlanV1;
}>;

type PairCandidate = Readonly<{
  intervalId: IntervalId;
  form: IntervalForm;
}>;

type LegalMidiPair = Readonly<{
  firstMidi: number;
  secondMidi: number;
}>;

const INTERVAL_SEMITONES: Readonly<Record<IntervalId, number>> = {
  P1: 0,
  m2: 1,
  M2: 2,
  m3: 3,
  M3: 4,
  P4: 5,
  TT: 6,
  P5: 7,
  m6: 8,
  M6: 9,
  m7: 10,
  M7: 11,
  P8: 12,
};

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

function legalMidiPairs(intervalId: IntervalId, form: IntervalForm, range: MidiRange): LegalMidiPair[] {
  const semitones = intervalSemitones(intervalId);
  const pairs: LegalMidiPair[] = [];

  for (let midi = range.minMidi; midi <= range.maxMidi; midi += 1) {
    if (form === "melodicDescending") {
      const firstMidi = midi + semitones;
      if (firstMidi > range.maxMidi) continue;
      pairs.push({ firstMidi, secondMidi: midi });
      continue;
    }

    const secondMidi = midi + semitones;
    if (secondMidi > range.maxMidi) continue;
    pairs.push({ firstMidi: midi, secondMidi });
  }

  return pairs;
}

export function intervalSemitones(intervalId: IntervalId): number {
  return INTERVAL_SEMITONES[intervalId];
}

export function validateIntervalConfig(
  config: IntervalConfig,
  playableRange: MidiRange,
):
  | { ok: true }
  | { ok: false; reason: "select-at-least-two-candidates" | "select-at-least-one-form" | "invalid-question-range" | "question-range-outside-playable-range" }
  | { ok: false; reason: "candidate-form-has-no-legal-pair"; candidate: IntervalId; form: IntervalForm } {
  if (config.candidateSet.length < 2) {
    return { ok: false, reason: "select-at-least-two-candidates" };
  }

  if (config.forms.length === 0) {
    return { ok: false, reason: "select-at-least-one-form" };
  }

  if (config.questionRange.minMidi > config.questionRange.maxMidi) {
    return { ok: false, reason: "invalid-question-range" };
  }

  const scoredRange = intersectRanges(config.questionRange, playableRange);
  if (scoredRange === null) {
    return { ok: false, reason: "question-range-outside-playable-range" };
  }

  for (const candidate of config.candidateSet) {
    for (const form of config.forms) {
      if (legalMidiPairs(candidate, form, scoredRange).length === 0) {
        return { ok: false, reason: "candidate-form-has-no-legal-pair", candidate, form };
      }
    }
  }

  return { ok: true };
}

export class IntervalGenerator {
  private readonly config: IntervalConfig;
  private readonly rng: () => number;
  private readonly id: () => string;
  private readonly pairBag: ShuffleBag<PairCandidate>;
  private readonly scoredRange: MidiRange;

  constructor(config: IntervalConfig, playableRange: MidiRange, rng: () => number, id: () => string) {
    const validated = validateIntervalConfig(config, playableRange);
    if (!validated.ok) {
      throw new Error(`Invalid interval config: ${validated.reason}`);
    }

    const scoredRange = intersectRanges(config.questionRange, playableRange);
    if (scoredRange === null) {
      throw new Error("Invalid interval config: questionRange outside playableRange");
    }

    const pairCandidates = config.candidateSet.flatMap((intervalId) =>
      config.forms.map((form) => ({ intervalId, form })),
    );

    this.config = config;
    this.rng = rng;
    this.id = id;
    this.pairBag = new ShuffleBag(pairCandidates, rng);
    this.scoredRange = scoredRange;
  }

  next(): IntervalQuestion {
    const pair = this.pairBag.next();
    const legalPairs = legalMidiPairs(pair.intervalId, pair.form, this.scoredRange);
    if (legalPairs.length === 0) {
      throw new Error("Invalid interval config: selected pair has no legal midi pair");
    }

    const selected = legalPairs[randomIndex(this.rng, legalPairs.length)] as LegalMidiPair;
    return {
      id: this.id(),
      correctAnswer: pair.intervalId,
      form: pair.form,
      firstMidi: selected.firstMidi,
      secondMidi: selected.secondMidi,
      questionRange: this.config.questionRange,
      cuePlan: null,
      promptPlan: buildIntervalPlan(
        pair.form,
        selected.firstMidi,
        selected.secondMidi,
        this.config.instrumentId,
        this.config.assetVersion,
      ),
    };
  }
}
