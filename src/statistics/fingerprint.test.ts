import { describe, expect, it } from "vitest";

import type { MajorDegree } from "../domain/music";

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

  it("rejects unsupported exercise kinds at runtime", async () => {
    await expect(
      fingerprintConfig({
        exerciseKind: "interval",
        candidateSet: ["P5", "M3"],
        intervalForms: ["melodicAscending"],
        questionRange: { minMidi: 48, maxMidi: 72 },
        instrumentId: "piano",
        assetVersion: "piano-demo-v1",
        generatorVersion: "interval-generator-v1",
        scoringVersion: "interval-scoring-v1",
      } as never),
    ).rejects.toThrow("unsupported-exercise-kind: interval");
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
});
