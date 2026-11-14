import { useEffect, useRef, useState } from "react";
import type { FeedbackPlanV1 } from "../audio/types";
import type { TrainingExercise } from "../session/exercise";
import type { useTrainingSession } from "../session/use-training-session";

const labels: Record<FeedbackPlanV1["kind"], string> = {
  "selected-answer": "播放你的答案",
  "correct-answer": "播放正确答案",
  "alternating": "交替播放",
  "reference-and-correct": "播放主音与正确音级",
  "original-question": "播放原题",
};
type OperationKind = "action" | "feedback" | "advance" | "completion";
type OperationOwner = { kind: OperationKind; questionId: string | undefined };

export function TrainingScreen({ session, exercise, onFeedback, onExit, onHome, initialError = "" }: {
  session: ReturnType<typeof useTrainingSession>;
  exercise: TrainingExercise;
  onFeedback?: (plan: FeedbackPlanV1) => Promise<unknown>;
  onExit?: () => void;
  onHome?: () => void;
  initialError?: string;
}) {
  const { state } = session;
  const owner = useRef<OperationOwner | null>(null);
  const [operationKind, setOperationKind] = useState<OperationKind | null>(null);
  const [error, setError] = useState("");
  const busy = operationKind !== null;
  const completing = operationKind === "completion";

  useEffect(() => () => { owner.current = null; }, []);
  useEffect(() => {
    const current = owner.current;
    if (state.phase === "completed" || (current?.kind === "feedback"
      && (state.phase !== "feedback" || current.questionId !== state.question?.id))) {
      owner.current = null;
      setOperationKind(null);
    }
  }, [state.phase, state.question?.id]);

  async function run(operation: () => Promise<unknown>, kind: OperationKind = "action") {
    const current = owner.current;
    const replacesCurrent = kind === "completion" || (kind === "advance" && current?.kind === "feedback");
    if (state.phase === "completed" || (current
      && (!replacesCurrent || current.kind === "completion"))) return;
    // Completion may replace playback/action ownership. The session hook still
    // owns cancellation and persistence reconciliation; retired promises may
    // neither release this new lock nor publish their errors.
    const token: OperationOwner = { kind, questionId: state.question?.id };
    owner.current = token;
    setOperationKind(kind);
    setError("");
    try {
      await operation();
    } catch {
      if (owner.current === token) setError("操作未完成，请重试；未保存的答案不会计入统计。");
    } finally {
      if (owner.current === token) {
        owner.current = null;
        setOperationKind(null);
      }
    }
  }
  const attempt = state.phase === "feedback" ? state.pendingAttempt : null;
  const finalQuestion = state.includedCount >= state.questionCount;
  const status = {
    preparing: "正在准备训练…", playing: "正在播放，请仔细听",
    "awaiting-answer": exercise.awaitingAnswerText, persisting: "正在保存答案…",
    feedback: "答案已保存",
    "audio-blocked": state.pendingAttempt ? "音频已中断，正在保存本题排除记录…" : "音频不可用，点按恢复后开始新题",
    "persistence-blocked": "保存失败，本题尚未计入统计",
    completed: "训练已结束，仅已保存的有效题目计入练习表现",
  }[state.phase];

  return <section aria-labelledby="training-title">
    <div className="training-top">
      <span>已保存有效题数：{state.includedCount} / {state.questionCount}</span>
      <button disabled={completing || state.phase === "completed"} onClick={() => {
        void run(async () => { await session.exit(); onExit?.(); }, "completion");
      }}>退出训练</button>
    </div>
    <h1 id="training-title">{state.phase === "completed" ? "训练结束" : exercise.title}</h1>
    <p role="status" aria-live="polite" className="training-status">{status}</p>
    <div className={`training-body phase-${state.phase}`}>
      {state.phase === "preparing" && (error || initialError) && <button disabled={busy} onClick={() => void run(session.start)}>重试开始</button>}
      {state.phase === "playing" && <div className="listening" aria-hidden="true">♪</div>}
      {state.phase === "awaiting-answer" && <>
        <div className={`answer-grid${exercise.kind === "interval" ? " answer-grid-interval" : ""}`}>{exercise.answerOptions.map(option =>
          <button key={option.value} disabled={busy} onClick={() => void run(() => session.answer(option.value))}>{option.label}</button>)}</div>
        <div className="replay-row">
          {state.question?.cuePlan && <button disabled={busy} onClick={() => void run(session.replayCue)}>重播提示</button>}
          <button disabled={busy} onClick={() => void run(session.replayPrompt)}>{exercise.promptReplayLabel}</button>
        </div>
      </>}
      {attempt && <>
        <p className="feedback-result">{attempt.isCorrect ? "答对了" : "再听一听"}</p>
        <p>你的答案：{attempt.userAnswer ? exercise.answerLabel(attempt.userAnswer) : ""}</p>
        <p>正确答案：{exercise.answerLabel(attempt.question.correctAnswer)}</p>
        <div className="feedback-controls">{attempt.feedbackPlans.map((plan, i) =>
          <div className="feedback-control" key={i}>
            <button disabled={busy || !onFeedback} onClick={() => void run(() => onFeedback!(plan), "feedback")}>{labels[plan.kind]}</button>
            {plan.note && <p className="feedback-note">{plan.note}</p>}
          </div>)}</div>
        <button className="primary" disabled={completing} onClick={() => void run(session.next, finalQuestion ? "completion" : "advance")}>
          {finalQuestion ? "结束训练" : "下一题"}
        </button>
      </>}
      {state.phase === "audio-blocked" && <button className="primary" disabled={busy || !!state.pendingAttempt} onClick={() => void run(session.resumeAudioFromUserGesture)}>点按恢复音频</button>}
      {state.phase === "persistence-blocked" && <>
        <button className="primary" disabled={busy} onClick={() => void run(session.retryPersistence)}>重试保存</button><button disabled>下一题</button>
      </>}
      {state.phase === "completed" && onHome && <button className="primary" onClick={onHome}>返回训练首页</button>}
    </div>
    {(error || initialError) && <p role="alert" className="error">{error || initialError}</p>}
  </section>;
}
