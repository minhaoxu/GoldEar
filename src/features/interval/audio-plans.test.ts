import { describe, expect, it } from "vitest";

import { buildIntervalPlan } from "./audio-plans";

describe("interval audio plans", () => {
  it("uses the approved melodic timing", () => {
    expect(buildIntervalPlan("melodicAscending", 60, 64).events).toEqual([
      { midi: 60, startMs: 0, durationMs: 750, velocity: 0.8 },
      { midi: 64, startMs: 950, durationMs: 750, velocity: 0.8 },
    ]);
  });

  it("uses the same approved melodic timing for descending playback", () => {
    expect(buildIntervalPlan("melodicDescending", 64, 60).events).toEqual([
      { midi: 64, startMs: 0, durationMs: 750, velocity: 0.8 },
      { midi: 60, startMs: 950, durationMs: 750, velocity: 0.8 },
    ]);
  });

  it("uses one event for harmonic unison", () => {
    expect(buildIntervalPlan("harmonic", 60, 60).events).toEqual([
      { midi: 60, startMs: 0, durationMs: 1000, velocity: 0.8 },
    ]);
  });

  it("uses simultaneous events for other harmonic intervals", () => {
    expect(buildIntervalPlan("harmonic", 60, 67).events).toEqual([
      { midi: 60, startMs: 0, durationMs: 1000, velocity: 0.8 },
      { midi: 67, startMs: 0, durationMs: 1000, velocity: 0.8 },
    ]);
  });
});
