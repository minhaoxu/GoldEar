import type { AudioPlanV1, AudioPlaybackResult, AudioPort } from "@goldear/core";
import { playbackRateForTuning } from "../../shared-generated/index.js";

import type { WechatSampleCache } from "./sample-cache";

type AudioParamLike = {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
};

type BufferSourceLike = {
  buffer: unknown;
  playbackRate: AudioParamLike;
  onended: (() => void) | null;
  connect(node: unknown): unknown;
  disconnect(): unknown;
  start(time: number): unknown;
  stop(time?: number): unknown;
};

type GainLike = {
  gain: AudioParamLike;
  connect(node: unknown): unknown;
  disconnect(): unknown;
};

export type WechatWebAudioContext = {
  state: string;
  currentTime: number;
  destination: unknown;
  onstatechange: (() => void) | null;
  createBufferSource(): BufferSourceLike;
  createGain(): GainLike;
  decodeAudioData(
    data: ArrayBuffer,
    success: (buffer: unknown) => void,
    failure: (error: unknown) => void,
  ): void;
  resume(): Promise<void>;
  close(): Promise<void>;
};

type ScheduledNode = {
  source: BufferSourceLike;
  gain: GainLike;
  tornDown: boolean;
  completionConsumed: boolean;
};

type ActivePlayback = {
  generation: number;
  nodes: ScheduledNode[];
  settled: boolean;
  resolve(result: AudioPlaybackResult): void;
  reject(error: unknown): void;
  promise: Promise<AudioPlaybackResult>;
};

export function createWechatAudioEngine(dependencies: {
  createContext(): WechatWebAudioContext;
  sampleCache: WechatSampleCache;
}): AudioPort {
  const context = dependencies.createContext();
  const stateListeners = new Set<() => void>();
  let generation = 0;
  let active: ActivePlayback | null = null;
  const previousStateChange = context.onstatechange;
  context.onstatechange = () => {
    previousStateChange?.();
    for (const listener of stateListeners) listener();
  };

  function nextGeneration(): number {
    generation += 1;
    return generation;
  }

  function teardownNode(node: ScheduledNode): void {
    if (node.tornDown) return;
    node.tornDown = true;
    node.source.onended = null;
    try { node.source.stop(); } catch { /* A completed source may already be stopped. */ }
    try { node.source.disconnect(); } catch { /* Duplicate disconnect is harmless. */ }
    try { node.gain.disconnect(); } catch { /* Duplicate disconnect is harmless. */ }
  }

  function teardown(playback: ActivePlayback): void {
    const nodes = playback.nodes.splice(0);
    for (const node of nodes) teardownNode(node);
  }

  function finish(playback: ActivePlayback, result: AudioPlaybackResult): void {
    if (playback.settled) return;
    playback.settled = true;
    playback.resolve(result);
  }

  function obsolete(playback: ActivePlayback): boolean {
    return playback.generation !== generation || active !== playback;
  }

  function cancel(): void {
    nextGeneration();
    if (!active) return;
    const playback = active;
    active = null;
    teardown(playback);
    finish(playback, "cancelled");
  }

  function decode(data: ArrayBuffer): Promise<unknown> {
    return new Promise((resolve, reject) => {
      context.decodeAudioData(data, resolve, reject);
    });
  }

  async function run(playback: ActivePlayback, plan: AudioPlanV1): Promise<void> {
    try {
      if (context.state !== "running") throw new Error("audio-context-blocked");
      const groupSizes = new Map<number, number>();
      for (const event of plan.events) {
        groupSizes.set(event.startMs, (groupSizes.get(event.startMs) ?? 0) + 1);
      }
      const loaded = await Promise.all(plan.events.map(async (event) => {
        const sample = await dependencies.sampleCache.load(event.midi);
        const decoded = await decode(sample.data);
        return { event, sample, decoded, groupSize: groupSizes.get(event.startMs) ?? 1 };
      }));
      if (obsolete(playback)) {
        finish(playback, "cancelled");
        return;
      }
      if (loaded.length === 0) {
        active = null;
        finish(playback, "completed");
        return;
      }

      let remaining = loaded.length;
      for (const value of loaded) {
        if (context.state !== "running") throw new Error("audio-context-blocked");
        const source = context.createBufferSource();
        const gain = context.createGain();
        const start = context.currentTime + value.event.startMs / 1000;
        const end = start + value.event.durationMs / 1000;
        const releaseEnd = end + 0.04;
        const normalizedGain = value.event.velocity / Math.sqrt(value.groupSize);
        const node: ScheduledNode = { source, gain, tornDown: false, completionConsumed: false };
        playback.nodes.push(node);
        source.buffer = value.decoded;
        source.playbackRate.value = playbackRateForTuning(
          value.sample.shift,
          value.sample.tuningCents ?? 0,
        );
        source.connect(gain);
        gain.connect(context.destination);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(normalizedGain, start + 0.01);
        gain.gain.setValueAtTime(normalizedGain, end);
        gain.gain.linearRampToValueAtTime(0, releaseEnd);
        source.onended = () => {
          teardownNode(node);
          if (node.completionConsumed || obsolete(playback)) return;
          node.completionConsumed = true;
          remaining -= 1;
          if (remaining === 0) {
            active = null;
            finish(playback, "completed");
          }
        };
        source.start(start);
        source.stop(releaseEnd);
      }
    } catch (error) {
      if (obsolete(playback)) {
        finish(playback, "cancelled");
        return;
      }
      teardown(playback);
      active = null;
      if (!playback.settled) {
        playback.settled = true;
        playback.reject(error);
      }
    }
  }

  return {
    async resumeFromUserGesture() {
      if (context.state === "closed") throw new Error("audio-context-closed");
      if (context.state !== "running") await context.resume();
    },
    play(plan) {
      cancel();
      const playbackGeneration = nextGeneration();
      let resolve!: (result: AudioPlaybackResult) => void;
      let reject!: (error: unknown) => void;
      const promise = new Promise<AudioPlaybackResult>((resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
      });
      const playback: ActivePlayback = {
        generation: playbackGeneration,
        nodes: [],
        settled: false,
        resolve,
        reject,
        promise,
      };
      active = playback;
      void run(playback, plan);
      return promise;
    },
    cancel,
    currentState() {
      return context.state;
    },
    subscribeState(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
  };
}
