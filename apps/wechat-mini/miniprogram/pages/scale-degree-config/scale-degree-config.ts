import type { MajorDegree, ScaleDegreeConfig } from "../../shared-generated/index.js";
import {
  DEFAULT_SCALE_DEGREE_CONFIG,
  MIDI_OPTIONS,
  PITCH_NAMES,
  QUESTION_COUNTS,
  scaleDegreeValidationMessage,
} from "../../view-models/config";
import {
  getReadyWechatServices,
  getWechatServices,
  setPendingTraining,
  type WechatServices,
} from "../../runtime/services";
import { reportRuntimeFailure } from "../../platform/analytics/product-events";
import type { PageInstance, ValueEvent } from "../../types/page";

type ScaleData = {
  config: ScaleDegreeConfig;
  pitchNames: typeof PITCH_NAMES;
  midiOptions: typeof MIDI_OPTIONS;
  questionCounts: typeof QUESTION_COUNTS;
  degreeOptions: Array<{ value: string; label: string; checked: boolean }>;
  minMidiIndex: number;
  maxMidiIndex: number;
  error: string;
  busy: boolean;
};

let services: WechatServices | null = null;

function cloneDefault(): ScaleDegreeConfig {
  return {
    ...DEFAULT_SCALE_DEGREE_CONFIG,
    candidateSet: Array.from(DEFAULT_SCALE_DEGREE_CONFIG.candidateSet),
    questionRange: { ...DEFAULT_SCALE_DEGREE_CONFIG.questionRange },
  };
}

function viewFor(config: ScaleDegreeConfig) {
  return {
    config,
    degreeOptions: ([1, 2, 3, 4, 5, 6, 7] as const).map((degree) => ({
      value: String(degree),
      label: `${degree}级`,
      checked: config.candidateSet.includes(degree),
    })),
    minMidiIndex: MIDI_OPTIONS.findIndex((option) => option.midi === config.questionRange.minMidi),
    maxMidiIndex: MIDI_OPTIONS.findIndex((option) => option.midi === config.questionRange.maxMidi),
  };
}

Page({
  data: {
    ...viewFor(cloneDefault()),
    pitchNames: PITCH_NAMES,
    midiOptions: MIDI_OPTIONS,
    questionCounts: QUESTION_COUNTS,
    error: "",
    busy: false,
  },
  async onLoad(this: PageInstance<ScaleData>) {
    try {
      services = await getWechatServices();
      const saved = services.preferences.loadLastConfig("scale-degree") as ScaleDegreeConfig | null;
      const config = saved && scaleDegreeValidationMessage(saved) === "" ? saved : cloneDefault();
      this.setData(viewFor(config));
    } catch {
      this.setData({ error: "无法准备训练，请检查微信基础库和本地存储。" });
    }
  },
  changeTonic(this: PageInstance<ScaleData>, event: ValueEvent) {
    const config = { ...this.data.config, tonicPitchClass: Number(event.detail.value) as ScaleDegreeConfig["tonicPitchClass"] };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeDegrees(this: PageInstance<ScaleData>, event: ValueEvent<string[]>) {
    const candidateSet = event.detail.value.map(Number).sort((left, right) => left - right) as MajorDegree[];
    const config = { ...this.data.config, candidateSet };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeHint(this: PageInstance<ScaleData>, event: ValueEvent) {
    const config = { ...this.data.config, hintKind: event.detail.value as ScaleDegreeConfig["hintKind"] };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeMinMidi(this: PageInstance<ScaleData>, event: ValueEvent) {
    const option = MIDI_OPTIONS[Number(event.detail.value)];
    if (!option) return;
    const config = { ...this.data.config, questionRange: { ...this.data.config.questionRange, minMidi: option.midi } };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeMaxMidi(this: PageInstance<ScaleData>, event: ValueEvent) {
    const option = MIDI_OPTIONS[Number(event.detail.value)];
    if (!option) return;
    const config = { ...this.data.config, questionRange: { ...this.data.config.questionRange, maxMidi: option.midi } };
    this.setData({ ...viewFor(config), error: "" });
  },
  changeQuestionCount(this: PageInstance<ScaleData>, event: ValueEvent) {
    const config = { ...this.data.config, questionCount: Number(event.detail.value) as ScaleDegreeConfig["questionCount"] };
    this.setData({ ...viewFor(config), error: "" });
  },
  async startTraining(this: PageInstance<ScaleData>) {
    const error = scaleDegreeValidationMessage(this.data.config);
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
      setPendingTraining({ kind: "scale-degree", config: this.data.config });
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
