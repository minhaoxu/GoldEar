import { getWechatServices, type WechatServices } from "../../runtime/services";
import type { PageInstance } from "../../types/page";

type SettingsData = {
  audioState: string;
  storageState: string;
  busy: boolean;
  error: string;
  updateAvailable: boolean;
  updateRequested: boolean;
};

let services: WechatServices | null = null;
let unsubscribeAudio: (() => void) | null = null;
let unsubscribeUpdate: (() => void) | null = null;

function refresh(page: PageInstance<SettingsData>): void {
  if (!services) return;
  const storage = wx.getStorageInfoSync();
  const update = services.appStore.updates.getState();
  page.setData({
    audioState: services.audio.currentState(),
    storageState: `微信本地存储：${storage.currentSize} KB / ${storage.limitSize} KB`,
    updateAvailable: update.available,
    updateRequested: update.requested,
    error: update.error,
  });
}

Page({
  data: {
    audioState: "尚未启用",
    storageState: "正在检查微信本地存储…",
    busy: false,
    error: "",
    updateAvailable: false,
    updateRequested: false,
  },
  async onShow(this: PageInstance<SettingsData>) {
    try {
      services = await getWechatServices();
      unsubscribeAudio?.();
      unsubscribeUpdate?.();
      unsubscribeAudio = services.audio.subscribeState(() => refresh(this));
      unsubscribeUpdate = services.appStore.updates.subscribe(() => refresh(this));
      refresh(this);
    } catch {
      this.setData({ error: "无法读取音频和本地存储状态。" });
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
        assetVersion: "piano-demo-v1",
        events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
      });
      refresh(this);
    } catch {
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
      refresh(this);
    } catch (error) {
      if (error instanceof Error && error.message === "update-application-blocked") {
        this.setData({ error: "训练或确认操作结束后才能更新。" });
      } else {
        refresh(this);
      }
    }
  },
});
