import { useCallback, useEffect, useReducer, useRef } from "react";
import type { AudioPlanV1 } from "../audio/types";
import type { AudioEngine } from "../audio/audio-engine";
import type { MajorDegree, MidiRange } from "../domain/music";
import { buildScaleDegreeFeedback } from "../features/scale-degree/feedback";
import type { ScaleDegreeConfig, ScaleDegreeGenerator } from "../features/scale-degree/model";
import type { GoldenEarDb } from "../storage/db";
import { createTrainingState, trainingReducer, type TrainingAction } from "./reducer";
import type { QuestionV1, SessionV1 } from "./types";

type Deps = { audio: AudioEngine; db: GoldenEarDb; generator: ScaleDegreeGenerator; now: () => number; session: SessionV1; questionCount: ScaleDegreeConfig["questionCount"]; playableRange: MidiRange };
function snapshot(question: ReturnType<ScaleDegreeGenerator["next"]>, session: SessionV1): QuestionV1 { return { schemaVersion: 1, id: question.id, exerciseKind: "scale-degree", generatorVersion: session.normalizedConfig.generatorVersion, configFingerprintPayload: session.normalizedConfig, cuePlan: question.cuePlan, promptPlan: question.promptPlan, correctAnswer: String(question.correctAnswer), musicMetadata: { tonicPitchClass: question.tonicPitchClass, targetMidi: question.targetMidi, questionRange: [question.questionRange.minMidi, question.questionRange.maxMidi] } }; }
function combinedPlan(question: QuestionV1): AudioPlanV1 { return { ...question.promptPlan, events: [...(question.cuePlan?.events ?? []), ...question.promptPlan.events] }; }

