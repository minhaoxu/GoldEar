import type { AudioPlanV1 } from "../audio/types";

export type AudioPlaybackResult = "completed" | "cancelled";

export interface AudioPort {
  resumeFromUserGesture(): Promise<void>;
  play(plan: AudioPlanV1): Promise<AudioPlaybackResult>;
  cancel(): void;
  currentState(): string;
  subscribeState(listener: () => void): () => void;
}
