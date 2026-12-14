import { describe, expect, it } from "vitest";

import {
  majorDegreeOffset,
  pitchClassOf,
  type MajorDegree,
  type MidiRange,
  type PitchClass,
} from "../../domain/music";

import { buildScaleDegreeFeedback } from "./feedback";
import type { ScaleDegreeQuestion } from "./model";

const PIANO_RANGE: MidiRange = { minMidi: 48, maxMidi: 84 };

function questionWithTarget(
  targetMidi: number,
  correctAnswer: MajorDegree,
  tonicPitchClass: PitchClass = 0,
): ScaleDegreeQuestion {
  return {
    id: "q-0",
    tonicPitchClass,
    correctAnswer,
    targetMidi,
    questionRange: { minMidi: 0, maxMidi: 127 },
    cuePlan: {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      events: [{ midi: 60, startMs: 0, durationMs: 800, velocity: 0.8 }],
    },
    promptPlan: {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      events: [{ midi: targetMidi, startMs: 1200, durationMs: 900, velocity: 0.8 }],
    },
  };
}

function legalAscendingPairs(
  tonicPitchClass: PitchClass,
  degree: MajorDegree,
  playableRange: MidiRange,
): Array<readonly [number, number]> {
  const offset = majorDegreeOffset(degree);
  const pairs: Array<readonly [number, number]> = [];

  for (let tonicMidi = playableRange.minMidi; tonicMidi <= playableRange.maxMidi; tonicMidi += 1) {
    if (pitchClassOf(tonicMidi) !== tonicPitchClass) continue;

    const correctMidi = tonicMidi + offset;
    if (correctMidi > playableRange.maxMidi) continue;

    pairs.push([tonicMidi, correctMidi]);
  }

  return pairs;
}

function correctTargetsInRange(
  tonicPitchClass: PitchClass,
  degree: MajorDegree,
  playableRange: MidiRange,
): number[] {
  const correctPitchClass = ((tonicPitchClass + majorDegreeOffset(degree)) % 12) as PitchClass;
  const targets: number[] = [];

  for (let midi = playableRange.minMidi; midi <= playableRange.maxMidi; midi += 1) {
    if (pitchClassOf(midi) === correctPitchClass) targets.push(midi);
  }

  return targets;
}

describe("scale-degree feedback", () => {
  it("builds selected, correct, alternating, and tonic-to-correct plans", () => {
    const result = buildScaleDegreeFeedback(questionWithTarget(64, 3), 4, PIANO_RANGE);
    expect(result.map((item) => item.kind)).toEqual([
      "selected-answer",
      "correct-answer",
      "alternating",
      "reference-and-correct",
    ]);
    expect(result[0].plan.events.map((event) => event.midi)).toEqual([65]);
    expect(result[1].plan.events.map((event) => event.midi)).toEqual([64]);

    expect(result[2].plan.events.map((event) => event.midi)).toEqual([65, 64, 65, 64]);
    expect(result[2].plan.events.map((event) => event.startMs)).toEqual([0, 1300, 2600, 3900]);

    expect(result[3].plan.events.map((event) => event.midi)).toEqual([60, 64]);
    expect(result[3].plan.events.map((event) => event.startMs)).toEqual([0, 1300]);
  });

  it("keeps feedback within playable range at the low edge", () => {
    const target = 48;
    const result = buildScaleDegreeFeedback(questionWithTarget(target, 1), 2, PIANO_RANGE);

    expect(result[0].plan.events.map((e) => e.midi)).toEqual([50]);
    expect(result[1].plan.events.map((e) => e.midi)).toEqual([48]);

    expect(result[2].plan.events.map((e) => e.midi)).toEqual([50, 48, 50, 48]);
    expect(result[2].plan.events.map((e) => e.startMs)).toEqual([0, 1300, 2600, 3900]);

    expect(result[3].plan.events.map((e) => e.midi)).toEqual([48, 48]);
    expect(result[3].plan.events.map((e) => e.startMs)).toEqual([0, 1300]);
  });

  it("keeps feedback within playable range at the high edge", () => {
    const target = 84;
    const result = buildScaleDegreeFeedback(questionWithTarget(target, 1), 6, PIANO_RANGE);

    expect(result[0].plan.events.map((e) => e.midi)).toEqual([81]);
    expect(result[1].plan.events.map((e) => e.midi)).toEqual([84]);

    expect(result[2].plan.events.map((e) => e.midi)).toEqual([81, 84, 81, 84]);
    expect(result[2].plan.events.map((e) => e.startMs)).toEqual([0, 1300, 2600, 3900]);

    expect(result[3].plan.events.map((e) => e.midi)).toEqual([84, 84]);
    expect(result[3].plan.events.map((e) => e.startMs)).toEqual([0, 1300]);
  });

  it.each([
    [5, 67, [60, 67]],
    [6, 69, [60, 69]],
    [7, 71, [60, 71]],
  ] as const)("keeps C-major degree %s ascending from tonic", (degree, target, expected) => {
    const result = buildScaleDegreeFeedback(questionWithTarget(target, degree), 2, PIANO_RANGE);
    expect(result[3].plan.events.map((event) => event.midi)).toEqual(expected);
  });

  it("covers all tonic pitch classes and scale degrees for every playable correct target", () => {
    for (let pitchClass = 0; pitchClass < 12; pitchClass += 1) {
      for (let degree = 1; degree <= 7; degree += 1) {
        const tonicPitchClass = pitchClass as PitchClass;
        const majorDegree = degree as MajorDegree;
        const legalPairs = legalAscendingPairs(tonicPitchClass, majorDegree, PIANO_RANGE);
        const targets = correctTargetsInRange(tonicPitchClass, majorDegree, PIANO_RANGE);

        expect(legalPairs.length).toBeGreaterThan(0);
        expect(targets.length).toBeGreaterThan(0);

        for (const targetMidi of targets) {
          const result = buildScaleDegreeFeedback(
            questionWithTarget(targetMidi, majorDegree, tonicPitchClass),
            1,
            PIANO_RANGE,
          );
          const [tonicMidi, correctMidi] = result[3].plan.events.map((event) => event.midi);

          expect(tonicMidi).toBeGreaterThanOrEqual(PIANO_RANGE.minMidi);
          expect(tonicMidi).toBeLessThanOrEqual(PIANO_RANGE.maxMidi);
          expect(correctMidi).toBeGreaterThanOrEqual(PIANO_RANGE.minMidi);
          expect(correctMidi).toBeLessThanOrEqual(PIANO_RANGE.maxMidi);
          expect(correctMidi - tonicMidi).toBe(majorDegreeOffset(majorDegree));

          const bestPairs = [...legalPairs].sort((a, b) => {
            const distanceA = Math.abs(a[1] - targetMidi);
            const distanceB = Math.abs(b[1] - targetMidi);
            if (distanceA !== distanceB) return distanceA - distanceB;
            return a[1] - b[1];
          });

          expect([tonicMidi, correctMidi]).toEqual(bestPairs[0]);
        }
      }
    }
  });

  it("prefers the lower pair when two legal correct notes are equally close to target", () => {
    const result = buildScaleDegreeFeedback(questionWithTarget(73, 5, 0), 1, PIANO_RANGE);

    expect(result[3].plan.events.map((event) => event.midi)).toEqual([60, 67]);
  });

  it("moves the whole pair up an octave at the low boundary instead of inverting the interval", () => {
    const result = buildScaleDegreeFeedback(questionWithTarget(49, 2, 11), 1, PIANO_RANGE);

    expect(result[3].plan.events.map((event) => event.midi)).toEqual([59, 61]);
  });
});

