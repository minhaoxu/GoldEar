import { getWechatServices, type WechatServices } from "../../runtime/services";
import { readMiniProgramEnvVersion } from "../../platform/runtime/app-environment";
import {
  reportRuntimeFailure,
  reportUpdateApplyFailure,
} from "../../platform/analytics/product-events";
import { syncCustomTabBar } from "../../platform/navigation/tab-bar";
import type { PageInstance, TabPageInstance } from "../../types/page";
import { loadStorageDiagnostics } from "../../view-models/settings";
import { audioTrace } from "../../platform/audio/audio-trace";

type SettingsData = {
  audioState: string;
  audioCacheState: string;
  audioTraceText: string;
  showAudioTrace: boolean;
  storageState: string;
  showStorageDiagnostics: boolean;
  busy: boolean;
  error: string;
  updateAvailable: boolean;
  updateRequested: boolean;
};

let services: WechatServices | null = null;
let unsubscribeAudio: (() => void) | null = null;
let unsubscribeUpdate: (() => void) | null = null;
let traceTimer: number | null = null;
const timerHost = globalThis as unknown as {
  setInterval?: (callback: () => void, delayMs: number) => number;
  clearInterval?: (id: number) => void;
};
const envVersion = readMiniProgramEnvVersion(wx);

async function refresh(page: PageInstance<SettingsData>): Promise<void> {
  if (!services) return;
  const storage = loadStorageDiagnostics(envVersion, () => wx.getStorageInfoSync());
  const update = services.appStore.updates.getState();
  const cache = await services.audioCache.status();
  page.setData({
    audioState: services.audio.currentState(),
    audioCacheState: `音频离线缓存：${cache.cachedRootCount} / ${cache.totalRootCount} 个根音 · ${Math.round(cache.cachedBytes / 1024)} KiB · ${cache.assetVersion}`,
    audioTraceText: audioTrace.text(),
    ...storage,
    updateAvailable: update.available,
    updateRequested: update.requested,
    error: update.error,
  });
}

function refreshTrace(page: PageInstance<SettingsData>): void {
  page.setData({ audioTraceText: audioTrace.text() });
}

Page({
  data: {
    audioState: "尚未启用",
    audioCacheState: "正在检查音频离线缓存…",
    audioTraceText: "",
    showAudioTrace: envVersion === "develop" || envVersion === "trial",
    storageState: "正在检查微信本地存储…",
    showStorageDiagnostics: envVersion === "develop" || envVersion === "trial",
    busy: false,
    error: "",
    updateAvailable: false,
    updateRequested: false,
  },
  async onShow(this: TabPageInstance<SettingsData>) {
    syncCustomTabBar(this, 2);
    if (this.data.showAudioTrace && traceTimer === null && timerHost.setInterval) {
      traceTimer = timerHost.setInterval(() => refreshTrace(this), 800);
    }
    try {
      services = await getWechatServices();
      unsubscribeAudio?.();
      unsubscribeUpdate?.();
      unsubscribeAudio = services.audio.subscribeState(() => { void refresh(this); });
      unsubscribeUpdate = services.appStore.updates.subscribe(() => { void refresh(this); });
      await refresh(this);
    } catch (error) {
      audioTrace.record("settings_services_error", { error });
      this.setData({ error: "无法读取音频和设置状态。", audioTraceText: audioTrace.text() });
    }
  },
  onHide(this: TabPageInstance<SettingsData>) {
    unsubscribeAudio?.();
    unsubscribeUpdate?.();
    unsubscribeAudio = null;
    unsubscribeUpdate = null;
    if (traceTimer !== null) {
      timerHost.clearInterval?.(traceTimer);
      traceTimer = null;
    }
  },
  async diagnostic(this: PageInstance<SettingsData>) {
    if (!services || this.data.busy) return;
    audioTrace.record("diagnostic_tap");
    this.setData({ busy: true, error: "" });
    services.appStore.setOperationBusy(true);
    try {
      await services.audio.resumeFromUserGesture();
      await services.audio.play({
        version: 1,
        instrumentId: "piano",
        assetVersion: "piano-demo-v2",
        events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
      });
      audioTrace.record("diagnostic_resolved");
      await refresh(this);
    } catch (error) {
      audioTrace.record("diagnostic_rejected", { error });
      reportRuntimeFailure(services.analytics, "audio_play");
      this.setData({ error: "诊断音播放失败，请检查音频后重试。", audioTraceText: audioTrace.text() });
    } finally {
      services.appStore.setOperationBusy(false);
      this.setData({ busy: false });
      refreshTrace(this);
    }
  },
  async applyUpdate(this: PageInstance<SettingsData>) {
    if (!services) return;
    try {
      await services.appStore.updates.apply();
      await refresh(this);
    } catch (error) {
      if (error instanceof Error && error.message === "update-application-blocked") {
        this.setData({ error: "训练或确认操作结束后才能更新。" });
      } else {
        reportUpdateApplyFailure(services.analytics, error);
        await refresh(this);
      }
    }
  },
});
