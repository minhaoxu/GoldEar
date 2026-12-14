import { describe, expect, it } from "vitest";

import type { MidiRange, PitchClass } from "../../domain/music";
import { midiForDegreeInRange } from "../../domain/music";

import { ScaleDegreeGenerator, validateScaleDegreeConfig, type ScaleDegreeConfig } from "./model";

const PIANO_RANGE: MidiRange = { minMidi: 48, maxMidi: 84 };

function baseConfig(overrides: Partial<ScaleDegreeConfig> = {}): ScaleDegreeConfig {
  return {
    tonicPitchClass: 0,
    candidateSet: [1, 2, 3],
    hintKind: "tonic",
    questionRange: { minMidi: 60, maxMidi: 72 },
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    questionCount: 10,
    ...overrides,
  };
}

function rngSequence(values: readonly number[]): () => number {
  let idx = 0;
  return () => {
    const value = values[Math.min(idx, values.length - 1)] ?? 0;
    idx += 1;
    return value;
  };
}

function idSequence(prefix = "q"): () => string {
  let n = 0;
  return () => `${prefix}-${n++}`;
}

function transposePitchClass(pc: PitchClass, semitones: number): PitchClass {
  return (((pc + semitones) % 12) + 12) % 12 as PitchClass;
}

function transposeRange(range: MidiRange, semitones: number): MidiRange {
  return { minMidi: range.minMidi + semitones, maxMidi: range.maxMidi + semitones };
}

