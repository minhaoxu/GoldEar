import { useCallback, useEffect, useReducer, useRef } from "react";
import type { AudioEngine } from "../audio/audio-engine";
import type { MajorDegree, MidiRange } from "../domain/music";
import { buildScaleDegreeFeedback } from "../features/scale-degree/feedback";
import type { ScaleDegreeConfig, ScaleDegreeGenerator } from "../features/scale-degree/model";
import type { GoldenEarDb } from "../storage/db";
import { createTrainingState, trainingReducer } from "./reducer";
import type { QuestionV1, SessionV1 } from "./types";

type Deps = { audio: AudioEngine; db: GoldenEarDb; generator: ScaleDegreeGenerator; now: () => number; session: SessionV1; questionCount: ScaleDegreeConfig["questionCount"]; playableRange: MidiRange };
function snapshot(question: ReturnType<ScaleDegreeGenerator["next"]>, session: SessionV1): QuestionV1 { return { schemaVersion: 1, id: question.id, exerciseKind: "scale-degree", generatorVersion: session.normalizedConfig.generatorVersion, configFingerprintPayload: session.normalizedConfig, cuePlan: question.cuePlan, promptPlan: question.promptPlan, correctAnswer: String(question.correctAnswer), musicMetadata: { tonicPitchClass: question.tonicPitchClass, targetMidi: question.targetMidi, questionRange: [question.questionRange.minMidi, question.questionRange.maxMidi] } }; }
export function useTrainingSession(deps: Deps) {
  const [state, dispatch] = useReducer(trainingReducer, undefined, () => createTrainingState(deps.session, deps.questionCount));
  const stateRef = useRef(state); stateRef.current = state;
  const save = useCallback(async (pending: NonNullable<typeof state.pendingAttempt>) => { try { await deps.db.saveAttempt(pending); dispatch({ type: "PERSISTED" }); } catch { dispatch({ type: "PERSIST_FAILED" }); } }, [deps.db]);
  const interrupt = useCallback(async () => { const current = stateRef.current; if (!current.question || current.pendingAttempt || current.phase === "feedback") return; deps.audio.cancel(); dispatch({ type: "AUDIO_INTERRUPTED" }); }, [deps.audio]);
  useEffect(() => { if ((state.phase === "persisting" || state.phase === "audio-blocked") && state.pendingAttempt) void save(state.pendingAttempt); }, [save, state.pendingAttempt, state.phase]);
  useEffect(() => { const visibility = () => { if (document.hidden) void interrupt(); }; document.addEventListener("visibilitychange", visibility); const unsubscribe = deps.audio.subscribeState(() => { if (deps.audio.currentState() !== "running") void interrupt(); }); return () => { document.removeEventListener("visibilitychange", visibility); unsubscribe(); }; }, [deps.audio, interrupt]);
  const start = useCallback(async () => { if (stateRef.current.phase === "completed") return; const question = snapshot(deps.generator.next(), deps.session); dispatch({ type: "QUESTION_READY", question }); try { const cue = question.cuePlan; if (cue) { const result = await deps.audio.play(cue); if (result !== "completed") return; } const result = await deps.audio.play(question.promptPlan); if (result === "completed") dispatch({ type: "PLAYBACK_COMPLETED", now: deps.now() }); } catch { await interrupt(); } }, [deps, interrupt]);
  const answer = useCallback(async (degree: MajorDegree) => { const question = stateRef.current.question; if (!question) throw new Error("answer-not-allowed"); const selected = degree; const feedback = String(selected) === question.correctAnswer ? [] : buildScaleDegreeFeedback({ id: question.id, tonicPitchClass: question.musicMetadata.tonicPitchClass as number as never, correctAnswer: Number(question.correctAnswer) as MajorDegree, targetMidi: question.musicMetadata.targetMidi as number, questionRange: { minMidi: (question.musicMetadata.questionRange as number[])[0]!, maxMidi: (question.musicMetadata.questionRange as number[])[1]! }, cuePlan: question.cuePlan!, promptPlan: question.promptPlan }, selected, deps.playableRange); dispatch({ type: "ANSWER", answer: String(selected), now: deps.now(), feedbackPlans: feedback }); }, [deps]);
  const replayCue = useCallback(async () => { if (stateRef.current.phase !== "awaiting-answer" || !stateRef.current.question?.cuePlan) throw new Error("replay-not-allowed"); deps.audio.cancel(); dispatch({ type: "REPLAY_CUE" }); await deps.audio.play(stateRef.current.question.cuePlan); }, [deps.audio]);
  const replayPrompt = useCallback(async () => { if (stateRef.current.phase !== "awaiting-answer" || !stateRef.current.question) throw new Error("replay-not-allowed"); deps.audio.cancel(); dispatch({ type: "REPLAY_PROMPT" }); await deps.audio.play(stateRef.current.question.promptPlan); }, [deps.audio]);
  const next = useCallback(async () => { dispatch({ type: "NEXT" }); await start(); }, [start]);
  const resumeAudioFromUserGesture = useCallback(async () => { if (stateRef.current.phase !== "audio-blocked" || stateRef.current.pendingAttempt) throw new Error("resume-not-allowed"); await deps.audio.resumeFromUserGesture(); await start(); }, [deps.audio, start]);
  const exit = useCallback(async () => { deps.audio.cancel(); dispatch({ type: "EXIT" }); }, [deps.audio]);
  return { state, start, answer, replayCue, replayPrompt, next, resumeAudioFromUserGesture, exit };
}
