import { useState } from "react";

import {
  INTERVAL_IDS,
  INTERVAL_LABELS,
  validateIntervalConfig,
  type IntervalConfig as Config,
  type IntervalForm,
  type IntervalId,
} from "../features/interval/model";

const notes = Array.from({ length: 37 }, (_, i) => i + 48);
const PITCH_NAMES = ["C", "C♯/D♭", "D", "D♯/E♭", "E", "F", "F♯/G♭", "G", "G♯/A♭", "A", "A♯/B♭", "B"];
const FORM_LABELS: Readonly<Record<IntervalForm, string>> = {
  melodicAscending: "上行旋律",
  melodicDescending: "下行旋律",
  harmonic: "和声音程",
};
const INTERVAL_ERROR_LABELS: Readonly<Record<IntervalId, string>> = {
  P1: "纯一度",
  m2: "小二度",
  M2: "大二度",
  m3: "小三度",
  M3: "大三度",
  P4: "纯四度",
  TT: "三全音",
  P5: "纯五度",
  m6: "小六度",
  M6: "大六度",
  m7: "小七度",
  M7: "大七度",
  P8: "纯八度",
};

export const DEFAULT_INTERVAL_CONFIG: Config = {
  candidateSet: INTERVAL_IDS,
  forms: ["melodicAscending"],
  questionRange: { minMidi: 48, maxMidi: 84 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};

function toggleItem<T extends string>(items: readonly T[], item: T, checked: boolean): readonly T[] {
  return checked ? [...items, item] : items.filter((existing) => existing !== item);
}

export function IntervalConfig({
  initialConfig,
  onStart,
  busy = false,
}: {
  initialConfig: Config;
  onStart: (config: Config) => void;
  busy?: boolean;
}) {
  const [config, setConfig] = useState(initialConfig);
  const [error, setError] = useState("");

  const patch = (value: Partial<Config>) => {
    setConfig((current) => ({ ...current, ...value }));
    setError("");
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = validateIntervalConfig(config, { minMidi: 48, maxMidi: 84 });
    if (!result.ok) {
      setError(
        result.reason === "candidate-form-has-no-legal-pair"
          ? `当前音域无法生成${FORM_LABELS[result.form]}的${INTERVAL_ERROR_LABELS[result.candidate]}`
          : ({
              "select-at-least-two-candidates": "至少选择两个候选音程",
              "select-at-least-one-form": "至少选择一种播放形式",
              "invalid-question-range": "最低音不能高于最高音",
              "question-range-outside-playable-range": "音域必须位于C3至C6之间",
            }[result.reason] ?? "请检查训练配置"),
      );
      return;
    }

    onStart(config);
  }

  return (
    <section aria-labelledby="interval-config-title">
      <p className="eyebrow">音程 · 钢琴</p>
      <h1 id="interval-config-title">配置音程训练</h1>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>候选音程</legend>
          <p className="muted">至少选择两个</p>
          <div className="choice-grid">
            {INTERVAL_IDS.map((intervalId) => (
              <label className="choice" key={intervalId}>
                <input
                  type="checkbox"
                  checked={config.candidateSet.includes(intervalId)}
                  onChange={(event) =>
                    patch({ candidateSet: toggleItem(config.candidateSet, intervalId, event.target.checked) })
                  }
                />
                {INTERVAL_LABELS[intervalId]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>播放形式</legend>
          <div className="choices">
            {(Object.entries(FORM_LABELS) as [IntervalForm, string][]).map(([form, label]) => (
              <label className="choice" key={form}>
                <input
                  type="checkbox"
                  checked={config.forms.includes(form)}
                  onChange={(event) => patch({ forms: toggleItem(config.forms, form, event.target.checked) })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>目标音域</legend>
          <div className="range-row">
            {(["minMidi", "maxMidi"] as const).map((key) => (
              <label key={key}>
                {key === "minMidi" ? "最低音" : "最高音"}
                <select
                  value={config.questionRange[key]}
                  onChange={(event) =>
                    patch({
                      questionRange: {
                        ...config.questionRange,
                        [key]: Number(event.target.value),
                      },
                    })
                  }
                >
                  {notes.map((midi) => (
                    <option key={midi} value={midi}>
                      {PITCH_NAMES[midi % 12]}
                      {Math.floor(midi / 12) - 1}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>训练题数</legend>
          <div className="choices">
            {([10, 20, 50] as const).map((count) => (
              <label className="choice" key={count}>
                <input
                  type="radio"
                  name="count"
                  checked={config.questionCount === count}
                  onChange={() => patch({ questionCount: count })}
                />
                {`${count}题`}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}

        <button className="primary" type="submit" disabled={busy}>
          {busy ? "正在准备…" : "开始训练"}
        </button>
      </form>
    </section>
  );
}
