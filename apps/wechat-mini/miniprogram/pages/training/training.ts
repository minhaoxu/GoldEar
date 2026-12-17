import {
  PIANO_DEMO_MANIFEST,
  createIntervalExercise,
  createScaleDegreeExercise,
  fingerprintConfig,
  type TrainingExercise,
  type TrainingRepository,
} from "../../shared-generated/index.js";
import {
  buildStartFailureView,
  buildTrainingView,
} from "../../view-models/training";
import {
  consumePendingTraining,
  getWechatServices,
  type PendingTraining,
  type WechatServices,
} from "../../runtime/services";
import {
  createTrainingRuntime,
  withRememberedTrainingConfig,
  type TrainingRuntime,
} from "../../runtime/training-runtime";
import {
  getAnalytics,
  type RuntimeFailureStage,
} from "../../platform/analytics/analytics";
import { reportRuntimeFailure } from "../../platform/analytics/product-events";
import type { DatasetEvent, PageInstance } from "../../types/page";

type TrainingData = ReturnType<typeof buildTrainingView> & {
  busy: boolean;
  error: string;
  showStartRetry: boolean;
  showInitializationBack: boolean;
};

let runtime: TrainingRuntime | null = null;
let services: WechatServices | null = null;
let exercise: TrainingExercise | null = null;
let unsubscribe: (() => void) | null = null;

function emptyData(): TrainingData {
  return {
    phase: "preparing",
    title: "训练",
    status: "正在准备训练…",
    includedCount: 0,
    questionCount: 10,
    answers: [],
    showListening: false,
    showReplay: false,
    showAudioRecovery: false,
    showPersistenceRetry: false,
    showNext: false,
    nextLabel: "下一题",
    promptReplayLabel: "重播原题",
    cueReplayVisible: false,
    result: "",
    selectedAnswer: "",
    correctAnswer: "",
    feedback: [],
    busy: false,
    error: "",
    showStartRetry: false,
    showInitializationBack: false,
  };
}

function refresh(page: PageInstance<TrainingData>): void {
  if (!runtime || !exercise) return;
  page.setData(buildTrainingView(runtime.controller.getState(), exercise));
}

async function run(
  page: PageInstance<TrainingData>,
  operation: () => Promise<unknown>,
  failureStage?: RuntimeFailureStage | (() => RuntimeFailureStage),
): Promise<void> {
  if (page.data.busy) return;
  page.setData({ busy: true, error: "" });
  services?.appStore.setOperationBusy(true);
  try {
    await operation();
    refresh(page);
  } catch {
    if (failureStage) {
      reportRuntimeFailure(
        getAnalytics(),
        typeof failureStage === "function" ? failureStage() : failureStage,
      );
    }
    page.setData({ error: "操作未完成，请重试；未保存的答案不会计入统计。" });
  } finally {
    services?.appStore.setOperationBusy(false);
    page.setData({ busy: false });
  }
}

function exerciseFor(spec: PendingTraining, randomUUID: () => string): TrainingExercise {
  return spec.kind === "scale-degree"
    ? createScaleDegreeExercise(spec.config, PIANO_DEMO_MANIFEST.playableRange, Math.random, randomUUID)
    : createIntervalExercise(spec.config, PIANO_DEMO_MANIFEST.playableRange, Math.random, randomUUID);
}

