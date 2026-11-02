import { describe, expect, it } from "vitest";

import type { MajorDegree, MidiRange, PitchClass } from "../../domain/music";

import { buildScaleDegreeFeedback } from "./feedback";
import type { ScaleDegreeQuestion } from "./model";

const PIANO_RANGE: MidiRange = { minMidi: 48, maxMidi: 84 };

function questionWithTarget(targetMidi: number, correctAnswer: MajorDegree): ScaleDegreeQuestion {
  const tonicPitchClass: PitchClass = 0;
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
});