describe("scale-degree model", () => {
  it("rejects fewer than two candidates", () => {
    const result = validateScaleDegreeConfig(baseConfig({ candidateSet: [1] }), PIANO_RANGE);
    expect(result).toEqual({ ok: false, reason: "select-at-least-two-candidates" });
  });

  it("rejects a selected degree that has no pitch in the question range", () => {
    const result = validateScaleDegreeConfig(
      baseConfig({
        tonicPitchClass: 0,
        candidateSet: [1, 7],
        questionRange: { minMidi: 60, maxMidi: 60 },
      }),
      PIANO_RANGE,
    );
    expect(result).toEqual({ ok: false, reason: "candidate-has-no-legal-pitch", candidate: 7 });
  });

  it("emits every candidate once per bag and never repeats across bag boundaries", () => {
    const generator = new ScaleDegreeGenerator(
      baseConfig({ tonicPitchClass: 0, candidateSet: [1, 2, 3], questionRange: { minMidi: 60, maxMidi: 84 } }),
      PIANO_RANGE,
      () => 0,
      idSequence(),
    );

    const firstBag = [generator.next().correctAnswer, generator.next().correctAnswer, generator.next().correctAnswer];
    expect([...firstBag].sort()).toEqual([1, 2, 3]);

    const nextDegree = generator.next().correctAnswer;
    expect(nextDegree).not.toBe(firstBag[2]);
  });

  it("never emits a targetMidi outside the playable/question intersection", () => {
    const config = baseConfig({
      tonicPitchClass: 11,
      candidateSet: [1, 2, 3, 4, 5, 6, 7],
      questionRange: { minMidi: 59, maxMidi: 71 },
    });
    const generator = new ScaleDegreeGenerator(config, PIANO_RANGE, () => 0, idSequence());
    for (let i = 0; i < 30; i += 1) {
      const q = generator.next();
      expect(q.targetMidi).toBeGreaterThanOrEqual(config.questionRange.minMidi);
      expect(q.targetMidi).toBeLessThanOrEqual(config.questionRange.maxMidi);
      expect(q.targetMidi).toBeGreaterThanOrEqual(PIANO_RANGE.minMidi);
      expect(q.targetMidi).toBeLessThanOrEqual(PIANO_RANGE.maxMidi);

      const legal = midiForDegreeInRange(config.tonicPitchClass, q.correctAnswer, config.questionRange);
      expect(legal).toContain(q.targetMidi);
    }
  });

  it("generates identical question sequences given identical injected RNG and ID sources", () => {
    const config = baseConfig({
      tonicPitchClass: 5,
      candidateSet: [1, 4, 7],
      questionRange: { minMidi: 48, maxMidi: 72 },
    });
    const rngValues = [0, 0.2, 0.9, 0.1, 0.4, 0.7, 0.05, 0.95];

    const a = new ScaleDegreeGenerator(config, PIANO_RANGE, rngSequence(rngValues), idSequence("a"));
    const b = new ScaleDegreeGenerator(config, PIANO_RANGE, rngSequence(rngValues), idSequence("a"));

    const aQuestions = [a.next(), a.next(), a.next(), a.next(), a.next()];
    const bQuestions = [b.next(), b.next(), b.next(), b.next(), b.next()];

    expect(aQuestions).toEqual(bQuestions);
  });

  it("is transposition-equivalent when tonic and ranges are shifted together", () => {
    const base = baseConfig({
      tonicPitchClass: 0,
      candidateSet: [1, 2, 3, 4, 5, 6, 7],
      hintKind: "scale",
      questionRange: { minMidi: 60, maxMidi: 72 },
    });

    const semitones = 3;
    const transposed: ScaleDegreeConfig = {
      ...base,
      tonicPitchClass: transposePitchClass(base.tonicPitchClass, semitones),
      questionRange: transposeRange(base.questionRange, semitones),
    };

    const rngValues = [0, 0.1, 0.6, 0.2, 0.9, 0.3, 0.4, 0.7, 0.8, 0.05];
    const g1 = new ScaleDegreeGenerator(base, PIANO_RANGE, rngSequence(rngValues), idSequence("t"));
    const g2 = new ScaleDegreeGenerator(transposed, transposeRange(PIANO_RANGE, semitones), rngSequence(rngValues), idSequence("t"));

    for (let i = 0; i < 10; i += 1) {
      const q1 = g1.next();
      const q2 = g2.next();
      expect(q2.correctAnswer).toEqual(q1.correctAnswer);
      expect(q2.targetMidi).toEqual(q1.targetMidi + semitones);
      expect(q2.cuePlan.events.map((e) => e.midi)).toEqual(q1.cuePlan.events.map((e) => e.midi + semitones));
    }
  });

  it("sets prompt startMs to cue end + 400ms for all hint kinds", () => {
    const hintKinds = ["tonic", "scale", "I-V-I"] as const;
    for (const hintKind of hintKinds) {
      const generator = new ScaleDegreeGenerator(
        baseConfig({
          tonicPitchClass: 0,
          candidateSet: [1, 2],
          hintKind,
          questionRange: { minMidi: 60, maxMidi: 84 },
        }),
        PIANO_RANGE,
        () => 0,
        idSequence(),
      );
      const q = generator.next();
      const cueEnd = Math.max(...q.cuePlan.events.map((e) => e.startMs + e.durationMs));
      expect(q.promptPlan.events[0]?.startMs).toBe(cueEnd + 400);
    }
  });

  it("covers all 12 tonics, all 7 degrees, and all 3 hint kinds without emitting illegal targets", () => {
    const hintKinds = ["tonic", "scale", "I-V-I"] as const;
    const degrees = [1, 2, 3, 4, 5, 6, 7] as const;

    for (let pc = 0; pc < 12; pc += 1) {
      const tonicPitchClass = pc as PitchClass;
      for (const hintKind of hintKinds) {
        const config = baseConfig({
          tonicPitchClass,
          candidateSet: degrees,
          hintKind,
          questionRange: { minMidi: 48, maxMidi: 84 },
        });
        expect(validateScaleDegreeConfig(config, PIANO_RANGE)).toEqual({ ok: true });
        const generator = new ScaleDegreeGenerator(config, PIANO_RANGE, () => 0, idSequence(`pc${pc}-${hintKind}`));
        for (let i = 0; i < 14; i += 1) {
          const q = generator.next();
          expect(q.targetMidi).toBeGreaterThanOrEqual(48);
          expect(q.targetMidi).toBeLessThanOrEqual(84);
          expect(degrees).toContain(q.correctAnswer);
        }
      }
    }
  });

  it("constrains targets to playableRange even when questionRange extends beyond it", () => {
    const config = baseConfig({
      tonicPitchClass: 0,
      candidateSet: [1, 3, 5, 7],
      questionRange: { minMidi: 36, maxMidi: 96 },
    });
    expect(validateScaleDegreeConfig(config, PIANO_RANGE)).toEqual({ ok: true });

    const generator = new ScaleDegreeGenerator(config, PIANO_RANGE, () => 0, idSequence());
    for (let i = 0; i < 20; i += 1) {
      const q = generator.next();
      expect(q.targetMidi).toBeGreaterThanOrEqual(48);
      expect(q.targetMidi).toBeLessThanOrEqual(84);
    }
  });

  it("rejects the same config at validation-time and constructor-time for the same playableRange", () => {
    const config = baseConfig({
      tonicPitchClass: 0,
      candidateSet: [1, 7],
      questionRange: { minMidi: 60, maxMidi: 60 },
    });
    expect(validateScaleDegreeConfig(config, PIANO_RANGE)).toEqual({
      ok: false,
      reason: "candidate-has-no-legal-pitch",
      candidate: 7,
    });
    expect(() => new ScaleDegreeGenerator(config, PIANO_RANGE, () => 0, idSequence())).toThrow(
      "Invalid scale-degree config: candidate-has-no-legal-pitch",
    );
  });
});

