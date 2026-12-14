import {
  INTERVAL_IDS,
  validateIntervalConfig,
  validateScaleDegreeConfig,
  type IntervalConfig,
  type IntervalForm,
  type IntervalId,
  type ScaleDegreeConfig,
} from "../shared-generated/index.js";

export const HOME_MODULES = [
  {
    number: "01",
    kind: "scale-degree",
    title: "调内音级",
    description: "在大调语境中辨认 1–7 级",
    action: "配置训练 →",
  },
  {
    number: "02",
    kind: "interval",
    title: "音程",
    description: "辨认两音之间的距离",
    action: "配置训练 →",
  },
] as const;

export const PITCH_NAMES = ["C", "C♯/D♭", "D", "D♯/E♭", "E", "F", "F♯/G♭", "G", "G♯/A♭", "A", "A♯/B♭", "B"] as const;
export const QUESTION_COUNTS = [10, 20, 50] as const;
export const MIDI_OPTIONS = Array.from({ length: 37 }, (_, index) => {
  const midi = index + 48;
  return { midi, label: `${PITCH_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}` };
});

export const INTERVAL_FORM_LABELS: Readonly<Record<IntervalForm, string>> = {
  melodicAscending: "上行旋律",
  melodicDescending: "下行旋律",
  harmonic: "和声音程",
};

const INTERVAL_ERROR_LABELS: Readonly<Record<IntervalId, string>> = {
  P1: "纯一度", m2: "小二度", M2: "大二度", m3: "小三度", M3: "大三度",
  P4: "纯四度", TT: "三全音", P5: "纯五度", m6: "小六度", M6: "大六度",
  m7: "小七度", M7: "大七度", P8: "纯八度",
};

export const DEFAULT_SCALE_DEGREE_CONFIG: ScaleDegreeConfig = {
  tonicPitchClass: 0,
  candidateSet: [1, 2, 3, 4, 5, 6, 7],
  hintKind: "tonic",
  questionRange: { minMidi: 48, maxMidi: 84 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};

export const DEFAULT_INTERVAL_CONFIG: IntervalConfig = {
  candidateSet: INTERVAL_IDS,
  forms: ["melodicAscending"],
  questionRange: { minMidi: 48, maxMidi: 84 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};

export function scaleDegreeValidationMessage(config: ScaleDegreeConfig): string {
  const result = validateScaleDegreeConfig(config, { minMidi: 48, maxMidi: 84 });
  if (result.ok) return "";
  if (result.reason === "candidate-has-no-legal-target") return `当前音域无法生成${result.candidate}级音`;
  return {
    "select-at-least-two-candidates": "请至少选择两个候选音级",
    "invalid-question-range": "最低音不能高于最高音",
    "question-range-outside-playable-range": "音域必须位于C3至C6之间",
    "hint-has-no-legal-anchor": "当前音域无法播放所选调性提示",
  }[result.reason] ?? "请检查训练配置";
}

export function intervalValidationMessage(config: IntervalConfig): string {
  const result = validateIntervalConfig(config, { minMidi: 48, maxMidi: 84 });
  if (result.ok) return "";
  if (result.reason === "candidate-form-has-no-legal-pair") {
    return `当前音域无法生成${INTERVAL_FORM_LABELS[result.form]}的${INTERVAL_ERROR_LABELS[result.candidate]}`;
  }
  return {
    "select-at-least-two-candidates": "至少选择两个候选音程",
    "select-at-least-one-form": "至少选择一种播放形式",
    "invalid-question-range": "最低音不能高于最高音",
    "question-range-outside-playable-range": "音域必须位于C3至C6之间",
  }[result.reason] ?? "请检查训练配置";
}
