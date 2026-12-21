import { describe, expect, it, vi } from "vitest";
import { playbackRateForTuning, type AudioPlanV1 } from "@goldear/core";

import { createWechatInnerAudioEngine } from "../miniprogram/platform/audio/inner-audio-engine";
import { createAudioTrace } from "../miniprogram/platform/audio/audio-trace";

class FakeInnerAudioContext {
  src = "";
  autoplay = false;
  obeyMuteSwitch = true;
  volume = 1;
  playbackRate = 1;
  play = vi.fn();
  stop = vi.fn();
  destroy = vi.fn();
  private readonly handlers: Record<string, (() => void) | undefined> = {};
  readonly errorHandlers: Array<(error: { errCode?: number; errMsg?: string }) => void> = [];
  onCanplay = vi.fn((listener: () => void) => { this.handlers.canplay = listener; });
  onPlay = vi.fn((listener: () => void) => { this.handlers.play = listener; });
  onEnded = vi.fn((listener: () => void) => { this.handlers.ended = listener; });
  onError = vi.fn((listener: (error: { errCode?: number; errMsg?: string }) => void) => {
    this.errorHandlers.push(listener);
  });
  emitEnded() { this.handlers.ended?.(); }
  emitError(error: { errCode?: number; errMsg?: string }) {
    for (const handler of this.errorHandlers) handler(error);
  }
}

type ScheduledTimer = { id: number; fn: () => void; delayMs: number };

