import { useState } from "react";
import type { MajorDegree, PitchClass } from "../domain/music";
import { validateScaleDegreeConfig, type ScaleDegreeConfig as Config } from "../features/scale-degree/model";
export const PITCH_NAMES = ["C", "C♯/D♭", "D", "D♯/E♭", "E", "F", "F♯/G♭", "G", "G♯/A♭", "A", "A♯/B♭", "B"];
const notes = Array.from({ length: 37 }, (_, i) => i + 48);
export function ScaleDegreeConfig({ initialConfig, onStart, busy = false }: { initialConfig: Config; onStart: (config: Config) => void; busy?: boolean }) {
  const [config, setConfig] = useState(initialConfig);
  const [error, setError] = useState("");
  const patch = (value: Partial<Config>) => { setConfig(c => ({ ...c, ...value })); setError(""); };
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = validateScaleDegreeConfig(config, { minMidi: 48, maxMidi: 84 });
    if (!result.ok) {
      setError(result.candidate ? `当前音域无法生成${result.candidate}级音` : ({ "select-at-least-two-candidates": "请至少选择两个候选音级", "invalid-question-range": "最低音不能高于最高音", "question-range-outside-playable-range": "音域必须位于C3至C6之间", "hint-has-no-legal-anchor": "当前音域无法播放所选调性提示" }[result.reason] ?? "请检查训练配置"));
      return;
    }
    onStart(config);
  }
  return <section aria-labelledby="config-title"><p className="eyebrow">调内音级 · 钢琴</p><h1 id="config-title">配置训练</h1><form onSubmit={submit}><fieldset disabled={busy}><legend>主音</legend><label htmlFor="tonic">主音</label><select id="tonic" value={config.tonicPitchClass} onChange={e => patch({ tonicPitchClass: Number(e.target.value) as PitchClass })}>{PITCH_NAMES.map((name, i) => <option value={i} key={name}>{name}</option>)}</select></fieldset><fieldset disabled={busy}><legend>候选音级</legend><p className="muted">至少选择两个</p><div className="choice-grid">{([1,2,3,4,5,6,7] as MajorDegree[]).map(degree => <label className="choice" key={degree}><input type="checkbox" checked={config.candidateSet.includes(degree)} onChange={e => patch({ candidateSet: e.target.checked ? [...config.candidateSet, degree].sort() : config.candidateSet.filter(d => d !== degree) })}/>{degree}级</label>)}</div></fieldset><fieldset disabled={busy}><legend>调性提示</legend><div className="choices">{([['tonic','主音提示'],['scale','音阶提示'],['I-V-I','I–V–I提示']] as const).map(([value,label]) => <label className="choice" key={value}><input type="radio" name="hint" value={value} checked={config.hintKind === value} onChange={() => patch({ hintKind: value })}/>{label}</label>)}</div></fieldset><fieldset disabled={busy}><legend>目标音域</legend><div className="range-row">{([['minMidi','最低音'],['maxMidi','最高音']] as const).map(([key,label]) => <label key={key}>{label}<select value={config.questionRange[key]} onChange={e => patch({ questionRange: { ...config.questionRange, [key]: Number(e.target.value) } })}>{notes.map(midi => <option key={midi} value={midi}>{PITCH_NAMES[midi % 12]}{Math.floor(midi / 12) - 1}</option>)}</select></label>)}</div></fieldset><fieldset disabled={busy}><legend>训练题数</legend><div className="choices">{([10,20,50,'unlimited'] as const).map(count => <label className="choice" key={count}><input type="radio" name="count" checked={config.questionCount === count} onChange={() => patch({ questionCount: count })}/>{count === 'unlimited' ? '不限' : `${count}题`}</label>)}</div></fieldset>{error && <p role="alert" className="error">{error}</p>}<button className="primary" type="submit" disabled={busy}>{busy ? "正在准备…" : "开始训练"}</button></form></section>;
}
