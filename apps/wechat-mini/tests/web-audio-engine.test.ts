import { describe, expect, it, vi } from "vitest";
import { playbackRateForTuning, type AudioPlanV1 } from "@goldear/core";

import { assertWebAudioCompatibility } from "../miniprogram/platform/audio/compatibility";
import { createWechatAudioEngine } from "../miniprogram/platform/audio/web-audio-engine";

class FakeParam {
  value = 1;
  readonly events: Array<{ value: number; time: number }> = [];
  setValueAtTime = vi.fn((value: number, time: number) => {
    this.value = value;
    this.events.push({ value, time });
  });
  linearRampToValueAtTime = vi.fn((value: number, time: number) => {
    this.value = value;
    this.events.push({ value, time });
  });
}

class FakeSource {
  buffer: unknown = null;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
  finish() { this.onended?.(); }
}

class FakeGain {
  gain = new FakeParam();
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeContext {
  state = "running";
  currentTime = 10;
  destination = {};
  onstatechange: (() => void) | null = null;
  readonly sources: FakeSource[] = [];
  readonly gains: FakeGain[] = [];
  resume = vi.fn(async () => { this.state = "running"; });
  close = vi.fn(async () => { this.state = "closed"; });
  decodeAudioData = vi.fn((_data: ArrayBuffer, success: (buffer: unknown) => void) => {
    success({ decoded: true });
  });
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
}

const harmonicPlan: AudioPlanV1 = {
  version: 1,
  instrumentId: "piano",
  assetVersion: "piano-demo-v2",
  events: [
    { midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 },
    { midi: 64, startMs: 0, durationMs: 900, velocity: 0.8 },
  ],
};

describe("createWechatAudioEngine", () => {
  it("decodes, pitch-shifts, normalizes simultaneous voices, and completes after every source", async () => {
    const context = new FakeContext();
    const sampleCache = {
      load: vi.fn(async (midi: number) => ({
        data: buffer([midi]),
        rootMidi: 60,
        shift: midi - 60,
        tuningCents: 7.735026,
        localPath: `/sample-${midi}.wav`,
      })),
    };
    const engine = createWechatAudioEngine({
      createContext: () => context,
      sampleCache,
    });

    const playback = engine.play(harmonicPlan);
    await vi.waitFor(() => expect(context.sources).toHaveLength(2));

    expect(context.sources[0]?.buffer).toEqual({ decoded: true });
    expect(context.sources[1]?.playbackRate.value).toBeCloseTo(playbackRateForTuning(4, 7.735026));
    const normalized = 0.8 / Math.sqrt(2);
    expect(context.gains[0]?.gain.events.some((event) => Math.abs(event.value - normalized) < 0.000001)).toBe(true);
    let settled = false;
    playback.finally(() => { settled = true; });
    context.sources[0]?.finish();
    await Promise.resolve();
    expect(settled).toBe(false);
    context.sources[1]?.finish();
    await expect(playback).resolves.toBe("completed");
  });

  it("cancels every active source and exposes state subscriptions", async () => {
    const context = new FakeContext();
    const engine = createWechatAudioEngine({
      createContext: () => context,
      sampleCache: {
        load: vi.fn(async () => ({ data: buffer([1]), rootMidi: 60, shift: 0, localPath: "/sample.wav" })),
      },
    });
    const listener = vi.fn();
    const unsubscribe = engine.subscribeState(listener);
    context.onstatechange?.();
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    context.onstatechange?.();
    expect(listener).toHaveBeenCalledOnce();

    const playback = engine.play({ ...harmonicPlan, events: [harmonicPlan.events[0] as AudioPlanV1["events"][number]] });
    await vi.waitFor(() => expect(context.sources).toHaveLength(1));
    engine.cancel();
    await expect(playback).resolves.toBe("cancelled");
    expect(context.sources[0]?.stop).toHaveBeenCalled();
  });
});

describe("assertWebAudioCompatibility", () => {
  it("accepts 2.19.0 and rejects older base libraries", () => {
    expect(() => assertWebAudioCompatibility("2.19.0")).not.toThrow();
    expect(() => assertWebAudioCompatibility("3.0.1")).not.toThrow();
    expect(() => assertWebAudioCompatibility("2.18.9")).toThrow("wechat-base-library-web-audio-unsupported");
  });
});

function buffer(bytes: readonly number[]): ArrayBuffer {
  return Uint8Array.from(bytes).buffer;
}
