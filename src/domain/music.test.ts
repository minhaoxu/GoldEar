import { describe, expect, it } from "vitest";
import {
  majorDegreeOffset,
  midiForDegreeInRange,
  midiToFrequency,
  pitchClassOf,
} from "./music";

describe("music primitives", () => {
  it("maps A4 to 440 Hz", () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 8);
  });

  it.each([
    [1, 0],
    [2, 2],
    [3, 4],
    [4, 5],
    [5, 7],
    [6, 9],
    [7, 11],
  ] as const)("maps major degree %s to %s semitones", (degree, semitones) => {
    expect(majorDegreeOffset(degree)).toBe(semitones);
  });

  it("normalizes negative MIDI pitch classes", () => {
    expect(pitchClassOf(-1)).toBe(11);
  });

  it("finds every matching degree pitch inside an inclusive range", () => {
    expect(midiForDegreeInRange(0, 3, { minMidi: 48, maxMidi: 72 })).toEqual([
      52, 64,
    ]);
  });
});

