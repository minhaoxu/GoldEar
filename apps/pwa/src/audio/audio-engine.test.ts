import { describe, expect, it, vi } from "vitest";

import { playbackRateForTuning, type AudioPlanV1 } from "@goldear/core";
import { AudioEngine } from "./audio-engine";
import { PIANO_DEMO_MANIFEST, createSampleLoader, createSampleProvider } from "./sample-loader";

type FakeAudioState = "running" | "suspended" | "interrupted" | "closed";

function oneNotePlan(
  midi: number,
  options: Partial<{ startMs: number; durationMs: number; velocity: number }> = {},
): AudioPlanV1 {
  return {
    version: 1,
    instrumentId: "piano",
    assetVersion: "piano-demo-v2",
    events: [
      {
        midi,
        startMs: options.startMs ?? 0,
        durationMs: options.durationMs ?? 900,
        velocity: options.velocity ?? 0.8,
      },
    ],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

class FakeAudioParam {
  value: number;
  readonly events: Array<{ kind: string; value: number; time: number }> = [];

  constructor(initialValue: number) {
    this.value = initialValue;
  }

  setValueAtTime = vi.fn((value: number, time: number) => {
    this.value = value;
    this.events.push({ kind: "set", value, time });
    return this;
  });

  linearRampToValueAtTime = vi.fn((value: number, time: number) => {
    this.value = value;
    this.events.push({ kind: "linear", value, time });
    return this;
  });
}

class FakeGainNode {
  readonly gain = new FakeAudioParam(1);
  readonly connect = vi.fn();
  readonly disconnect = vi.fn(() => {
    this.disconnectCount += 1;
    if (this.throwOnRepeatedDisconnect && this.disconnectCount > 1) {
      throw new Error("gain-double-disconnect");
    }
  });
  disconnectCount = 0;
  throwOnRepeatedDisconnect = false;
}

class FakeBufferSourceNode {
  buffer: AudioBuffer | null = null;
  readonly playbackRate = new FakeAudioParam(1);
  private currentOnEnded: (() => void) | null = null;
  lastAssignedOnEnded: (() => void) | null = null;
  readonly connect = vi.fn();
  readonly disconnect = vi.fn(() => {
    this.disconnectCount += 1;
    if (this.throwOnRepeatedDisconnect && this.disconnectCount > 1) {
      throw new Error("source-double-disconnect");
    }
  });
  readonly start: ReturnType<typeof vi.fn>;
  readonly stop = vi.fn(() => {
    this.stopCount += 1;
    if (this.throwOnRepeatedStop && this.stopCount > 2) {
      throw new Error("source-extra-stop");
    }
  });
  disconnectCount = 0;
  stopCount = 0;
  throwOnRepeatedDisconnect = false;
  throwOnRepeatedStop = false;

  get onended() {
    return this.currentOnEnded;
  }

  set onended(value: (() => void) | null) {
    if (value) {
      this.lastAssignedOnEnded = value;
    }
    this.currentOnEnded = value;
  }

  constructor(onStart?: (source: FakeBufferSourceNode) => void) {
    this.start = vi.fn(() => {
      onStart?.(this);
    });
  }

  finish() {
    this.currentOnEnded?.();
  }
}

class FakeAudioContext {
  state: FakeAudioState;
  currentTime = 10;
  readonly sources: FakeBufferSourceNode[] = [];
  readonly gains: FakeGainNode[] = [];
  onSourceStart?: (source: FakeBufferSourceNode) => void;
  readonly resume = vi.fn(async () => {
    if (this.state === "closed") {
      throw new Error("audio-context-closed");
    }
    this.state = "running";
  });
  readonly close = vi.fn(async () => {
    this.state = "closed";
  });
  private readonly listeners = new Set<() => void>();
  readonly addEventListener = vi.fn((_type: string, listener: () => void) => this.listeners.add(listener));
  readonly removeEventListener = vi.fn((_type: string, listener: () => void) => this.listeners.delete(listener));
  emitStateChange() { for (const listener of this.listeners) listener(); }

  constructor(initialState: FakeAudioState = "running") {
    this.state = initialState;
  }

  createBufferSource() {
    const source = new FakeBufferSourceNode(this.onSourceStart);
    this.sources.push(source);
    return source;
  }

  createGain() {
    const gain = new FakeGainNode();
    this.gains.push(gain);
    return gain;
  }

  finishLatest() {
    const latest = this.sources.at(-1);
    if (!latest) {
      throw new Error("no-sources");
    }
    latest.finish();
  }

  finishAll() {
    for (const source of this.sources) {
      source.finish();
    }
  }
}

describe("AudioEngine", () => {
  it("subscribes to and unsubscribes from AudioContext state changes", () => {
    const context = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: () => context as unknown as AudioContext, sampleProvider: { load: vi.fn(), resolveUrl: vi.fn() } });
    const listener = vi.fn();
    const unsubscribe = engine.subscribeState(listener);
    context.emitStateChange();
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    context.emitStateChange();
    expect(listener).toHaveBeenCalledOnce();
  });
  it("cancels every node from the prior playback before scheduling a new plan", async () => {
    const context = new FakeAudioContext();
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi
        .fn()
        .mockImplementation((targetMidi: number) => ({
          url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
          rootMidi: targetMidi,
          shift: 0,
        })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    const first = engine.play(oneNotePlan(60));
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(1);
    });
    const second = engine.play(oneNotePlan(62));

    expect(context.sources[0]?.stop.mock.calls).toContainEqual([]);

    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(2);
    });
    context.finishLatest();
    await expect(second).resolves.toBe("completed");
    await expect(first).resolves.toBe("cancelled");
  });

  it("requires a direct resume call when the context is interrupted", async () => {
    const context = new FakeAudioContext("interrupted");
    const sampleProvider = {
      load: vi.fn(),
      resolveUrl: vi.fn().mockReturnValue({
        url: "/audio/piano-demo-v2/tone-60.wav",
        rootMidi: 60,
        shift: 0,
      }),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    await expect(engine.play(oneNotePlan(60))).rejects.toThrow("audio-context-blocked");
    await engine.resumeFromUserGesture();

    expect(context.resume).toHaveBeenCalledOnce();
  });

  it("tears down already-started nodes when scheduling fails mid-playback", async () => {
    const context = new FakeAudioContext();
    context.onSourceStart = () => {
      context.state = "suspended";
      context.onSourceStart = undefined;
    };
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi.fn((targetMidi: number) => ({
        url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
        rootMidi: targetMidi,
        shift: 0,
      })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });
    const plan: AudioPlanV1 = {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v2",
      events: [
        { midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 },
        { midi: 64, startMs: 600, durationMs: 900, velocity: 0.8 },
      ],
    };

    await expect(engine.play(plan)).rejects.toThrow("audio-context-blocked");
    expect(context.sources).toHaveLength(1);
    expect(context.sources[0]?.stop.mock.calls).toContainEqual([]);
    expect(context.sources[0]?.disconnect).toHaveBeenCalledOnce();
    expect(context.gains).toHaveLength(1);
    expect(context.gains[0]?.disconnect).toHaveBeenCalledOnce();
  });

  it("ignores a queued late onended callback after cancellation without tearing down twice", async () => {
    const context = new FakeAudioContext();
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi.fn((targetMidi: number) => ({
        url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
        rootMidi: targetMidi,
        shift: 0,
      })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    const playback = engine.play(oneNotePlan(60));
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(1);
    });

    const source = context.sources[0]!;
    const gain = context.gains[0]!;
    const lateOnEnded = source.onended!;
    source.throwOnRepeatedDisconnect = true;
    gain.throwOnRepeatedDisconnect = true;

    engine.cancel();
    await expect(playback).resolves.toBe("cancelled");
    expect(source.disconnect).toHaveBeenCalledTimes(1);
    expect(gain.disconnect).toHaveBeenCalledTimes(1);
    expect(source.stop).toHaveBeenCalledTimes(2);

    expect(() => lateOnEnded()).not.toThrow();
    expect(source.disconnect).toHaveBeenCalledTimes(1);
    expect(gain.disconnect).toHaveBeenCalledTimes(1);
    expect(source.stop).toHaveBeenCalledTimes(2);
    await expect(playback).resolves.toBe("cancelled");
  });

  it("ignores a queued late onended callback after error teardown without changing the original rejection", async () => {
    const context = new FakeAudioContext();
    context.onSourceStart = () => {
      context.state = "suspended";
      context.onSourceStart = undefined;
    };
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi.fn((targetMidi: number) => ({
        url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
        rootMidi: targetMidi,
        shift: 0,
      })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });
    const plan: AudioPlanV1 = {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v2",
      events: [
        { midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 },
        { midi: 64, startMs: 600, durationMs: 900, velocity: 0.8 },
      ],
    };

    const playback = engine.play(plan);
    const rejection = expect(playback).rejects.toThrow("audio-context-blocked");
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(1);
      expect(context.sources[0]?.lastAssignedOnEnded).toBeTypeOf("function");
    });
    const source = context.sources[0]!;
    const gain = context.gains[0]!;
    const lateOnEnded = source.lastAssignedOnEnded!;
    source.throwOnRepeatedDisconnect = true;
    gain.throwOnRepeatedDisconnect = true;

    await rejection;
    expect(source.disconnect).toHaveBeenCalledTimes(1);
    expect(gain.disconnect).toHaveBeenCalledTimes(1);
    expect(source.stop).toHaveBeenCalledTimes(2);

    expect(() => lateOnEnded()).not.toThrow();
    expect(source.disconnect).toHaveBeenCalledTimes(1);
    expect(gain.disconnect).toHaveBeenCalledTimes(1);
    expect(source.stop).toHaveBeenCalledTimes(2);
    await expect(playback).rejects.toThrow("audio-context-blocked");
  });

  it("waits for the final scheduled note to finish before completing playback", async () => {
    const context = new FakeAudioContext();
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi.fn((targetMidi: number) => ({
        url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
        rootMidi: targetMidi,
        shift: 0,
      })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });
    const plan: AudioPlanV1 = {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v2",
      events: [
        { midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 },
        { midi: 64, startMs: 600, durationMs: 900, velocity: 0.8 },
      ],
    };

    const playback = engine.play(plan);
    let settled = false;
    playback.finally(() => {
      settled = true;
    });
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(2);
    });

    context.sources[0]?.finish();
    await Promise.resolve();
    expect(settled).toBe(false);

    context.sources[1]?.finish();
    await expect(playback).resolves.toBe("completed");
  });

  it("normalizes simultaneous note gains by inverse square root polyphony", async () => {
    const context = new FakeAudioContext();
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      resolveUrl: vi.fn((targetMidi: number) => ({
        url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
        rootMidi: targetMidi,
        shift: 0,
      })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });
    const plan: AudioPlanV1 = {
      version: 1,
      instrumentId: "piano",
      assetVersion: "piano-demo-v2",
      events: [
        { midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 },
        { midi: 64, startMs: 0, durationMs: 900, velocity: 0.4 },
      ],
    };

    const playback = engine.play(plan);
    await vi.waitFor(() => {
      expect(context.gains).toHaveLength(2);
    });
    context.finishAll();
    await expect(playback).resolves.toBe("completed");

    expect(context.gains).toHaveLength(2);
    expect(context.gains[0]?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0.8 / Math.sqrt(2),
      10.01,
    );
    expect(context.gains[1]?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0.4 / Math.sqrt(2),
      10.01,
    );
  });

  it("rejects play requests when the audio context is closed", async () => {
    const context = new FakeAudioContext("closed");
    const sampleProvider = {
      load: vi.fn(),
      resolveUrl: vi.fn(),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    await expect(engine.play(oneNotePlan(60))).rejects.toThrow("audio-context-closed");
    expect(engine.currentState()).toBe("closed");
  });

  it("cancels an unresolved older playback promise when a new plan starts", async () => {
    const context = new FakeAudioContext();
    const firstLoad = deferred<AudioBuffer>();
    const decodedBuffer = { duration: 1 } as AudioBuffer;
    const sampleProvider = {
      load: vi
        .fn()
        .mockImplementationOnce(() => firstLoad.promise)
        .mockResolvedValue(decodedBuffer),
      resolveUrl: vi
        .fn()
        .mockImplementation((targetMidi: number) => ({
          url: `/audio/piano-demo-v2/tone-${targetMidi}.wav`,
          rootMidi: targetMidi,
          shift: 0,
        })),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    const first = engine.play(oneNotePlan(60));
    const second = engine.play(oneNotePlan(62));

    await expect(first).resolves.toBe("cancelled");

    firstLoad.resolve(decodedBuffer);
    await Promise.resolve();

    context.finishLatest();
    await expect(second).resolves.toBe("completed");
  });

  it("loads the nearest approved sample URL and uses playbackRate for pitch shifting", async () => {
    const context = new FakeAudioContext();
    const fetcher = vi.fn().mockResolvedValue({
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
    });
    const decoder = vi.fn().mockResolvedValue({ duration: 1 } as AudioBuffer);
    const loader = createSampleLoader({ fetcher, decoder });
    const sampleProvider = createSampleProvider({
      loader,
      manifest: PIANO_DEMO_MANIFEST,
    });
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    const first = engine.play(oneNotePlan(61));
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(1);
    });
    context.finishLatest();
    await expect(first).resolves.toBe("completed");

    const second = engine.play(oneNotePlan(62));
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(2);
    });
    context.finishLatest();
    await expect(second).resolves.toBe("completed");

    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledWith("/audio/piano-demo-v2/tone-40.wav");
    expect(decoder).toHaveBeenCalledOnce();
    expect(context.sources[0]?.playbackRate.value).toBeCloseTo(playbackRateForTuning(1, 6.02616), 8);
    expect(context.sources[1]?.playbackRate.value).toBeCloseTo(playbackRateForTuning(2, 6.02616), 8);
  });

  it("propagates sample load failures without reporting false completion", async () => {
    const context = new FakeAudioContext();
    const sampleProvider = {
      load: vi.fn().mockRejectedValue(new Error("sample-decode-failed")),
      resolveUrl: vi.fn().mockReturnValue({
        url: "/audio/piano-demo-v2/tone-40.wav",
        rootMidi: 60,
        shift: 0,
      }),
    };
    const engine = new AudioEngine({
      createContext: () => context as unknown as AudioContext,
      sampleProvider,
    });

    await expect(engine.play(oneNotePlan(60))).rejects.toThrow("sample-decode-failed");
    expect(context.sources).toHaveLength(0);
  });
});
