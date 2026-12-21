import { describe, expect, it, vi } from "vitest";

import { createAudioTrace } from "../miniprogram/platform/audio/audio-trace";

describe("createAudioTrace", () => {
  it("records ordered event lines with elapsed ms and compact JSON details", () => {
    const clock = vi.fn()
      .mockReturnValueOnce(1000)
      .mockReturnValueOnce(1050);
    const trace = createAudioTrace(80, clock);
    trace.record("first", { state: "running" });
    trace.record("second");

    expect(trace.lines()).toEqual([
      "1 +0ms first {\"state\":\"running\"}",
      "2 +50ms second",
    ]);
    expect(trace.text()).toContain("1 +0ms first");
    expect(trace.text()).toContain("2 +50ms second");
  });

  it("keeps only the newest entries beyond the ring limit", () => {
    const trace = createAudioTrace(3, () => 0);
    for (let index = 0; index < 5; index += 1) trace.record(`e${index}`);

    expect(trace.lines()).toEqual(["3 +0ms e2", "4 +0ms e3", "5 +0ms e4"]);
  });

  it("serializes Error details as name and message without stack", () => {
    const trace = createAudioTrace(80, () => 0);
    trace.record("failed", { error: new Error("audio-context-blocked") });

    expect(trace.lines()[0]).toBe(
      "1 +0ms failed {\"error\":{\"name\":\"Error\",\"message\":\"audio-context-blocked\"}}",
    );
  });

  it("clears all entries and restarts sequence and timing", () => {
    const clock = vi.fn().mockReturnValue(5000);
    const trace = createAudioTrace(80, clock);
    trace.record("a");
    trace.clear();
    trace.record("b");

    expect(trace.lines()).toEqual(["1 +0ms b"]);
  });
});