function fakeScheduler() {
  const timers = new Map<number, ScheduledTimer>();
  let nextId = 1;
  const setTimer = vi.fn((fn: () => void, delayMs: number) => {
    const id = nextId;
    nextId += 1;
    timers.set(id, { id, fn, delayMs });
    return id;
  });
  const clearTimer = vi.fn((id: number) => { timers.delete(id); });
  return {
    setTimer,
    clearTimer,
    timers: () => [...timers.values()],
    async runDue(predicate: (timer: ScheduledTimer) => boolean = () => true) {
      const due = [...timers.values()].filter(predicate);
      for (const timer of due) {
        timers.delete(timer.id);
        timer.fn();
      }
      await Promise.resolve();
    },
  };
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

function sampleCacheFor(shiftOf: (midi: number) => number = (midi) => midi - 60) {
  return {
    load: vi.fn(async (midi: number) => ({
      data: new ArrayBuffer(4),
      rootMidi: 60,
      shift: shiftOf(midi),
      tuningCents: 7.735026,
      localPath: `assets/audio/piano-demo-v2/tone-${midi}.wav`,
    })),
  };
}

describe("createWechatInnerAudioEngine", () => {
  it("plays every event through a WebAudio-backed InnerAudioContext with normalized src/rate/gain and completes on end", async () => {
    const contexts: FakeInnerAudioContext[] = [];
    const scheduler = fakeScheduler();
    const trace = createAudioTrace(80, () => 0);
    const engine = createWechatInnerAudioEngine({
      createAudio: (options) => {
        expect(options).toEqual({ useWebAudioImplement: true });
        const context = new FakeInnerAudioContext();
        contexts.push(context);
        return context;
      },
      sampleCache: sampleCacheFor(),
      trace,
      ...scheduler,
    });

    const playback = engine.play(harmonicPlan);
    await vi.waitFor(() => expect(contexts).toHaveLength(2));

    expect(contexts[0]?.src).toBe("/assets/audio/piano-demo-v2/tone-60.wav");
    expect(contexts[1]?.src).toBe("/assets/audio/piano-demo-v2/tone-64.wav");
    for (const context of contexts) {
      expect(context.autoplay).toBe(false);
      expect(context.obeyMuteSwitch).toBe(false);
    }
    expect(contexts[1]?.playbackRate).toBeCloseTo(playbackRateForTuning(4, 7.735026));
    const normalizedGain = 0.8 / Math.sqrt(2);
    expect(contexts[0]?.volume).toBeCloseTo(normalizedGain);

    // Start timers at startMs (0); stop timers at startMs + duration + 40ms release.
    const startTimers = scheduler.timers().filter((timer) => timer.delayMs === 0);
    const stopTimers = scheduler.timers().filter((timer) => timer.delayMs === 940);
    expect(startTimers).toHaveLength(2);
    expect(stopTimers).toHaveLength(2);

    await scheduler.runDue((timer) => timer.delayMs === 0);
    expect(contexts[0]?.play).toHaveBeenCalledTimes(1);
    expect(contexts[1]?.play).toHaveBeenCalledTimes(1);

    contexts[0]?.emitEnded();
    contexts[1]?.emitEnded();
    await expect(playback).resolves.toBe("completed");
    expect(contexts[0]?.destroy).toHaveBeenCalledTimes(1);
    expect(contexts[1]?.destroy).toHaveBeenCalledTimes(1);
    expect(trace.text()).toContain("inner_engine_complete");
  });

  it("supports delayed events and stops each voice at its release deadline", async () => {
    const contexts: FakeInnerAudioContext[] = [];
    const scheduler = fakeScheduler();
    const engine = createWechatInnerAudioEngine({
      createAudio: () => {
        const context = new FakeInnerAudioContext();
        contexts.push(context);
        return context;
      },
      sampleCache: sampleCacheFor(() => 0),
      ...scheduler,
    });
    const plan: AudioPlanV1 = {
      ...harmonicPlan,
      events: [
        { midi: 60, startMs: 0, durationMs: 500, velocity: 0.8 },
        { midi: 64, startMs: 300, durationMs: 500, velocity: 0.8 },
      ],
    };

    const playback = engine.play(plan);
    await vi.waitFor(() => expect(contexts).toHaveLength(2));

    expect(scheduler.timers().map((timer) => timer.delayMs).sort((a, b) => a - b)).toEqual([0, 300, 540, 840]);

    await scheduler.runDue((timer) => timer.delayMs === 840);
    expect(contexts[1]?.stop).toHaveBeenCalledTimes(1);
    contexts[1]?.emitEnded();
    await scheduler.runDue((timer) => timer.delayMs === 540);
    contexts[0]?.emitEnded();
    await expect(playback).resolves.toBe("completed");
  });

  it("cancels pending timers and stops/destroys active voices, resolving the current playback as cancelled", async () => {
    const contexts: FakeInnerAudioContext[] = [];
    const scheduler = fakeScheduler();
    const engine = createWechatInnerAudioEngine({
      createAudio: () => {
        const context = new FakeInnerAudioContext();
        contexts.push(context);
        return context;
      },
      sampleCache: sampleCacheFor(),
      ...scheduler,
    });

    const playback = engine.play(harmonicPlan);
    await vi.waitFor(() => expect(contexts).toHaveLength(2));
    engine.cancel();

    await expect(playback).resolves.toBe("cancelled");
    expect(scheduler.clearTimer).toHaveBeenCalled();
    for (const context of contexts) {
      expect(context.stop).toHaveBeenCalled();
      expect(context.destroy).toHaveBeenCalledTimes(1);
    }
    // A late native end event must not double-settle or double-destroy.
    contexts[0]?.emitEnded();
    expect(contexts[0]?.destroy).toHaveBeenCalledTimes(1);
  });

  it("cancels the previous playback when a new plan starts", async () => {
    const contexts: FakeInnerAudioContext[] = [];
    const scheduler = fakeScheduler();
    const engine = createWechatInnerAudioEngine({
      createAudio: () => {
        const context = new FakeInnerAudioContext();
        contexts.push(context);
        return context;
      },
      sampleCache: sampleCacheFor(),
      ...scheduler,
    });

    const first = engine.play(harmonicPlan);
    await vi.waitFor(() => expect(contexts).toHaveLength(2));
    const second = engine.play(harmonicPlan);
    await expect(first).resolves.toBe("cancelled");

    await vi.waitFor(() => expect(contexts).toHaveLength(4));
    contexts[2]?.emitEnded();
    contexts[3]?.emitEnded();
    await expect(second).resolves.toBe("completed");
  });

  it("rejects the playback and destroys every voice on a native error", async () => {
    const contexts: FakeInnerAudioContext[] = [];
    const scheduler = fakeScheduler();
    const engine = createWechatInnerAudioEngine({
      createAudio: () => {
        const context = new FakeInnerAudioContext();
        contexts.push(context);
        return context;
      },
      sampleCache: sampleCacheFor(),
      ...scheduler,
    });

    const playback = engine.play(harmonicPlan);
    await vi.waitFor(() => expect(contexts).toHaveLength(2));
    contexts[0]?.emitError({ errCode: 10001, errMsg: "MEDIA_ERR_SRC_NOT_SUPPORTED" });

    await expect(playback).rejects.toThrow("10001");
    for (const context of contexts) expect(context.destroy).toHaveBeenCalled();
  });

  it("exposes a running state after the user gesture and notifies subscribers once", async () => {
    const scheduler = fakeScheduler();
    const engine = createWechatInnerAudioEngine({
      createAudio: () => new FakeInnerAudioContext(),
      sampleCache: sampleCacheFor(),
      ...scheduler,
    });
    const listener = vi.fn();
    const unsubscribe = engine.subscribeState(listener);

    expect(engine.currentState()).toBe("default");
    await engine.resumeFromUserGesture();
    expect(engine.currentState()).toBe("running");
    await engine.resumeFromUserGesture();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    await engine.resumeFromUserGesture();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
