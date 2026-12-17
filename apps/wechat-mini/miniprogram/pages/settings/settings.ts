import { getWechatServices, type WechatServices } from "../../runtime/services";
import { readMiniProgramEnvVersion } from "../../platform/runtime/app-environment";
import { syncCustomTabBar } from "../../platform/navigation/tab-bar";
import type { PageInstance, TabPageInstance } from "../../types/page";
import { loadStorageDiagnostics } from "../../view-models/settings";

type SettingsData = {
  audioState: string;
  audioCacheState: string;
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
const envVersion = readMiniProgramEnvVersion(wx);

async function refresh(page: PageInstance<SettingsData>): Promise<void> {
  if (!services) return;
  const storage = loadStorageDiagnostics(envVersion, () => wx.getStorageInfoSync());
  const update = services.appStore.updates.getState();
  const cache = await services.audioCache.status();
  page.setData({
    audioState: services.audio.currentState(),
    audioCacheState: `音频离线缓存：${cache.cachedRootCount} / ${cache.totalRootCount} 个根音 · ${Math.round(cache.cachedBytes / 1024)} KiB · ${cache.assetVersion}`,
    ...storage,
    updateAvailable: update.available,
    updateRequested: update.requested,
    error: update.error,
  });
}

Page({
  data: {
    audioState: "尚未启用",
    audioCacheState: "正在检查音频离线缓存…",
    storageState: "正在检查微信本地存储…",
    showStorageDiagnostics: envVersion === "develop" || envVersion === "trial",
    busy: false,
    error: "",
    updateAvailable: false,
    updateRequested: false,
  },
  async onShow(this: TabPageInstance<SettingsData>) {
    syncCustomTabBar(this, 2);
    try {
      services = await getWechatServices();
      unsubscribeAudio?.();
      unsubscribeUpdate?.();
      unsubscribeAudio = services.audio.subscribeState(() => { void refresh(this); });
      unsubscribeUpdate = services.appStore.updates.subscribe(() => { void refresh(this); });
      await refresh(this);
    } catch {
      this.setData({ error: "无法读取音频和设置状态。" });
    }
  },
  onHide() {
    unsubscribeAudio?.();
    unsubscribeUpdate?.();
    unsubscribeAudio = null;
    unsubscribeUpdate = null;
  },
  async diagnostic(this: PageInstance<SettingsData>) {
    if (!services || this.data.busy) return;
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
      await refresh(this);
    } catch {
      services.analytics.report("runtime_failure", {
        stage: "audio_play",
        error_code: "audio_play_failed",
      });
      this.setData({ error: "诊断音播放失败，请检查音频后重试。" });
    } finally {
      services.appStore.setOperationBusy(false);
      this.setData({ busy: false });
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
        services.analytics.report("runtime_failure", {
          stage: "update_apply",
          error_code: "update_apply_failed",
        });
        await refresh(this);
      }
    }
  },
});
