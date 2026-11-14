import type { AssetVersion, AudioPlanV1, FeedbackPlanV1 } from "../../audio/types";
import type { MajorDegree, MidiRange, PitchClass } from "../../domain/music";
import { majorDegreeOffset, pitchClassOf } from "../../domain/music";

import type { ScaleDegreeQuestion } from "./model";

function nearestMidiForPitchClass(
  targetPitchClass: PitchClass,
  targetMidi: number,
  playableRange: MidiRange,
): number {
  const candidates: number[] = [];
  for (let midi = playableRange.minMidi; midi <= playableRange.maxMidi; midi += 1) {
    if (pitchClassOf(midi) === targetPitchClass) candidates.push(midi);
  }
  if (candidates.length === 0) {
    throw new Error("No legal pitch in playableRange for pitch class");
  }

  candidates.sort((a, b) => {
    const da = Math.abs(a - targetMidi);
    const db = Math.abs(b - targetMidi);
    if (da !== db) return da - db;
    return a - b;
  });

  return candidates[0] as number;
}

function pitchClassForDegree(tonicPitchClass: PitchClass, degree: MajorDegree): PitchClass {
  return ((tonicPitchClass + majorDegreeOffset(degree)) % 12) as PitchClass;
}

function nearestAscendingDegreePair(
  tonicPitchClass: PitchClass,
  degree: MajorDegree,
  targetMidi: number,
  playableRange: MidiRange,
): readonly [number, number] {
  const offset = majorDegreeOffset(degree);
  const candidates: Array<readonly [number, number]> = [];

  for (let tonicMidi = playableRange.minMidi; tonicMidi <= playableRange.maxMidi; tonicMidi += 1) {
    if (pitchClassOf(tonicMidi) !== tonicPitchClass) continue;

    const correctMidi = tonicMidi + offset;
    if (correctMidi > playableRange.maxMidi) continue;

    candidates.push([tonicMidi, correctMidi]);
  }

  if (candidates.length === 0) {
    throw new Error("No legal ascending tonic/correct pair in playableRange");
  }

  candidates.sort((a, b) => {
    const da = Math.abs(a[1] - targetMidi);
    const db = Math.abs(b[1] - targetMidi);
    if (da !== db) return da - db;
    return a[1] - b[1];
  });

  return candidates[0] as readonly [number, number];
}

function notePlan(instrumentId: "piano", assetVersion: AssetVersion, midi: number): AudioPlanV1 {
  return {
    version: 1,
    instrumentId,
    assetVersion,
    events: [{ midi, startMs: 0, durationMs: 900, velocity: 0.8 }],
  };
}

function sequencePlan(
  instrumentId: "piano",
  assetVersion: AssetVersion,
  midis: readonly number[],
): AudioPlanV1 {
  const stepMs = 1300; // 900ms note + 400ms gap
  return {
    version: 1,
    instrumentId,
    assetVersion,
    events: midis.map((midi, idx) => ({
      midi,
      startMs: idx * stepMs,
      durationMs: 900,
      velocity: 0.8,
    })),
  };
}

export function buildScaleDegreeFeedback(
  question: ScaleDegreeQuestion,
  selected: MajorDegree,
  playableRange: MidiRange,
): readonly FeedbackPlanV1[] {
  const instrumentId = question.promptPlan.instrumentId;
  const assetVersion = question.promptPlan.assetVersion;

  const selectedPc = pitchClassForDegree(question.tonicPitchClass, selected);
  const correctPc = pitchClassForDegree(question.tonicPitchClass, question.correctAnswer);
  const tonicPc = question.tonicPitchClass;

  const selectedMidi = nearestMidiForPitchClass(selectedPc, question.targetMidi, playableRange);
  const correctMidi = nearestMidiForPitchClass(correctPc, question.targetMidi, playableRange);
  const [referenceTonicMidi, referenceCorrectMidi] = nearestAscendingDegreePair(
    tonicPc,
    question.correctAnswer,
    question.targetMidi,
    playableRange,
  );

  return [
    { kind: "selected-answer", plan: notePlan(instrumentId, assetVersion, selectedMidi) },
    { kind: "correct-answer", plan: notePlan(instrumentId, assetVersion, correctMidi) },
    {
      kind: "alternating",
      plan: sequencePlan(instrumentId, assetVersion, [
        selectedMidi,
        correctMidi,
        selectedMidi,
        correctMidi,
      ]),
    },
    {
      kind: "reference-and-correct",
      plan: sequencePlan(instrumentId, assetVersion, [referenceTonicMidi, referenceCorrectMidi]),
    },
  ];
}

