import { playbackRateForTuning, type AudioPlanV1 } from "@goldear/core";

export type PlaybackResult = "completed" | "cancelled";
export type ObservableAudioState = "running" | "suspended" | "interrupted" | "closed";

type ScheduledNodePair = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  tornDown: boolean;
  completionConsumed: boolean;
};

type ActivePlayback = {
  generation: number;
  nodes: ScheduledNodePair[];
  settled: boolean;
  cancelled: boolean;
  promise: Promise<PlaybackResult>;
  resolve: (result: PlaybackResult) => void;
  reject: (error: unknown) => void;
};

export class AudioEngine {
  private readonly context: AudioContext;
  private readonly sampleProvider: {
    load(url: string): Promise<AudioBuffer>;
    resolveUrl(targetMidi: number): { url: string; rootMidi: number; shift: number; tuningCents?: number };
  };
  private generation = 0;
  private activePlayback: ActivePlayback | null = null;

  constructor(deps: {
    createContext?: () => AudioContext;
    sampleProvider: {
      load(url: string): Promise<AudioBuffer>;
      resolveUrl(targetMidi: number): { url: string; rootMidi: number; shift: number; tuningCents?: number };
    };
  }) {
    this.context = deps.createContext?.() ?? new AudioContext();
    this.sampleProvider = deps.sampleProvider;
  }

  currentState(): ObservableAudioState {
    return this.context.state as ObservableAudioState;
  }

  subscribeState(listener: () => void): () => void {
    const callback = () => listener();
    this.context.addEventListener("statechange", callback);
    return () => this.context.removeEventListener("statechange", callback);
  }

  async resumeFromUserGesture(): Promise<void> {
    if (this.context.state === "closed") {
      throw new Error("audio-context-closed");
    }
    if (this.context.state === "running") {
      return;
    }
    await this.context.resume();
  }

  play(plan: AudioPlanV1): Promise<PlaybackResult> {
    this.cancel();
    const generation = this.nextGeneration();
    const playback = this.createPlayback(generation);
    this.activePlayback = playback;
    void this.runPlayback(playback, plan);
    return playback.promise;
  }

  cancel(): void {
    this.nextGeneration();
    const playback = this.activePlayback;
    if (!playback) {
      return;
    }

    playback.cancelled = true;
    this.teardownPlaybackNodes(playback);
    this.finishPlayback(playback, "cancelled");
    if (this.activePlayback === playback) {
      this.activePlayback = null;
    }
  }

  async close(): Promise<void> {
    this.cancel();
    await this.context.close();
  }

  private nextGeneration(): number {
    this.generation += 1;
    return this.generation;
  }

  private createPlayback(generation: number): ActivePlayback {
    let resolvePromise!: (result: PlaybackResult) => void;
    let rejectPromise!: (error: unknown) => void;

    const promise = new Promise<PlaybackResult>((resolve, reject) => {
      resolvePromise = resolve;
      rejectPromise = reject;
    });

    return {
      generation,
      nodes: [],
      settled: false,
      cancelled: false,
      promise,
      resolve: resolvePromise,
      reject: rejectPromise,
    };
  }

