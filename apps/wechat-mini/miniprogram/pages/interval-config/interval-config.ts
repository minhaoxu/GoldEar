import {
  INTERVAL_IDS,
  INTERVAL_LABELS,
  type IntervalConfig,
  type IntervalForm,
  type IntervalId,
} from "../../shared-generated/index.js";
import {
  DEFAULT_INTERVAL_CONFIG,
  INTERVAL_FORM_LABELS,
  MIDI_OPTIONS,
  QUESTION_COUNTS,
  intervalValidationMessage,
} from "../../view-models/config";
import {
  getReadyWechatServices,
  getWechatServices,
  setPendingTraining,
  type WechatServices,
} from "../../runtime/services";
import { reportRuntimeFailure } from "../../platform/analytics/product-events";
import type { PageInstance, ValueEvent } from "../../types/page";

type IntervalData = {
  config: IntervalConfig;
  midiOptions: typeof MIDI_OPTIONS;
  questionCounts: typeof QUESTION_COUNTS;
  intervalOptions: Array<{ value: IntervalId; label: string; checked: boolean }>;
  formOptions: Array<{ value: IntervalForm; label: string; checked: boolean }>;
  minMidiIndex: number;
  maxMidiIndex: number;
  error: string;
  busy: boolean;
};

let services: WechatServices | null = null;

function cloneDefault(): IntervalConfig {
  return {
    ...DEFAULT_INTERVAL_CONFIG,
    candidateSet: Array.from(DEFAULT_INTERVAL_CONFIG.candidateSet),
    forms: Array.from(DEFAULT_INTERVAL_CONFIG.forms),
    questionRange: { ...DEFAULT_INTERVAL_CONFIG.questionRange },
  };
}

function viewFor(config: IntervalConfig) {
  return {
    config,
    intervalOptions: INTERVAL_IDS.map((value) => ({ value, label: INTERVAL_LABELS[value], checked: config.candidateSet.includes(value) })),
    formOptions: (Object.keys(INTERVAL_FORM_LABELS) as IntervalForm[]).map((value) => ({ value, label: INTERVAL_FORM_LABELS[value], checked: config.forms.includes(value) })),
    minMidiIndex: MIDI_OPTIONS.findIndex((option) => option.midi === config.questionRange.minMidi),
    maxMidiIndex: MIDI_OPTIONS.findIndex((option) => option.midi === config.questionRange.maxMidi),
  };
}

Page({
  data: {
    ...viewFor(cloneDefault()),
    midiOptions: MIDI_OPTIONS,
    questionCounts: QUESTION_COUNTS,
    error: "",
    busy: false,
  },
  async onLoad(this: PageInstance<IntervalData>) {
    try {
      services = await getWechatServices();
      const saved = services.preferences.loadLastConfig("interval") as IntervalConfig | null;
      const config = saved && intervalValidationMessage(saved) === "" ? saved : cloneDefault();
      this.setData(viewFor(config));
    } catch {
      this.setData({ error: "无法准备训练，请检查微信基础库和本地存储。" });
    }
  },
  changeIntervals(this: PageInstance<IntervalData>, event: ValueEvent<string[]>) {
    const candidateSet = event.detail.value.filter((value): value is IntervalId => INTERVAL_IDS.includes(value as IntervalId));
    const config = { ...this.data.config, candidateSet };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeForms(this: PageInstance<IntervalData>, event: ValueEvent<string[]>) {
    const forms = event.detail.value as IntervalForm[];
    const config = { ...this.data.config, forms };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeMinMidi(this: PageInstance<IntervalData>, event: ValueEvent) {
    const option = MIDI_OPTIONS[Number(event.detail.value)];
    if (!option) return;
    const config = { ...this.data.config, questionRange: { ...this.data.config.questionRange, minMidi: option.midi } };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeMaxMidi(this: PageInstance<IntervalData>, event: ValueEvent) {
    const option = MIDI_OPTIONS[Number(event.detail.value)];
    if (!option) return;
    const config = { ...this.data.config, questionRange: { ...this.data.config.questionRange, maxMidi: option.midi } };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeQuestionCount(this: PageInstance<IntervalData>, event: ValueEvent) {
    const config = { ...this.data.config, questionCount: Number(event.detail.value) as IntervalConfig["questionCount"] };
    this.setData({ ...viewFor(config), error: "" });
  },
  async startTraining(this: PageInstance<IntervalData>) {
    const error = intervalValidationMessage(this.data.config);
    if (error) {
      this.setData({ error });
      return;
    }
    const ready = services ?? getReadyWechatServices();
    if (!ready) {
      this.setData({ error: "正在准备音频和本地存储，请稍后重试。" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      await ready.audio.resumeFromUserGesture();
      setPendingTraining({ kind: "interval", config: this.data.config });
      wx.navigateTo({ url: "/pages/training/training" });
    } catch {
      reportRuntimeFailure(ready.analytics, "audio_prepare");
      this.setData({ error: "无法开始训练，请检查音频和本地存储后重试。" });
    } finally {
      this.setData({ busy: false });
    }
  },
  goBack() {
    wx.navigateBack();
  },
});
