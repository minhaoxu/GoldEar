import type { AudioPlanV1, AudioPlaybackResult, AudioPort } from "@goldear/core";
import { playbackRateForTuning } from "../../shared-generated/index.js";

import { audioTrace, type AudioTrace } from "./audio-trace";
import type { WechatSampleCache } from "./sample-cache";

// InnerAudioContext is the officially supported playback channel on iOS
// WeChat. On affected clients a raw wx.createWebAudioContext graph kills the
// first source after a few dozen milliseconds and every later source ends
// immediately, while a WebAudio-backed InnerAudioContext plays the same
// bundled WAV end to end.
export type InnerAudioContextLike = {
  src: string;
  autoplay: boolean;
  obeyMuteSwitch: boolean;
  volume: number;
  playbackRate: number;
  play(): void;
  stop(): void;
  destroy(): void;
  onCanplay(listener: () => void): void;
  onPlay(listener: () => void): void;
  onEnded(listener: () => void): void;
  onError(listener: (error: { errCode?: number; errMsg?: string }) => void): void;
};

type TimerScheduler = {
  setTimer?(callback: () => void, delayMs: number): number;
  clearTimer?(id: number): void;
};

const RELEASE_TAIL_MS = 40;

const timerHost = globalThis as unknown as {
  setTimeout?: (callback: () => void, delayMs: number) => number;
  clearTimeout?: (id: number) => void;
};

function defaultSetTimer(callback: () => void, delayMs: number): number {
  if (!timerHost.setTimeout) throw new Error("wechat-timer-unsupported");
  return timerHost.setTimeout(callback, delayMs);
}

function defaultClearTimer(id: number): void {
  timerHost.clearTimeout?.(id);
}

// Package-relative assets ("assets/...") must be addressed from the mini
// program package root ("/assets/..."). USER_DATA_PATH and remote URLs are
// already absolute and pass through untouched.
export function resolveInnerAudioSrc(localPath: string): string {
  if (localPath.startsWith("assets/")) return `/${localPath}`;
  return localPath;
}

type Voice = {
  context: InnerAudioContextLike;
  startTimer: number | null;
  stopTimer: number | null;
  finished: boolean;
};

type ActivePlayback = {
  generation: number;
  voices: Voice[];
  remaining: number;
  settled: boolean;
  resolve(result: AudioPlaybackResult): void;
  reject(error: unknown): void;
  promise: Promise<AudioPlaybackResult>;
};

