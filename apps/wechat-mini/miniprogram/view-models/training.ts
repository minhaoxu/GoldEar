import type {
  FeedbackPlanV1,
  TrainingExercise,
  TrainingState,
} from "../shared-generated/index.js";

export function buildStartFailureView(
  hasRuntime: boolean,
  phase: TrainingState["phase"],
) {
  return {
    showStartRetry: hasRuntime && phase === "preparing",
    showInitializationBack: !hasRuntime,
  };
}

const FEEDBACK_LABELS: Readonly<Record<FeedbackPlanV1["kind"], string>> = {
  "selected-answer": "播放你的答案",
  "correct-answer": "播放正确答案",
  alternating: "交替播放",
  "reference-and-correct": "播放主音与正确音级",
  "original-question": "播放原题",
};

export function buildTrainingView(state: TrainingState, exercise: TrainingExercise) {
  const attempt = state.phase === "feedback" ? state.pendingAttempt : null;
  const status = {
    preparing: "正在准备训练…",
    playing: "正在播放，请仔细听",
    "awaiting-answer": exercise.awaitingAnswerText,
    persisting: "正在保存答案…",
    feedback: "答案已保存",
    "audio-blocked": state.pendingAttempt
      ? "音频已中断，正在保存本题排除记录…"
      : "音频不可用，点按恢复后开始新题",
    "persistence-blocked": "保存失败，本题尚未计入统计",
    completed: "训练已结束，仅已保存的有效题目计入练习表现",
  }[state.phase];

  return {
    phase: state.phase,
    title: state.phase === "completed" ? "训练结束" : exercise.title,
    status,
    includedCount: state.includedCount,
    questionCount: state.questionCount,
    answers: state.phase === "awaiting-answer" ? exercise.answerOptions : [],
    showListening: state.phase === "playing",
    showReplay: state.phase === "awaiting-answer",
    showAudioRecovery: state.phase === "audio-blocked" && !state.pendingAttempt,
    showPersistenceRetry: state.phase === "persistence-blocked",
    showNext: state.phase === "feedback",
    nextLabel: state.includedCount >= state.questionCount ? "结束训练" : "下一题",
    promptReplayLabel: exercise.promptReplayLabel,
    cueReplayVisible: Boolean(state.question?.cuePlan),
    result: attempt ? (attempt.isCorrect ? "答对了" : "再听一听") : "",
    selectedAnswer: attempt?.userAnswer ? exercise.answerLabel(attempt.userAnswer) : "",
    correctAnswer: attempt ? exercise.answerLabel(attempt.question.correctAnswer) : "",
    feedback: attempt?.feedbackPlans.map((plan, index) => ({
      id: `${plan.kind}:${index}`,
      label: FEEDBACK_LABELS[plan.kind],
      note: plan.note ?? "",
      index,
    })) ?? [],
  };
}
