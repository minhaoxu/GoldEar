import type { FingerprintSummary } from "../statistics/minimum-summary";
export function MinimumStats({ summary }: { summary: FingerprintSummary | null }) {
  return <section aria-labelledby="stats-title"><p className="eyebrow">调内音级</p><h1 id="stats-title">练习表现</h1><p className="muted">仅统计当前配置指纹完全相同的已保存有效题目。</p>{summary && summary.includedCount > 0 ? <div className="stats-card"><p>已保存有效题数：{summary.includedCount}</p><p>答对题数：{summary.correctCount}</p><p>相同配置正确率：{Math.round(summary.accuracy * 100)}%</p></div> : <p>尚无此配置的已保存练习记录</p>}</section>;
}
