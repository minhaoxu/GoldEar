import type { AudioPlanV1 } from "../audio/types";
import type { AudioPort } from "../ports/audio";
import type { LifecyclePort } from "../ports/lifecycle";
import type { TrainingRepository } from "../ports/repository";
import type { TrainingExercise } from "./exercise";
import { createTrainingState, trainingReducer, type TrainingAction, type TrainingState } from "./reducer";
import type { AttemptV1, QuestionCount, QuestionV1, SessionV1 } from "./types";

type ControllerDependencies = Readonly<{
  audio: AudioPort;
  repository: TrainingRepository;
  lifecycle: LifecyclePort;
  exercise: TrainingExercise;
  now: () => number;
  session: SessionV1;
  questionCount: QuestionCount;
}>;

type PersistenceOperation = Readonly<{
  attempt: AttemptV1;
  promise: Promise<void>;
}>;

export interface TrainingSessionController {
  getState(): TrainingState;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  answer(selected: string): Promise<void>;
  replayCue(): Promise<void>;
  replayPrompt(): Promise<void>;
  next(): Promise<void>;
  retryPersistence(): Promise<void>;
  resumeAudioFromUserGesture(): Promise<void>;
  exit(): Promise<void>;
  dispose(): void;
}

function combinedPlan(question: QuestionV1): AudioPlanV1 {
  return {
    version: question.promptPlan.version,
    instrumentId: question.promptPlan.instrumentId,
    assetVersion: question.promptPlan.assetVersion,
    events: [
      ...(question.cuePlan?.events ?? []),
      ...question.promptPlan.events,
    ],
  };
}

class DefaultTrainingSessionController implements TrainingSessionController {
  private state: TrainingState;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribeAudio: () => void;
  private readonly unsubscribeHidden: () => void;
  private created = false;
  private creation: Promise<void> | null = null;
  private starting = false;
  private recovering = false;
  private playing = false;
  private interrupting = false;
  private retrying = false;
  private completing = false;
  private exiting = false;
  private persistence: PersistenceOperation | null = null;
  private disposed = false;
  private lifecycleGeneration = 0;
  private playbackGeneration = 0;
  private lastInterruption = -1;

  constructor(private readonly dependencies: ControllerDependencies) {
    this.state = createTrainingState(dependencies.session, dependencies.questionCount);
    this.unsubscribeAudio = dependencies.audio.subscribeState(() => {
      if (dependencies.audio.currentState() !== "running") void this.interrupt();
    });
    this.unsubscribeHidden = dependencies.lifecycle.subscribeHidden(() => {
      if (dependencies.lifecycle.isHidden()) void this.interrupt();
    });
  }

  getState(): TrainingState {
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private isCurrent(generation: number): boolean {
    return !this.disposed && this.lifecycleGeneration === generation;
  }

  private transition(action: TrainingAction): TrainingState {
    if (this.disposed) return this.state;
    const next = trainingReducer(this.state, action);
    if (next !== this.state) {
      this.state = next;
      for (const listener of this.listeners) listener();
    }
    return this.state;
  }

  private async save(attempt: AttemptV1): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    if (!this.isCurrent(lifecycle) || this.exiting) return;
    const operation: PersistenceOperation = {
      attempt,
      promise: (async () => {
        try {
          await this.dependencies.repository.saveAttempt(attempt);
          if (this.isCurrent(lifecycle)) this.transition({ type: "PERSISTED" });
        } catch {
          if (this.isCurrent(lifecycle)) this.transition({ type: "PERSIST_FAILED" });
        }
      })(),
    };
    this.persistence = operation;
    try {
      await operation.promise;
    } finally {
      if (this.persistence === operation) this.persistence = null;
    }
  }

  private async interrupt(alreadyCancelled = false): Promise<void> {
    if (this.disposed || this.exiting || this.interrupting) return;
    const current = this.state;
    if (current.phase === "completed"
      || (current.audioRecoveryRequired && this.lastInterruption === this.playbackGeneration)) return;
    const lifecycle = this.lifecycleGeneration;
    this.interrupting = true;
    this.lastInterruption = ++this.playbackGeneration;
    this.playing = false;
    if (!alreadyCancelled) this.dependencies.audio.cancel();
    const next = this.transition({ type: "AUDIO_INTERRUPTED" });
    try {
      if (next.pendingAttempt && !current.pendingAttempt) await this.save(next.pendingAttempt);
    } finally {
      if (this.isCurrent(lifecycle)) this.interrupting = false;
    }
  }

