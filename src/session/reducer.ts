import type { FeedbackPlanV1 } from "../audio/types";
import type { AttemptV1, QuestionV1, SessionV1 } from "./types";

export type TrainingPhase = "preparing" | "playing" | "awaiting-answer" | "persisting" | "feedback" | "audio-blocked" | "persistence-blocked" | "completed";
export type TrainingState = Readonly<{ phase: TrainingPhase; session: SessionV1; questionCount: number | "unlimited"; includedCount: number; question: QuestionV1 | null; responseStartedAt: number | null; cueReplayCount: number; promptReplayCount: number; pendingAttempt: AttemptV1 | null; audioRecoveryRequired: boolean }>;
export type TrainingAction =
  | { type: "QUESTION_READY"; question: QuestionV1 }
  | { type: "PLAYBACK_COMPLETED"; now: number }
  | { type: "PLAYBACK_FAILED" }
  | { type: "REPLAY_CUE" } | { type: "REPLAY_PROMPT" }
  | { type: "ANSWER"; answer: string; now: number; feedbackPlans: readonly FeedbackPlanV1[] }
  | { type: "AUDIO_INTERRUPTED" } | { type: "AUDIO_BLOCKED" } | { type: "PERSISTED" } | { type: "PERSIST_FAILED" }
  | { type: "AUDIO_RECOVERY_COMPLETED" } | { type: "NEXT" } | { type: "EXIT" };

export function createTrainingState(session: SessionV1, questionCount: TrainingState["questionCount"]): TrainingState {
  return { phase: "preparing", session, questionCount, includedCount: 0, question: null, responseStartedAt: null, cueReplayCount: 0, promptReplayCount: 0, pendingAttempt: null, audioRecoveryRequired: false };
}
function attempt(state: TrainingState, values: Pick<AttemptV1, "inclusion" | "excludedReason" | "userAnswer" | "isCorrect" | "responseMs" | "answeredAt" | "feedbackPlans">): AttemptV1 {
  if (!state.question) throw new Error("question-required");
  return { schemaVersion: 1, id: `attempt:${state.question.id}`, sessionId: state.session.id, configFingerprint: state.session.configFingerprint, question: state.question, cueReplayCount: state.cueReplayCount, promptReplayCount: state.promptReplayCount, ...values };
}
export function trainingReducer(state: TrainingState, action: TrainingAction): TrainingState {
  switch (action.type) {
    case "QUESTION_READY": return { ...state, audioRecoveryRequired: false, phase: "playing", question: action.question, responseStartedAt: null, cueReplayCount: 0, promptReplayCount: 0, pendingAttempt: null };
    case "PLAYBACK_FAILED":
      if (state.phase !== "playing") return state;
      return { ...state, phase: "audio-blocked", audioRecoveryRequired: true, question: null, pendingAttempt: null, responseStartedAt: null };
    case "PLAYBACK_COMPLETED": if (state.phase !== "playing") throw new Error("playback-not-allowed"); return { ...state, phase: "awaiting-answer", responseStartedAt: action.now };
    case "REPLAY_CUE": if (state.phase !== "awaiting-answer") throw new Error("replay-not-allowed"); return { ...state, cueReplayCount: state.cueReplayCount + 1 };
    case "REPLAY_PROMPT": if (state.phase !== "awaiting-answer") throw new Error("replay-not-allowed"); return { ...state, promptReplayCount: state.promptReplayCount + 1 };
    case "ANSWER": {
      if (state.phase !== "awaiting-answer" || state.responseStartedAt === null) throw new Error("answer-not-allowed");
      const correct = action.answer === state.question?.correctAnswer;
      return { ...state, phase: "persisting", pendingAttempt: attempt(state, { inclusion: "included", excludedReason: null, userAnswer: action.answer, isCorrect: correct, responseMs: action.now - state.responseStartedAt, answeredAt: action.now, feedbackPlans: correct ? [] : action.feedbackPlans }) };
    }
    case "AUDIO_INTERRUPTED": {
      if (state.phase === "completed" || state.audioRecoveryRequired) return state;
      const blocked = { ...state, audioRecoveryRequired: true, responseStartedAt: null };
      // Feedback's attempt is already committed; only outstanding writes must survive.
      if (state.phase === "feedback" || !state.question) return { ...blocked, phase: "audio-blocked", question: null, pendingAttempt: null };
      if (state.pendingAttempt) return blocked;
      return { ...blocked, phase: "audio-blocked", pendingAttempt: attempt(state, { inclusion: "excluded", excludedReason: "audio-interrupted", userAnswer: null, isCorrect: null, responseMs: null, answeredAt: null, feedbackPlans: [] }) };
    }
    case "AUDIO_BLOCKED": return state.question === null ? { ...state, phase: "audio-blocked", audioRecoveryRequired: true, responseStartedAt: null } : state;
    case "PERSIST_FAILED": if (state.phase !== "persisting" && state.phase !== "audio-blocked") return state; return { ...state, phase: "persistence-blocked" };
    case "PERSISTED": {
      if (!state.pendingAttempt || (state.phase !== "persisting" && state.phase !== "persistence-blocked" && state.phase !== "audio-blocked")) return state;
      const includedCount = state.includedCount + (state.pendingAttempt?.inclusion === "included" ? 1 : 0);
      return state.pendingAttempt?.inclusion === "included" && !state.audioRecoveryRequired
        ? { ...state, phase: "feedback", includedCount }
        : { ...state, phase: "audio-blocked", includedCount, question: null, pendingAttempt: null, responseStartedAt: null };
    }
    case "AUDIO_RECOVERY_COMPLETED":
      if (state.phase !== "audio-blocked" || state.pendingAttempt || state.questionCount === "unlimited" || state.includedCount < state.questionCount) throw new Error("recovery-completion-not-allowed");
      return { ...state, phase: "completed", audioRecoveryRequired: false };
    case "NEXT": if (state.phase !== "feedback") throw new Error("next-not-allowed"); return state.questionCount !== "unlimited" && state.includedCount >= state.questionCount ? { ...state, phase: "completed" } : { ...state, phase: "preparing", question: null, pendingAttempt: null, responseStartedAt: null };
    case "EXIT": return { ...state, phase: "completed" };
  }
}