Page({
  data: emptyData(),
  async onLoad(this: PageInstance<TrainingData>) {
    const spec = consumePendingTraining();
    if (!spec) {
      this.setData({
        error: "训练配置已失效，请返回重新配置。",
        ...buildStartFailureView(false, "preparing"),
      });
      return;
    }
    try {
      services = await getWechatServices();
      exercise = exerciseFor(spec, services.randomUUID);
      const fingerprint = await fingerprintConfig(spec.kind === "scale-degree"
        ? { ...spec.config, exerciseKind: "scale-degree", generatorVersion: "scale-degree-v1", scoringVersion: "scoring-v1" }
        : { ...spec.config, exerciseKind: "interval" });
      const session = {
        schemaVersion: 1 as const,
        id: services.randomUUID(),
        exerciseKind: spec.kind,
        normalizedConfig: fingerprint.payload,
        configFingerprint: fingerprint.hash,
        questionCount: spec.config.questionCount,
        startedAt: Date.now(),
        endedAt: null,
      };
      const repository: TrainingRepository = withRememberedTrainingConfig(
        services.repository,
        () => services?.preferences.saveLastConfig(spec.kind, spec.config),
      );
      runtime = createTrainingRuntime({
        audio: services.audio,
        analytics: services.analytics,
        repository,
        lifecycle: services.appStore.lifecycle,
        exercise,
        now: () => Date.now(),
        session,
        questionCount: spec.config.questionCount,
        onActiveChange: (active) => services?.appStore.setActiveTraining(active),
      });
      unsubscribe = runtime.controller.subscribe(() => refresh(this));
      refresh(this);
      await runtime.controller.start();
      refresh(this);
    } catch {
      const stage = runtime?.controller.getState().phase === "audio-blocked"
        ? "audio_play"
        : "session_create";
      reportRuntimeFailure(getAnalytics(), stage);
      this.setData({
        error: "无法开始训练，请检查音频和本地存储后重试。",
        ...buildStartFailureView(Boolean(runtime), runtime?.controller.getState().phase ?? "preparing"),
      });
    }
  },
  onUnload() {
    unsubscribe?.();
    unsubscribe = null;
    runtime?.dispose();
    runtime = null;
    exercise = null;
    services = null;
  },
  answer(this: PageInstance<TrainingData>, event: DatasetEvent) {
    const value = event.currentTarget.dataset.value;
    if (typeof value === "string" && runtime) void run(this, () => runtime!.controller.answer(value));
  },
  replayCue(this: PageInstance<TrainingData>) {
    if (runtime) void run(this, () => runtime!.controller.replayCue(), "audio_play");
  },
  replayPrompt(this: PageInstance<TrainingData>) {
    if (runtime) void run(this, () => runtime!.controller.replayPrompt(), "audio_play");
  },
  retryPersistence(this: PageInstance<TrainingData>) {
    if (runtime) void run(this, () => runtime!.controller.retryPersistence());
  },
  recoverAudio(this: PageInstance<TrainingData>) {
    if (runtime) void run(this, () => runtime!.controller.resumeAudioFromUserGesture(), "audio_play");
  },
  next(this: PageInstance<TrainingData>) {
    if (!runtime) return;
    const state = runtime.controller.getState();
    const failureStage = state.includedCount >= state.questionCount
      ? "session_finish"
      : "audio_play";
    void run(this, () => runtime!.controller.next(), failureStage);
  },
  playFeedback(this: PageInstance<TrainingData>, event: DatasetEvent) {
    const index = Number(event.currentTarget.dataset.index);
    const plan = runtime?.controller.getState().pendingAttempt?.feedbackPlans[index];
    if (plan && services) void run(this, () => services!.audio.play(plan.plan), "audio_play");
  },
  exit(this: PageInstance<TrainingData>) {
    if (!runtime) {
      wx.navigateBack();
      return;
    }
    const state = runtime.controller.getState();
    const failureStage = state.includedCount >= state.questionCount
      ? "session_finish"
      : undefined;
    void run(this, () => runtime!.controller.exit(), failureStage);
  },
  retryStart(this: PageInstance<TrainingData>) {
    if (!runtime) return;
    this.setData({ showStartRetry: false, showInitializationBack: false });
    void run(
      this,
      () => runtime!.controller.start(),
      () => runtime?.controller.getState().phase === "audio-blocked"
        ? "audio_play"
        : "session_create",
    ).then(() => {
      if (!runtime) return;
      const state = runtime.controller.getState();
      this.setData(buildStartFailureView(true, state.phase));
    });
  },
  goBack() {
    wx.navigateBack();
  },
  goHome() {
    wx.switchTab({ url: "/pages/home/home" });
  },
});