export function useTrainingSession(deps: Deps) {
  const [state, dispatch] = useReducer(trainingReducer, undefined, () => createTrainingState(deps.session, deps.questionCount));
  const stateRef = useRef(state); stateRef.current = state;
  const created = useRef(false);
  const creation = useRef<Promise<void> | null>(null);
  const starting = useRef(false);
  const recovering = useRef(false);
  const playing = useRef(false);
  const interrupting = useRef(false);
  const retrying = useRef(false);
  const completing = useRef(false);
  const exiting = useRef(false);
  const persistence = useRef<{ attempt: NonNullable<typeof state.pendingAttempt>; promise: Promise<void> } | null>(null);
  const mounted = useRef(true);
  const lifecycleGeneration = useRef(0);
  const playbackGeneration = useRef(0);
  const lastInterruption = useRef(-1);
  const isCurrent = useCallback((generation: number) => (
    mounted.current && lifecycleGeneration.current === generation
  ), []);
  const transition = useCallback((action: TrainingAction) => {
    if (!mounted.current) return stateRef.current;
    const next = trainingReducer(stateRef.current, action);
    stateRef.current = next;
    dispatch(action);
    return next;
  }, []);
  const save = useCallback(async (attempt: NonNullable<typeof state.pendingAttempt>) => {
    const lifecycle = lifecycleGeneration.current;
    if (!isCurrent(lifecycle) || exiting.current) return;
    const operation = {
      attempt,
      promise: (async () => {
        try {
          await deps.db.saveAttempt(attempt);
          if (isCurrent(lifecycle)) transition({ type: "PERSISTED" });
        } catch {
          if (isCurrent(lifecycle)) transition({ type: "PERSIST_FAILED" });
        }
      })(),
    };
    persistence.current = operation;
    try {
      await operation.promise;
    } finally {
      if (persistence.current === operation) persistence.current = null;
    }
  }, [deps.db, isCurrent, transition]);
  const interrupt = useCallback(async (alreadyCancelled = false) => {
    if (!mounted.current || exiting.current || interrupting.current) return;
    const current = stateRef.current;
    if (current.phase === "completed" || (current.audioRecoveryRequired && lastInterruption.current === playbackGeneration.current)) return;
    const lifecycle = lifecycleGeneration.current;
    interrupting.current = true;
    // Retire the in-flight playback before cancellation can settle its promise.
    lastInterruption.current = ++playbackGeneration.current;
    playing.current = false;
    if (!alreadyCancelled) deps.audio.cancel();
    const next = transition({ type: "AUDIO_INTERRUPTED" });
    try {
      if (next.pendingAttempt && !current.pendingAttempt) await save(next.pendingAttempt);
    } finally {
      if (isCurrent(lifecycle)) interrupting.current = false;
    }
  }, [deps.audio, isCurrent, save, transition]);
  const playQuestion = useCallback(async () => {
    const lifecycle = lifecycleGeneration.current;
    if (!isCurrent(lifecycle) || exiting.current || playing.current || stateRef.current.phase === "completed") return;
    if (deps.audio.currentState() !== "running") {
      if (stateRef.current.question === null) transition({ type: "AUDIO_BLOCKED" });
      else await interrupt();
      return;
    }
    const question = snapshot(deps.generator.next(), deps.session);
    transition({ type: "QUESTION_READY", question });
    const playback = ++playbackGeneration.current;
    playing.current = true;
    try {
      const result = await deps.audio.play(combinedPlan(question));
      if (!isCurrent(lifecycle) || playbackGeneration.current !== playback) return;
      if (result === "completed" && stateRef.current.phase === "playing" && stateRef.current.question?.id === question.id) {
        transition({ type: "PLAYBACK_COMPLETED", now: deps.now() });
      }
    } catch (error) {
      if (!isCurrent(lifecycle) || playbackGeneration.current !== playback) return;
      if (document.hidden || deps.audio.currentState() !== "running") {
        await interrupt();
        return;
      }
      transition({ type: "PLAYBACK_FAILED" });
      throw error;
    } finally {
      if (isCurrent(lifecycle) && playbackGeneration.current === playback) playing.current = false;
    }
  }, [deps, interrupt, isCurrent, transition]);
  useEffect(() => {
    mounted.current = true;
    const visibility = () => { if (document.hidden) void interrupt(); };
    document.addEventListener("visibilitychange", visibility);
    const unsubscribe = deps.audio.subscribeState(() => {
      if (deps.audio.currentState() !== "running") void interrupt();
    });
    return () => {
      mounted.current = false;
      lifecycleGeneration.current += 1;
      playbackGeneration.current += 1;
      starting.current = false;
      recovering.current = false;
      playing.current = false;
      interrupting.current = false;
      retrying.current = false;
      completing.current = false;
      exiting.current = false;
      persistence.current = null;
      document.removeEventListener("visibilitychange", visibility);
      unsubscribe();
      deps.audio.cancel();
    };
  }, [deps.audio, interrupt]);
  const ensureSessionCreated = useCallback(async () => {
    if (created.current) return;
    if (!creation.current) {
      const operation = deps.db.createSession(deps.session).then(() => {
        // Persistence truth survives retirement of the UI continuation.
        created.current = true;
      }).finally(() => {
        if (creation.current === operation) creation.current = null;
      });
      creation.current = operation;
    }
    await creation.current;
  }, [deps.db, deps.session]);
  const start = useCallback(async () => {
    const lifecycle = lifecycleGeneration.current;
    if (!isCurrent(lifecycle) || exiting.current || starting.current || created.current || playing.current || stateRef.current.phase !== "preparing") return;
    starting.current = true;
    const preparation = ++playbackGeneration.current;
    try {
      if (deps.audio.currentState() !== "running") {
        await deps.audio.resumeFromUserGesture();
        if (!isCurrent(lifecycle) || playbackGeneration.current !== preparation || stateRef.current.phase !== "preparing") return;
      }
      await ensureSessionCreated();
      if (!isCurrent(lifecycle) || playbackGeneration.current !== preparation || stateRef.current.phase !== "preparing") return;
      await playQuestion();
    } finally {
      if (isCurrent(lifecycle)) starting.current = false;
    }
  }, [deps.audio, ensureSessionCreated, isCurrent, playQuestion]);
  const answer = useCallback(async (degree: MajorDegree) => { const question = stateRef.current.question; if (!mounted.current || exiting.current || playing.current || !question) throw new Error("answer-not-allowed"); const feedback = String(degree) === question.correctAnswer ? [] : buildScaleDegreeFeedback({ id: question.id, tonicPitchClass: question.musicMetadata.tonicPitchClass as number as never, correctAnswer: Number(question.correctAnswer) as MajorDegree, targetMidi: question.musicMetadata.targetMidi as number, questionRange: { minMidi: (question.musicMetadata.questionRange as number[])[0]!, maxMidi: (question.musicMetadata.questionRange as number[])[1]! }, cuePlan: question.cuePlan!, promptPlan: question.promptPlan }, degree, deps.playableRange); const next = transition({ type: "ANSWER", answer: String(degree), now: deps.now(), feedbackPlans: feedback }); if (next.pendingAttempt) await save(next.pendingAttempt); }, [deps.now, deps.playableRange, save, transition]);
  const replay = useCallback(async (kind: "cue" | "prompt") => {
    const lifecycle = lifecycleGeneration.current;
    const current = stateRef.current;
    const plan = kind === "cue" ? current.question?.cuePlan : current.question?.promptPlan;
    if (!isCurrent(lifecycle) || exiting.current || playing.current || current.phase !== "awaiting-answer" || !plan) throw new Error("replay-not-allowed");
    deps.audio.cancel();
    if (deps.audio.currentState() !== "running") {
      await interrupt(true);
      return;
    }
    const playback = ++playbackGeneration.current;
    playing.current = true;
    try {
      const result = await deps.audio.play(plan);
      if (!isCurrent(lifecycle) || playbackGeneration.current !== playback) return;
      if (result === "completed" && stateRef.current.phase === "awaiting-answer" && stateRef.current.question?.id === current.question?.id) {
        transition({ type: kind === "cue" ? "REPLAY_CUE" : "REPLAY_PROMPT" });
      }
    } catch (error) {
      if (!isCurrent(lifecycle) || playbackGeneration.current !== playback) return;
      if (document.hidden || deps.audio.currentState() !== "running") {
        await interrupt();
        return;
      }
      throw error;
    } finally {
      if (isCurrent(lifecycle) && playbackGeneration.current === playback) playing.current = false;
    }
  }, [deps.audio, interrupt, isCurrent, transition]);
  const replayCue = useCallback(() => replay("cue"), [replay]); const replayPrompt = useCallback(() => replay("prompt"), [replay]);
  const retryPersistence = useCallback(async () => {
    const lifecycle = lifecycleGeneration.current;
    const current = stateRef.current;
    if (!isCurrent(lifecycle) || exiting.current || current.phase !== "persistence-blocked" || !current.pendingAttempt) throw new Error("retry-not-allowed");
    if (retrying.current) throw new Error("persistence-in-progress");
    retrying.current = true;
    try {
      await save(current.pendingAttempt);
    } finally {
      if (isCurrent(lifecycle)) retrying.current = false;
    }
  }, [isCurrent, save]);
  const cancelPlayback = useCallback(() => {
    playbackGeneration.current += 1;
    playing.current = false;
    deps.audio.cancel();
  }, [deps.audio]);
  const next = useCallback(async () => {
    const lifecycle = lifecycleGeneration.current;
    const current = stateRef.current;
    if (!isCurrent(lifecycle) || exiting.current || current.phase !== "feedback") throw new Error("next-not-allowed");
    if (completing.current) throw new Error("completion-in-progress");
    const final = current.questionCount !== "unlimited" && current.includedCount >= current.questionCount;
    if (final) {
      completing.current = true;
      try {
        cancelPlayback();
        await deps.db.finishSession(deps.session.id, deps.now());
        if (isCurrent(lifecycle) && !exiting.current && stateRef.current.phase === "feedback") transition({ type: "NEXT" });
      } finally {
        if (isCurrent(lifecycle)) completing.current = false;
      }
      return;
    }
    cancelPlayback();
    transition({ type: "NEXT" });
    await playQuestion();
  }, [cancelPlayback, deps.db, deps.now, deps.session.id, isCurrent, playQuestion, transition]);
  const resumeAudioFromUserGesture = useCallback(async () => {
    if (recovering.current) throw new Error("recovery-in-progress");
    const lifecycle = lifecycleGeneration.current;
    if (!isCurrent(lifecycle) || exiting.current || completing.current || stateRef.current.phase !== "audio-blocked" || stateRef.current.pendingAttempt) throw new Error("resume-not-allowed");
    recovering.current = true;
    const playback = ++playbackGeneration.current;
    const current = stateRef.current;
    const final = current.questionCount !== "unlimited" && current.includedCount >= current.questionCount;
    if (final) completing.current = true;
    const canContinue = () => isCurrent(lifecycle) && playbackGeneration.current === playback && !exiting.current && stateRef.current.phase === "audio-blocked" && !stateRef.current.pendingAttempt;
    try {
      await deps.audio.resumeFromUserGesture();
      if (!canContinue() || deps.audio.currentState() !== "running") return;
      if (final) {
        await deps.db.finishSession(deps.session.id, deps.now());
        if (canContinue()) transition({ type: "AUDIO_RECOVERY_COMPLETED" });
      } else {
        await ensureSessionCreated();
        if (canContinue()) await playQuestion();
      }
    } finally {
      if (isCurrent(lifecycle)) {
        recovering.current = false;
        if (final) completing.current = false;
      }
    }
  }, [deps.audio, deps.db, deps.now, deps.session.id, ensureSessionCreated, isCurrent, playQuestion, transition]);
  const exit = useCallback(async () => {
    if (!mounted.current || stateRef.current.phase === "completed") return;
    if (completing.current) throw new Error("completion-in-progress");
    completing.current = true;
    exiting.current = true;
    const beforeExit = stateRef.current;
    const pendingCreation = creation.current;
    const pendingWrite = (beforeExit.phase === "persisting" || beforeExit.phase === "audio-blocked")
      && persistence.current?.attempt.id === beforeExit.pendingAttempt?.id ? persistence.current : null;
    // Preserve an initial write's continuation until its outcome is accounted for.
    // A retry from persistence-blocked still belongs to the retired lifecycle.
    let lifecycle = pendingWrite ? lifecycleGeneration.current : ++lifecycleGeneration.current;
    starting.current = false;
    recovering.current = false;
    interrupting.current = false;
    retrying.current = false;
    try {
      cancelPlayback();
      if (pendingCreation) {
        try {
          await pendingCreation;
        } catch {
          // Only exit reconciles a failed creation locally. Its start/recovery
          // caller still receives the original rejection from the same promise.
        }
        if (!isCurrent(lifecycle)) return;
      }
      if (pendingWrite) {
        await pendingWrite.promise;
        if (!isCurrent(lifecycle)) return;
        lifecycle = ++lifecycleGeneration.current;
      }
      const current = stateRef.current;
      const shouldFinish = created.current && current.phase !== "persistence-blocked" && (current.questionCount === "unlimited" || current.includedCount >= current.questionCount);
      if (shouldFinish) await deps.db.finishSession(deps.session.id, deps.now());
      if (isCurrent(lifecycle)) transition({ type: "EXIT" });
    } finally {
      if (isCurrent(lifecycle)) {
        completing.current = false;
        exiting.current = false;
      }
    }
  }, [cancelPlayback, deps.db, deps.now, deps.session.id, isCurrent, transition]);
  return { state, start, answer, replayCue, replayPrompt, next, resumeAudioFromUserGesture, retryPersistence, exit };
}
