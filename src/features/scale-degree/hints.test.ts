import { describe, expect, it } from "vitest";

import type { MidiRange, PitchClass } from "../../domain/music";

import { buildHintPlan, findCueAnchor } from "./hints";
import type { ScaleDegreeConfig } from "./model";

const PIANO_RANGE: MidiRange = { minMidi: 21, maxMidi: 108 };

function baseConfig(overrides: Partial<ScaleDegreeConfig> = {}): ScaleDegreeConfig {
  return {
    tonicPitchClass: 0,
    candidateSet: [1, 2, 3],
    hintKind: "tonic",
    questionRange: { minMidi: 60, maxMidi: 72 },
    instrumentId: "piano",
    assetVersion: "piano-demo-v1",
    questionCount: 10,
    ...overrides,
  };
}

function transposePitchClass(pc: PitchClass, semitones: number): PitchClass {
  return (((pc + semitones) % 12) + 12) % 12 as PitchClass;
}

describe("scale-degree hints", () => {
  it("findCueAnchor chooses the closest-to-60 legal tonic; ties choose lower", () => {
    // C tonics in range [48..72] include 48, 60, 72; closest is 60.
    expect(findCueAnchor(0, "tonic", { minMidi: 48, maxMidi: 72 })).toBe(60);

    // Pitch class 6 has tonics at 54 and 66, both 6 away from 60. Choose lower => 54.
    expect(findCueAnchor(6, "tonic", { minMidi: 54, maxMidi: 66 })).toBe(54);
  });

  it("returns null when there is no legal anchor for the full hint", () => {
    // Scale hint needs 1..8..1, so at least +12 available from tonic.
    expect(findCueAnchor(0, "scale", { minMidi: 60, maxMidi: 71 })).toBeNull();
  });

  it("buildHintPlan tonic has deterministic timing and velocity", () => {
    const config = baseConfig({ tonicPitchClass: 0, hintKind: "tonic" });
    const plan = buildHintPlan(config, PIANO_RANGE);
    expect(plan.events).toEqual([{ midi: 60, startMs: 0, durationMs: 800, velocity: 0.8 }]);
  });

  it("buildHintPlan scale has deterministic event count and timing", () => {
    const config = baseConfig({ tonicPitchClass: 0, hintKind: "scale" });
    const plan = buildHintPlan(config, PIANO_RANGE);
    expect(plan.events).toHaveLength(15);
    // 250ms duration, 300ms step.
    expect(plan.events[0]).toEqual({ midi: 60, startMs: 0, durationMs: 250, velocity: 0.8 });
    expect(plan.events[1]).toEqual({ midi: 62, startMs: 300, durationMs: 250, velocity: 0.8 });
    expect(plan.events[14]).toEqual({ midi: 60, startMs: 14 * 300, durationMs: 250, velocity: 0.8 });
  });

  it("buildHintPlan I-V-I uses root-position triads with deterministic timing", () => {
    const config = baseConfig({ tonicPitchClass: 0, hintKind: "I-V-I" });
    const plan = buildHintPlan(config, PIANO_RANGE);
    expect(plan.events).toHaveLength(9);
    // First triad at t=0.
    expect(plan.events.slice(0, 3).map((e) => e.midi)).toEqual([60, 64, 67]);
    expect(plan.events.slice(0, 3).map((e) => e.startMs)).toEqual([0, 0, 0]);
    expect(plan.events.slice(0, 3).map((e) => e.durationMs)).toEqual([700, 700, 700]);

    // Second triad at t=850.
    expect(plan.events.slice(3, 6).map((e) => e.midi)).toEqual([67, 71, 74]);
    expect(plan.events.slice(3, 6).map((e) => e.startMs)).toEqual([850, 850, 850]);

    // Third triad at t=1700.
    expect(plan.events.slice(6, 9).map((e) => e.midi)).toEqual([60, 64, 67]);
    expect(plan.events.slice(6, 9).map((e) => e.startMs)).toEqual([1700, 1700, 1700]);
  });

  it("covers all 12 tonics and all 3 hint types for anchor existence in piano range", () => {
    const hintKinds = ["tonic", "scale", "I-V-I"] as const;
    for (let pc = 0; pc < 12; pc += 1) {
      const tonic = pc as PitchClass;
      for (const hintKind of hintKinds) {
        const anchor = findCueAnchor(tonic, hintKind, PIANO_RANGE);
        expect(anchor).not.toBeNull();
        // Anchor must match pitch class.
        expect((anchor! - tonic) % 12).toBe(0);
      }
    }
  });

  it("is transposition-equivalent for all hint kinds (midi shift)", () => {
    const semitones = 5;
    const hintKinds = ["tonic", "scale", "I-V-I"] as const;

    for (const hintKind of hintKinds) {
      const base = baseConfig({ tonicPitchClass: 0, hintKind });
      const transposed = baseConfig({ tonicPitchClass: transposePitchClass(0, semitones), hintKind });
      const p1 = buildHintPlan(base, PIANO_RANGE);
      const p2 = buildHintPlan(transposed, PIANO_RANGE);
      expect(p2.events.map((e) => e.midi)).toEqual(p1.events.map((e) => e.midi + semitones));
      expect(p2.events.map((e) => e.startMs)).toEqual(p1.events.map((e) => e.startMs));
      expect(p2.events.map((e) => e.durationMs)).toEqual(p1.events.map((e) => e.durationMs));
    }
  });
});