  private async playQuestion(): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    if (!this.isCurrent(lifecycle) || this.exiting || this.playing || this.state.phase === "completed") return;
    if (this.dependencies.audio.currentState() !== "running") {
      if (this.state.question === null) this.transition({ type: "AUDIO_BLOCKED" });
      else await this.interrupt();
      return;
    }
    const question = this.dependencies.exercise.nextQuestion(this.dependencies.session);
    this.transition({ type: "QUESTION_READY", question });
    const playback = ++this.playbackGeneration;
    this.playing = true;
    try {
      const result = await this.dependencies.audio.play(combinedPlan(question));
      if (!this.isCurrent(lifecycle) || this.playbackGeneration !== playback) return;
      if (result === "completed" && this.state.phase === "playing" && this.state.question?.id === question.id) {
        this.transition({ type: "PLAYBACK_COMPLETED", now: this.dependencies.now() });
      }
    } catch (error) {
      if (!this.isCurrent(lifecycle) || this.playbackGeneration !== playback) return;
      if (this.dependencies.lifecycle.isHidden() || this.dependencies.audio.currentState() !== "running") {
        await this.interrupt();
        return;
      }
      this.transition({ type: "PLAYBACK_FAILED" });
      throw error;
    } finally {
      if (this.isCurrent(lifecycle) && this.playbackGeneration === playback) this.playing = false;
    }
  }

  private async ensureSessionCreated(): Promise<void> {
    if (this.created) return;
    if (!this.creation) {
      const operation = this.dependencies.repository.createSession(this.dependencies.session)
        .then(() => {
          this.created = true;
        })
        .finally(() => {
          if (this.creation === operation) this.creation = null;
        });
      this.creation = operation;
    }
    await this.creation;
  }

  async start(): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    if (!this.isCurrent(lifecycle) || this.exiting || this.starting || this.created
      || this.playing || this.state.phase !== "preparing") return;
    this.starting = true;
    const preparation = ++this.playbackGeneration;
    try {
      if (this.dependencies.audio.currentState() !== "running") {
        await this.dependencies.audio.resumeFromUserGesture();
        if (!this.isCurrent(lifecycle) || this.playbackGeneration !== preparation
          || this.state.phase !== "preparing") return;
      }
      await this.ensureSessionCreated();
      if (!this.isCurrent(lifecycle) || this.playbackGeneration !== preparation
        || this.state.phase !== "preparing") return;
      await this.playQuestion();
    } finally {
      if (this.isCurrent(lifecycle)) this.starting = false;
    }
  }

  async answer(selected: string): Promise<void> {
    const question = this.state.question;
    if (this.disposed || this.exiting || this.playing || !question) throw new Error("answer-not-allowed");
    const feedback = selected === question.correctAnswer
      ? []
      : this.dependencies.exercise.buildFeedback(question, selected);
    const next = this.transition({
      type: "ANSWER",
      answer: selected,
      now: this.dependencies.now(),
      feedbackPlans: feedback,
    });
    if (next.pendingAttempt) await this.save(next.pendingAttempt);
  }

  private async replay(kind: "cue" | "prompt"): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    const current = this.state;
    const plan = kind === "cue" ? current.question?.cuePlan : current.question?.promptPlan;
    if (!this.isCurrent(lifecycle) || this.exiting || this.playing
      || current.phase !== "awaiting-answer" || !plan) throw new Error("replay-not-allowed");
    this.dependencies.audio.cancel();
    if (this.dependencies.audio.currentState() !== "running") {
      await this.interrupt(true);
      return;
    }
    const playback = ++this.playbackGeneration;
    this.playing = true;
    try {
      const result = await this.dependencies.audio.play(plan);
      if (!this.isCurrent(lifecycle) || this.playbackGeneration !== playback) return;
      if (result === "completed" && this.state.phase === "awaiting-answer"
        && this.state.question?.id === current.question?.id) {
        this.transition({ type: kind === "cue" ? "REPLAY_CUE" : "REPLAY_PROMPT" });
      }
    } catch (error) {
      if (!this.isCurrent(lifecycle) || this.playbackGeneration !== playback) return;
      if (this.dependencies.lifecycle.isHidden() || this.dependencies.audio.currentState() !== "running") {
        await this.interrupt();
        return;
      }
      throw error;
    } finally {
      if (this.isCurrent(lifecycle) && this.playbackGeneration === playback) this.playing = false;
    }
  }

  replayCue(): Promise<void> {
    return this.replay("cue");
  }

  replayPrompt(): Promise<void> {
    return this.replay("prompt");
  }

  async retryPersistence(): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    const current = this.state;
    if (!this.isCurrent(lifecycle) || this.exiting || current.phase !== "persistence-blocked"
      || !current.pendingAttempt) throw new Error("retry-not-allowed");
    if (this.retrying) throw new Error("persistence-in-progress");
    this.retrying = true;
    try {
      await this.save(current.pendingAttempt);
    } finally {
      if (this.isCurrent(lifecycle)) this.retrying = false;
    }
  }

  private cancelPlayback(): void {
    this.playbackGeneration += 1;
    this.playing = false;
    this.dependencies.audio.cancel();
  }

  async next(): Promise<void> {
    const lifecycle = this.lifecycleGeneration;
    const current = this.state;
    if (!this.isCurrent(lifecycle) || this.exiting || current.phase !== "feedback") {
      throw new Error("next-not-allowed");
    }
    if (this.completing) throw new Error("completion-in-progress");
    const final = current.includedCount >= current.questionCount;
    if (final) {
      this.completing = true;
      try {
        this.cancelPlayback();
        await this.dependencies.repository.finishSession(this.dependencies.session.id, this.dependencies.now());
        if (this.isCurrent(lifecycle) && !this.exiting && this.state.phase === "feedback") {
          this.transition({ type: "NEXT" });
        }
      } finally {
        if (this.isCurrent(lifecycle)) this.completing = false;
      }
      return;
    }
    this.cancelPlayback();
    this.transition({ type: "NEXT" });
    await this.playQuestion();
  }

  async resumeAudioFromUserGesture(): Promise<void> {
    if (this.recovering) throw new Error("recovery-in-progress");
    const lifecycle = this.lifecycleGeneration;
    if (!this.isCurrent(lifecycle) || this.exiting || this.completing
      || this.state.phase !== "audio-blocked" || this.state.pendingAttempt) {
      throw new Error("resume-not-allowed");
    }
    this.recovering = true;
    const playback = ++this.playbackGeneration;
    const current = this.state;
    const final = current.includedCount >= current.questionCount;
    if (final) this.completing = true;
    const canContinue = () => this.isCurrent(lifecycle)
      && this.playbackGeneration === playback
      && !this.exiting
      && this.state.phase === "audio-blocked"
      && !this.state.pendingAttempt;
    try {
      await this.dependencies.audio.resumeFromUserGesture();
      if (!canContinue() || this.dependencies.audio.currentState() !== "running") return;
      if (final) {
        await this.dependencies.repository.finishSession(this.dependencies.session.id, this.dependencies.now());
        if (canContinue()) this.transition({ type: "AUDIO_RECOVERY_COMPLETED" });
      } else {
        await this.ensureSessionCreated();
        if (canContinue()) await this.playQuestion();
      }
    } finally {
      if (this.isCurrent(lifecycle)) {
        this.recovering = false;
        if (final) this.completing = false;
      }
    }
  }

  async exit(): Promise<void> {
    if (this.disposed || this.state.phase === "completed") return;
    if (this.completing) throw new Error("completion-in-progress");
    this.completing = true;
    this.exiting = true;
    const beforeExit = this.state;
    const pendingCreation = this.creation;
    const pendingWrite = (beforeExit.phase === "persisting" || beforeExit.phase === "audio-blocked")
      && this.persistence?.attempt.id === beforeExit.pendingAttempt?.id
      ? this.persistence
      : null;
    let lifecycle = pendingWrite ? this.lifecycleGeneration : ++this.lifecycleGeneration;
    this.starting = false;
    this.recovering = false;
    this.interrupting = false;
    this.retrying = false;
    try {
      this.cancelPlayback();
      if (pendingCreation) {
        try {
          await pendingCreation;
        } catch {
          // Exit reconciles the failed creation locally; the original caller retains its rejection.
        }
        if (!this.isCurrent(lifecycle)) return;
      }
      if (pendingWrite) {
        await pendingWrite.promise;
        if (!this.isCurrent(lifecycle)) return;
        lifecycle = ++this.lifecycleGeneration;
      }
      const current = this.state;
      const shouldFinish = this.created
        && current.phase !== "persistence-blocked"
        && current.includedCount >= current.questionCount;
      if (shouldFinish) {
        await this.dependencies.repository.finishSession(this.dependencies.session.id, this.dependencies.now());
      }
      if (this.isCurrent(lifecycle)) this.transition({ type: "EXIT" });
    } finally {
      if (this.isCurrent(lifecycle)) {
        this.completing = false;
        this.exiting = false;
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.lifecycleGeneration += 1;
    this.playbackGeneration += 1;
    this.starting = false;
    this.recovering = false;
    this.playing = false;
    this.interrupting = false;
    this.retrying = false;
    this.completing = false;
    this.exiting = false;
    this.persistence = null;
    this.unsubscribeHidden();
    this.unsubscribeAudio();
    this.dependencies.audio.cancel();
    this.listeners.clear();
  }
}

export function createTrainingSessionController(
  dependencies: ControllerDependencies,
): TrainingSessionController {
  return new DefaultTrainingSessionController(dependencies);
}
