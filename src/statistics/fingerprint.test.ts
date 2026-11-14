import { describe, expect, it } from "vitest";

import type { MajorDegree } from "../domain/music";
import type { IntervalForm, IntervalId } from "../features/interval/model";

import { fingerprintConfig, normalizeFingerprintPayload } from "./fingerprint";

function scaleDegreePayload(candidateSet: readonly MajorDegree[]) {
  return {
    scoringVersion: "scale-degree-scoring-v1",
    generatorVersion: "scale-degree-generator-v1",
    questionCount: 50 as const,
    instrumentId: "piano" as const,
    questionRange: { maxMidi: 72, minMidi: 60 },
    hintKind: "tonic" as const,
    candidateSet,
    tonicPitchClass: 0 as const,
    assetVersion: "piano-demo-v1",
    exerciseKind: "scale-degree" as const,
    startedAt: 1_762_054_400_000,
    id: "config-1",
  };
}

function intervalPayload(candidateSet: readonly IntervalId[], forms: readonly IntervalForm[]) {
  return {
    scoringVersion: "ignored-scoring-version",
    generatorVersion: "ignored-generator-version",
    questionCount: 20 as const,
    instrumentId: "piano" as const,
    questionRange: { maxMidi: 72, minMidi: 48 },
    candidateSet,
    forms,
    assetVersion: "piano-demo-v1",
    exerciseKind: "interval" as const,
    startedAt: 1_762_054_400_000,
    id: "interval-config-1",
  };
}

describe("fingerprintConfig", () => {
  it("normalizes candidate order before hashing", async () => {
    const first = await fingerprintConfig(scaleDegreePayload([7, 1, 3]));
    const second = await fingerprintConfig(scaleDegreePayload([1, 3, 7]));

    expect(first).toEqual(second);
  });

  it("returns the readable normalized payload and ignores question count, ids, timestamps, and key order", async () => {
    const result = await fingerprintConfig(scaleDegreePayload([5, 1, 3]));
    const reordered = await fingerprintConfig({
      assetVersion: "piano-demo-v1",
      candidateSet: [3, 5, 1] as const,
      exerciseKind: "scale-degree" as const,
      generatorVersion: "scale-degree-generator-v1",
      hintKind: "tonic" as const,
      id: "config-2",
      instrumentId: "piano" as const,
      questionCount: 10 as const,
      questionRange: { minMidi: 60, maxMidi: 72 },
      scoringVersion: "scale-degree-scoring-v1",
      startedAt: 1_762_099_999_999,
      tonicPitchClass: 0 as const,
    });

    expect(result.payload).toEqual({
      version: 1,
      exerciseKind: "scale-degree",
      candidateSet: ["1", "3", "5"],
      tonicPitchClass: 0,
      hintKind: "tonic",
      intervalForms: [],
      questionRange: { minMidi: 60, maxMidi: 72 },
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      generatorVersion: "scale-degree-generator-v1",
      scoringVersion: "scale-degree-scoring-v1",
    });
    expect(result).toEqual(reordered);
    expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("changes the fingerprint when a versioned scoring or generation input changes", async () => {
    const base = await fingerprintConfig(scaleDegreePayload([1, 3, 5]));
    const scoringChanged = await fingerprintConfig({
      ...scaleDegreePayload([1, 3, 5]),
      scoringVersion: "scale-degree-scoring-v2",
    });
    const generatorChanged = await fingerprintConfig({
      ...scaleDegreePayload([1, 3, 5]),
      generatorVersion: "scale-degree-generator-v2",
    });

    expect(scoringChanged.hash).not.toBe(base.hash);
    expect(generatorChanged.hash).not.toBe(base.hash);
  });

  it("normalizes interval candidate and form order before hashing", async () => {
    const first = await fingerprintConfig(intervalPayload(["P5", "m3"], ["harmonic", "melodicAscending"]));
    const second = await fingerprintConfig(intervalPayload(["m3", "P5"], ["melodicAscending", "harmonic"]));

    expect(first).toEqual(second);
  });

  it("rejects unsupported exercise kinds at runtime", async () => {
    await expect(fingerprintConfig({ exerciseKind: "unsupported" } as never)).rejects.toThrow("unsupported-exercise-kind: unsupported");
  });
});

describe("normalizeFingerprintPayload", () => {
  it("makes every scale-degree field explicit in the normalized payload", () => {
    expect(normalizeFingerprintPayload(scaleDegreePayload([7, 3, 1]))).toEqual({
      version: 1,
      exerciseKind: "scale-degree",
      candidateSet: ["1", "3", "7"],
      tonicPitchClass: 0,
      hintKind: "tonic",
      intervalForms: [],
      questionRange: { minMidi: 60, maxMidi: 72 },
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      generatorVersion: "scale-degree-generator-v1",
      scoringVersion: "scale-degree-scoring-v1",
    });
  });

  it("makes every interval field explicit in the normalized payload", () => {
    expect(normalizeFingerprintPayload(intervalPayload(["P5", "m3"], ["harmonic", "melodicAscending"]))).toEqual({
      version: 1,
      exerciseKind: "interval",
      candidateSet: ["m3", "P5"],
      tonicPitchClass: null,
      hintKind: null,
      intervalForms: ["melodicAscending", "harmonic"],
      questionRange: { minMidi: 48, maxMidi: 72 },
      instrumentId: "piano",
      assetVersion: "piano-demo-v1",
      generatorVersion: "interval-v1",
      scoringVersion: "scoring-v1",
    });
  });
});