export function createWechatInnerAudioEngine(dependencies: {
  createAudio(options: { useWebAudioImplement: true }): InnerAudioContextLike;
  sampleCache: WechatSampleCache;
  trace?: AudioTrace;
  setTimer?: (callback: () => void, delayMs: number) => number;
  clearTimer?: (id: number) => void;
} & TimerScheduler): AudioPort {
  const trace = dependencies.trace ?? audioTrace;
  const setTimer = dependencies.setTimer ?? defaultSetTimer;
  const clearTimer = dependencies.clearTimer ?? defaultClearTimer;
  const stateListeners = new Set<() => void>();
  let state: "default" | "running" = "default";
  let generation = 0;
  let active: ActivePlayback | null = null;

  trace.record("engine_create", { channel: "inner-audio", state });

  function setState(next: "default" | "running"): void {
    if (state === next) return;
    state = next;
    for (const listener of stateListeners) listener();
  }

  function nextGeneration(): number {
    generation += 1;
    return generation;
  }

  function clearVoiceTimers(voice: Voice): void {
    if (voice.startTimer !== null) {
      clearTimer(voice.startTimer);
      voice.startTimer = null;
    }
    if (voice.stopTimer !== null) {
      clearTimer(voice.stopTimer);
      voice.stopTimer = null;
    }
  }

  function destroyVoice(voice: Voice): void {
    if (voice.finished) return;
    voice.finished = true;
    clearVoiceTimers(voice);
    try { voice.context.stop(); } catch { /* A voice that already ended may reject stop. */ }
    try { voice.context.destroy(); } catch { /* Duplicate destroy is harmless. */ }
  }

  function teardown(playback: ActivePlayback): void {
    const voices = playback.voices.splice(0);
    for (const voice of voices) destroyVoice(voice);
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
    const cancelledGeneration = nextGeneration();
    trace.record("cancel", { generation: cancelledGeneration, hadActive: active !== null });
    if (!active) return;
    const playback = active;
    active = null;
    teardown(playback);
    finish(playback, "cancelled");
  }

  function finalizeVoice(playback: ActivePlayback, voice: Voice, reason: "ended" | "deadline"): void {
    if (voice.finished) return;
    voice.finished = true;
    clearVoiceTimers(voice);
    try { voice.context.destroy(); } catch { /* Already destroyed by the platform. */ }
    if (obsolete(playback) || playback.settled) return;
    playback.remaining -= 1;
    trace.record("voice_finalized", { reason, remaining: playback.remaining });
    if (playback.remaining === 0) {
      trace.record("inner_engine_complete");
      active = null;
      finish(playback, "completed");
    }
  }

  function failPlayback(playback: ActivePlayback, error: unknown): void {
    if (obsolete(playback)) {
      finish(playback, "cancelled");
      return;
    }
    trace.record("inner_engine_error", { error });
    teardown(playback);
    active = null;
    if (!playback.settled) {
      playback.settled = true;
      playback.reject(error);
    }
  }

  async function run(playback: ActivePlayback, plan: AudioPlanV1): Promise<void> {
    try {
      trace.record("run_start", { channel: "inner-audio", events: plan.events.length });
      const groupSizes = new Map<number, number>();
      for (const event of plan.events) {
        groupSizes.set(event.startMs, (groupSizes.get(event.startMs) ?? 0) + 1);
      }
      const loaded = await Promise.all(plan.events.map(async (event) => {
        const sample = await dependencies.sampleCache.load(event.midi);
        return { event, sample, groupSize: groupSizes.get(event.startMs) ?? 1 };
      }));
      trace.record("loaded", {
        samples: loaded.map((item) => ({
          midi: item.event.midi,
          root: item.sample.rootMidi,
          shift: item.sample.shift,
          bytes: item.sample.data.byteLength,
          src: resolveInnerAudioSrc(item.sample.localPath),
        })),
      });
      if (obsolete(playback)) {
        trace.record("run_obsolete_after_load", { generation: playback.generation });
        finish(playback, "cancelled");
        return;
      }
      if (loaded.length === 0) {
        active = null;
        finish(playback, "completed");
        return;
      }

      playback.remaining = loaded.length;
      for (const value of loaded) {
        const { event, sample } = value;
        const context = dependencies.createAudio({ useWebAudioImplement: true });
        const rate = playbackRateForTuning(sample.shift, sample.tuningCents ?? 0);
        const gain = event.velocity / Math.sqrt(value.groupSize);
        const src = resolveInnerAudioSrc(sample.localPath);
        const voice: Voice = { context, startTimer: null, stopTimer: null, finished: false };
        playback.voices.push(voice);

        context.onCanplay(() => trace.record("voice_canplay", { midi: event.midi }));
        context.onPlay(() => trace.record("voice_play", { midi: event.midi }));
        context.onEnded(() => {
          trace.record("voice_ended", { midi: event.midi });
          finalizeVoice(playback, voice, "ended");
        });
        context.onError((error) => {
          trace.record("voice_error", {
            midi: event.midi,
            errCode: error?.errCode,
            errMsg: error?.errMsg,
          });
          failPlayback(playback, new Error(
            `inner-audio-error:${error?.errCode ?? "unknown"}:${error?.errMsg ?? "unknown"}`,
          ));
        });

        context.src = src;
        context.autoplay = false;
        context.obeyMuteSwitch = false;
        context.volume = Math.min(1, Math.max(0, gain));
        context.playbackRate = rate;

        const startDelay = Math.max(0, event.startMs);
        const stopDelay = Math.max(startDelay, event.startMs + event.durationMs + RELEASE_TAIL_MS);
        trace.record("schedule", {
          midi: event.midi,
          startMs: startDelay,
          stopMs: stopDelay,
          rate: Number(rate.toFixed(4)),
          gain: Number(gain.toFixed(3)),
          src,
        });

        voice.startTimer = setTimer(() => {
          if (voice.finished || obsolete(playback)) return;
          try {
            context.play();
          } catch (error) {
            failPlayback(playback, error);
          }
        }, startDelay);
        voice.stopTimer = setTimer(() => {
          if (voice.finished || obsolete(playback)) return;
          trace.record("voice_release_deadline", { midi: event.midi });
          try { context.stop(); } catch { /* The sample may have ended naturally. */ }
          finalizeVoice(playback, voice, "deadline");
        }, stopDelay);
      }
    } catch (error) {
      failPlayback(playback, error);
    }
  }

  return {
    async resumeFromUserGesture() {
      trace.record("resume_request", { state });
      if (state !== "running") {
        setState("running");
        trace.record("resume_settled", { state });
      } else {
        trace.record("resume_skipped_running");
      }
    },
    play(plan: AudioPlanV1) {
      trace.record("play_called", { events: plan.events.length, state });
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
        voices: [],
        remaining: plan.events.length,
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
      return state;
    },
    subscribeState(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
  };
}