  private async runPlayback(playback: ActivePlayback, plan: AudioPlanV1): Promise<void> {
    try {
      const groupSizes = this.groupSizesByStart(plan);
      const resolvedEvents = await Promise.all(
        plan.events.map(async (event) => {
          this.assertSchedulable();
          const resolvedSample = this.sampleProvider.resolveUrl(event.midi);
          const buffer = await this.sampleProvider.load(resolvedSample.url);
          return {
            event,
            groupSize: groupSizes.get(event.startMs) ?? 1,
            resolvedSample,
            buffer,
          };
        }),
      );

      if (this.isObsolete(playback)) {
        this.finishPlayback(playback, "cancelled");
        return;
      }

      if (resolvedEvents.length === 0) {
        this.finishPlayback(playback, "completed");
        return;
      }

      let remaining = resolvedEvents.length;
      for (const resolvedEvent of resolvedEvents) {
        this.assertSchedulable();

        if (this.isObsolete(playback)) {
          this.finishPlayback(playback, "cancelled");
          return;
        }

        const node = this.scheduleResolvedEvent(
          resolvedEvent.event,
          resolvedEvent.buffer,
          resolvedEvent.groupSize,
          resolvedEvent.resolvedSample.shift,
          resolvedEvent.resolvedSample.tuningCents ?? 0,
        );
        playback.nodes.push(node);
        node.source.onended = () => {
          this.teardownNode(node);
          if (node.completionConsumed) {
            return;
          }
          if (this.isObsolete(playback)) {
            return;
          }
          node.completionConsumed = true;
          remaining -= 1;
          if (remaining === 0) {
            this.finishPlayback(playback, "completed");
            if (this.activePlayback === playback) {
              this.activePlayback = null;
            }
          }
        };
      }
    } catch (error) {
      if (this.isObsolete(playback)) {
        this.finishPlayback(playback, "cancelled");
        return;
      }

      this.teardownPlaybackNodes(playback);
      playback.settled = true;
      playback.reject(error);
      if (this.activePlayback === playback) {
        this.activePlayback = null;
      }
    }
  }

  private groupSizesByStart(plan: AudioPlanV1): Map<number, number> {
    const counts = new Map<number, number>();
    for (const event of plan.events) {
      counts.set(event.startMs, (counts.get(event.startMs) ?? 0) + 1);
    }
    return counts;
  }

  private scheduleResolvedEvent(
    event: AudioPlanV1["events"][number],
    buffer: AudioBuffer,
    groupSize: number,
    shift: number,
    tuningCents: number,
  ): ScheduledNodePair {
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    const startTime = this.context.currentTime + event.startMs / 1000;
    const endTime = startTime + event.durationMs / 1000;
    const releaseEnd = endTime + 0.04;
    const normalizedGain = event.velocity * (1 / Math.sqrt(groupSize));

    source.buffer = buffer;
    source.playbackRate.value = playbackRateForTuning(shift, tuningCents);
    source.connect(gain);
    if ("destination" in this.context && this.context.destination) {
      gain.connect(this.context.destination);
    }

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(normalizedGain, startTime + 0.01);
    gain.gain.setValueAtTime(normalizedGain, endTime);
    gain.gain.linearRampToValueAtTime(0, releaseEnd);

    source.start(startTime);
    source.stop(releaseEnd);

    return { source, gain, tornDown: false, completionConsumed: false };
  }

  private teardownPlaybackNodes(playback: ActivePlayback): void {
    const nodes = playback.nodes.splice(0, playback.nodes.length);
    for (const node of nodes) {
      this.teardownNode(node);
    }
  }

  private teardownNode(node: ScheduledNodePair): void {
    if (node.tornDown) {
      return;
    }

    node.tornDown = true;
    node.source.onended = null;

    try {
      node.source.stop();
    } catch {
      // Best-effort teardown: a node may have already ended or been stopped.
    }
    try {
      node.source.disconnect();
    } catch {
      // Best-effort teardown: duplicate disconnects should not surface.
    }
    try {
      node.gain.disconnect();
    } catch {
      // Best-effort teardown: duplicate disconnects should not surface.
    }
  }

  private assertSchedulable(): void {
    if (this.context.state === "closed") {
      throw new Error("audio-context-closed");
    }
    if (this.context.state !== "running") {
      throw new Error("audio-context-blocked");
    }
  }

  private isObsolete(playback: ActivePlayback): boolean {
    return playback.cancelled || this.activePlayback !== playback || playback.generation !== this.generation;
  }

  private finishPlayback(playback: ActivePlayback, result: PlaybackResult): void {
    if (playback.settled) {
      return;
    }
    playback.settled = true;
    playback.resolve(result);
  }
}
