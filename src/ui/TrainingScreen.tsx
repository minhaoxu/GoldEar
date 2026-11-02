import { useState } from "react";
import type { FeedbackPlanV1 } from "../audio/types";
import type { MajorDegree } from "../domain/music";
import type { useTrainingSession } from "../session/use-training-session";
const labels: Record<FeedbackPlanV1["kind"], string> = { "selected-answer": "播放你的答案", "correct-answer": "播放正确答案", "alternating": "交替播放", "reference-and-correct": "播放主音与正确音级", "original-question": "播放原题" };
export function TrainingScreen({ session, onFeedback, onExit, onHome, initialError = "" }: { session: ReturnType<typeof useTrainingSession>; onFeedback?: (plan: FeedbackPlanV1) => Promise<unknown>; onExit?: () => void; onHome?: () => void; initialError?: string }) {
  const { state } = session;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (operation: () => Promise<unknown>, allowCancel = false) => { if (busy && !allowCancel) return; setBusy(true); setError(""); try { await operation(); } catch { setError("操作未完成，请重试；未保存的答案不会计入统计。"); } finally { setBusy(false); } };
  const attempt = state.phase === "feedback" ? state.pendingAttempt : null;
  const status = { preparing: "正在准备训练…", playing: "正在播放，请仔细听", "awaiting-answer": "请选择你听到的音级", persisting: "正在保存答案…", feedback: "答案已保存", "audio-blocked": state.pendingAttempt ? "音频已中断，正在保存本题排除记录…" : "音频不可用，点按恢复后开始新题", "persistence-blocked": "保存失败，本题尚未计入统计", completed: "训练已结束，仅已保存的有效题目计入练习表现" }[state.phase];
  return <section aria-labelledby="training-title"><div className="training-top"><span>已保存有效题数：{state.includedCount}{state.questionCount === "unlimited" ? " · 不限" : ` / ${state.questionCount}`}</span><button onClick={() => { void run(async () => { await session.exit(); onExit?.(); }, true); }}>退出训练</button></div><h1 id="training-title">{state.phase === "completed" ? "训练结束" : "调内音级"}</h1><p role="status" aria-live="polite" className="training-status">{status}</p><div className={`training-body phase-${state.phase}`}>
    {state.phase === "preparing" && (error || initialError) && <button disabled={busy} onClick={() => void run(session.start)}>重试开始</button>}
    {state.phase === "playing" && <div className="listening" aria-hidden="true">♪</div>}
    {state.phase === "awaiting-answer" && <><div className="answer-grid">{state.session.normalizedConfig.candidateSet.map(degree => <button key={degree} disabled={busy} onClick={() => void run(() => session.answer(Number(degree) as MajorDegree))}>{degree}级</button>)}</div><div className="replay-row"><button disabled={busy} onClick={() => void run(session.replayCue)}>重播提示</button><button disabled={busy} onClick={() => void run(session.replayPrompt)}>重播目标音</button></div></>}
    {attempt && <><p className="feedback-result">{attempt.isCorrect ? "答对了" : "再听一听"}</p><p>你的答案：{attempt.userAnswer}级</p><p>正确答案：{attempt.question.correctAnswer}级</p><div className="feedback-controls">{attempt.feedbackPlans.map((plan, i) => <button key={i} disabled={busy || !onFeedback} onClick={() => void run(() => onFeedback!(plan))}>{labels[plan.kind]}</button>)}</div><button className="primary" onClick={() => void run(session.next, true)}>{state.questionCount !== "unlimited" && state.includedCount >= state.questionCount ? "结束训练" : "下一题"}</button></>}
    {state.phase === "audio-blocked" && <button className="primary" disabled={busy || !!state.pendingAttempt} onClick={() => void run(session.resumeAudioFromUserGesture)}>点按恢复音频</button>}
    {state.phase === "persistence-blocked" && <><button className="primary" disabled={busy} onClick={() => void run(session.retryPersistence)}>重试保存</button><button disabled>下一题</button></>}
    {state.phase === "completed" && onHome && <button className="primary" onClick={onHome}>返回训练首页</button>}
  </div>{(error || initialError) && <p role="alert" className="error">{error || initialError}</p>}</section>;
}
