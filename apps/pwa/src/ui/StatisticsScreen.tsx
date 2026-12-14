import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { ExerciseKind } from "../session/types";
import type { TrainingTypeStats } from "../statistics/recent-training";

export type StatisticsScreenProps = Readonly<{
  statsByKind: Readonly<Record<ExerciseKind, TrainingTypeStats>> | null;
  loading: boolean;
  resetting: boolean;
  error: string;
  onRetry: () => void;
  onReset: () => Promise<void>;
  onModalOpenChange: (open: boolean) => void;
}>;

const labels: Record<ExerciseKind, string> = {
  "scale-degree": "调内音级",
  interval: "音程",
};

const chart = {
  viewBox: "0 0 320 160",
  minX: 24,
  maxX: 304,
  minY: 20,
  maxY: 132,
};

function formatCompletionTime(completedAt: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(completedAt);
}

function formatPercent(score: number) {
  return `${Math.round(score * 100)}%`;
}

function pointX(index: number, total: number) {
  if (total <= 1) return (chart.minX + chart.maxX) / 2;
  return chart.minX + ((chart.maxX - chart.minX) * index) / (total - 1);
}

function pointY(score: number) {
  return chart.maxY - (chart.maxY - chart.minY) * score;
}

export function StatisticsScreen({
  statsByKind,
  loading,
  resetting,
  error,
  onRetry,
  onReset,
  onModalOpenChange,
}: StatisticsScreenProps) {
  const [selectedKind, setSelectedKind] = useState<ExerciseKind>("scale-degree");
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [submittingReset, setSubmittingReset] = useState(false);
  const resetOpener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const cancelReset = useRef<HTMLButtonElement>(null);
  const wasConfirmingReset = useRef(false);
  const selectedStats = statsByKind?.[selectedKind] ?? null;
  const points = selectedStats?.points ?? [];
  const totalPointCount = statsByKind == null
    ? 0
    : statsByKind["scale-degree"].points.length + statsByKind.interval.points.length;
  const chartPoints = points.map((point, index) => ({
    ...point,
    x: pointX(index, points.length),
    y: pointY(point.score),
  }));

  useEffect(() => {
    onModalOpenChange(confirmingReset);
  }, [confirmingReset, onModalOpenChange]);

  useEffect(() => () => {
    onModalOpenChange(false);
  }, [onModalOpenChange]);

  useEffect(() => {
    if (confirmingReset) {
      wasConfirmingReset.current = true;
      cancelReset.current?.focus();
      return;
    }
    if (wasConfirmingReset.current) {
      wasConfirmingReset.current = false;
      queueMicrotask(() => resetOpener.current?.focus());
    }
  }, [confirmingReset]);

  function closeResetDialog() {
    if (resetting || submittingReset) return;
    setConfirmingReset(false);
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeResetDialog();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.current?.contains(document.activeElement))) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.current?.contains(document.activeElement))) {
      event.preventDefault();
      first?.focus();
    }
  }

  async function handleReset() {
    if (submittingReset || resetting) return;
    setSubmittingReset(true);
    try {
      await onReset();
      setConfirmingReset(false);
    } catch {
      // Keep the confirmation open so app-level reset errors stay contextual.
    } finally {
      setSubmittingReset(false);
    }
  }

  return <section aria-labelledby="statistics-title">
    <div inert={confirmingReset ? true : undefined}>
      <p className="eyebrow">最近训练</p>
      <h1 id="statistics-title">练习表现</h1>
      <p className="muted">每种题型仅展示最近10次完整训练的得分趋势。</p>

      {loading && !statsByKind ? <p role="status" aria-live="polite">正在加载统计数据…</p> : null}

      {!loading && !statsByKind ? <>
        {error ? <p role="alert" className="error">{error}</p> : null}
        <button className="primary" onClick={onRetry}>重试读取统计</button>
      </> : null}

      {statsByKind ? <>
      <div className="statistics-selector" aria-label="练习题型">
        {(["scale-degree", "interval"] as const).map(kind => <button
          key={kind}
          type="button"
          className={`statistics-kind${selectedKind === kind ? " is-selected" : ""}`}
          aria-pressed={selectedKind === kind}
          onClick={() => setSelectedKind(kind)}
        >{labels[kind]}</button>)}
      </div>

      <div className="stats-card statistics-card">
        <div className="statistics-card-header">
          <div>
            <h2>{labels[selectedKind]}</h2>
            <p className="muted">已保存题数：{selectedStats?.savedAttemptCount ?? 0}</p>
          </div>
          <button
            ref={resetOpener}
            type="button"
            className="statistics-reset"
            onClick={() => setConfirmingReset(true)}
          >重置统计数据</button>
        </div>

        {error && !confirmingReset ? <p role="alert" className="error">{error}</p> : null}

        {selectedStats && points.length > 0 ? <>
          <svg
            className="statistics-chart"
            viewBox={chart.viewBox}
            role="img"
            aria-label={`${labels[selectedKind]}最近${points.length}次完整训练得分趋势`}
            data-point-count={points.length}
          >
            <line x1={chart.minX} y1={chart.maxY} x2={chart.maxX} y2={chart.maxY} className="statistics-axis" />
            <line x1={chart.minX} y1={chart.minY} x2={chart.minX} y2={chart.maxY} className="statistics-axis" />
            {chartPoints.length >= 2 ? <polyline
              className="statistics-line"
              fill="none"
              points={chartPoints.map(point => `${point.x},${point.y}`).join(" ")}
            /> : null}
            {chartPoints.map(point => <circle
              key={point.sessionId}
              className="statistics-point"
              cx={point.x}
              cy={point.y}
              r="5"
            />)}
          </svg>

          <ol className="statistics-list">
            {selectedStats.points.map(point => <li key={point.sessionId}>
              <time dateTime={new Date(point.completedAt).toISOString()}>
                {formatCompletionTime(point.completedAt)}
              </time>
              <span>{`${point.correctCount}/${point.questionCount} · ${formatPercent(point.score)}`}</span>
            </li>)}
          </ol>
        </> : <p>{totalPointCount === 0 ? "完成一次训练后将在这里看到趋势" : `最近还没有完成的${labels[selectedKind]}训练记录`}</p>}
      </div>
    </> : null}
    </div>

    {statsByKind && confirmingReset ? createPortal(<div
        className="statistics-dialog-backdrop"
        role="presentation"
        style={{ zIndex: 3 }}
      >
        <div
          ref={dialog}
          className="statistics-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="确认重置统计数据"
          onKeyDown={handleDialogKeyDown}
        >
          <h2>确认重置统计数据</h2>
          <p>此操作会删除全部题型的已保存训练统计，且无法恢复。</p>
          {error ? <p role="alert" className="error">{error}</p> : null}
          <div className="statistics-dialog-actions">
            <button
              ref={cancelReset}
              type="button"
              onClick={closeResetDialog}
              disabled={resetting || submittingReset}
            >取消</button>
            <button
              type="button"
              className="statistics-reset-confirm"
              onClick={() => { void handleReset(); }}
              disabled={resetting || submittingReset}
            >确认删除全部统计</button>
          </div>
        </div>
      </div>, document.body) : null}
  </section>;
}
