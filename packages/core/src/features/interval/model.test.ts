import { describe, expect, it } from "vitest";

import type { MidiRange } from "../../domain/music";

import {
  INTERVAL_IDS,
  IntervalGenerator,
  intervalSemitones,
  validateIntervalConfig,
  type IntervalConfig,
} from "./model";

const PLAYABLE_RANGE: MidiRange = { minMidi: 48, maxMidi: 84 };

function intervalConfig(overrides: Partial<IntervalConfig> = {}): IntervalConfig {
  return {
    candidateSet: ["m3", "M3"],
    forms: ["melodicAscending"],
    questionRange: PLAYABLE_RANGE,
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    questionCount: 10,
    ...overrides,
  };
}

function sequentialIds(): () => string {
  let next = 0;
  return () => `interval-question-${(next += 1).toString()}`;
}

function rngSequence(values: readonly number[]): () => number {
  let idx = 0;
  return () => {
    const value = values[Math.min(idx, values.length - 1)] ?? 0;
    idx += 1;
    return value;
  };
}

describe("interval model", () => {
  it("exports all supported interval ids in order", () => {
    expect(INTERVAL_IDS).toEqual([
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
    ]);
  });

  it.each([
    ["P1", 0],
    ["m2", 1],
    ["M2", 2],
    ["m3", 3],
    ["M3", 4],
    ["P4", 5],
    ["TT", 6],
    ["P5", 7],
    ["m6", 8],
    ["M6", 9],
    ["m7", 10],
    ["M7", 11],
    ["P8", 12],
  ] as const)("maps %s to %i semitones", (id, semitones) => {
    expect(intervalSemitones(id)).toBe(semitones);
  });

  it("rejects fewer than two interval candidates", () => {
    expect(validateIntervalConfig(intervalConfig({ candidateSet: ["m3"] }), PLAYABLE_RANGE)).toEqual({
      ok: false,
      reason: "select-at-least-two-candidates",
    });
  });

  it("rejects an empty form list", () => {
    expect(validateIntervalConfig(intervalConfig({ forms: [] }), PLAYABLE_RANGE)).toEqual({
      ok: false,
      reason: "select-at-least-one-form",
    });
  });

  it("rejects a selected interval/form pair with no legal pitch pair", () => {
    expect(
      validateIntervalConfig(
        intervalConfig({
          candidateSet: ["P8", "m3"],
          forms: ["melodicAscending"],
          questionRange: { minMidi: 84, maxMidi: 84 },
        }),
        PLAYABLE_RANGE,
      ),
    ).toEqual({
      ok: false,
      reason: "candidate-form-has-no-legal-pair",
      candidate: "P8",
      form: "melodicAscending",
    });
  });

  it("emits each legal interval/form pair once per bag", () => {
    const generator = new IntervalGenerator(
      intervalConfig({
        candidateSet: ["m3", "M3"],
        forms: ["melodicAscending", "harmonic"],
      }),
      PLAYABLE_RANGE,
      () => 0,
      sequentialIds(),
    );

    expect(
      Array.from({ length: 4 }, () => {
        const question = generator.next();
        return `${question.correctAnswer}:${question.form}`;
      }).sort(),
    ).toEqual([
      "M3:harmonic",
      "M3:melodicAscending",
      "m3:harmonic",
      "m3:melodicAscending",
    ]);
  });

  it("never repeats the same interval/form object across bag boundaries", () => {
    const generator = new IntervalGenerator(
      intervalConfig({
        candidateSet: ["m3", "M3"],
        forms: ["melodicAscending"],
      }),
      PLAYABLE_RANGE,
      rngSequence([0, 0.999]),
      sequentialIds(),
    );

    const first = generator.next();
    const second = generator.next();
    const third = generator.next();

    expect([first.correctAnswer, second.correctAnswer].sort()).toEqual(["M3", "m3"]);
    expect(third.correctAnswer).not.toBe(second.correctAnswer);
  });

  it("treats ascending and descending forms as inverse note orderings", () => {
    const ascendingConfig = intervalConfig({
      candidateSet: ["M3", "m3"],
      forms: ["melodicAscending"],
      questionRange: { minMidi: 60, maxMidi: 72 },
    });
    const descendingConfig = intervalConfig({
      candidateSet: ["M3", "m3"],
      forms: ["melodicDescending"],
      questionRange: { minMidi: 60, maxMidi: 72 },
    });

    const ascending = new IntervalGenerator(ascendingConfig, PLAYABLE_RANGE, () => 0.999, sequentialIds()).next();
    const descending = new IntervalGenerator(descendingConfig, PLAYABLE_RANGE, () => 0.999, sequentialIds()).next();

    expect(ascending.correctAnswer).toBe(descending.correctAnswer);
    expect(ascending.firstMidi).toBe(descending.secondMidi);
    expect(ascending.secondMidi).toBe(descending.firstMidi);
  });

  it("never emits a midi outside the playable and question range intersection", () => {
    const config = intervalConfig({
      candidateSet: ["P1", "m2", "M2", "m3", "M3", "P8"],
      forms: ["melodicAscending", "melodicDescending", "harmonic"],
      questionRange: { minMidi: 46, maxMidi: 86 },
    });
    const generator = new IntervalGenerator(config, PLAYABLE_RANGE, () => 0, sequentialIds());

    for (let i = 0; i < 24; i += 1) {
      const question = generator.next();
      expect(question.firstMidi).toBeGreaterThanOrEqual(48);
      expect(question.firstMidi).toBeLessThanOrEqual(84);
      expect(question.secondMidi).toBeGreaterThanOrEqual(48);
      expect(question.secondMidi).toBeLessThanOrEqual(84);
    }
  });

  it("supports P8 at both inclusive playable edges", () => {
    const low = new IntervalGenerator(
      intervalConfig({
        candidateSet: ["P8", "m3"],
        questionRange: { minMidi: 48, maxMidi: 60 },
      }),
      PLAYABLE_RANGE,
      () => 0.999,
      sequentialIds(),
    ).next();

    const high = new IntervalGenerator(
      intervalConfig({
        candidateSet: ["P8", "m3"],
        questionRange: { minMidi: 72, maxMidi: 84 },
      }),
      PLAYABLE_RANGE,
      () => 0.999,
      sequentialIds(),
    ).next();

    expect(low.correctAnswer).toBe("P8");
    expect([low.firstMidi, low.secondMidi]).toEqual([48, 60]);
    expect(high.correctAnswer).toBe("P8");
    expect([high.firstMidi, high.secondMidi]).toEqual([72, 84]);
  });
});
