import { HOME_MODULES } from "../../view-models/config";
import { getAnalytics } from "../../platform/analytics/analytics";
import { syncCustomTabBar } from "../../platform/navigation/tab-bar";
import { getAppStore } from "../../runtime/app-store";
import type { DatasetEvent, PageInstance, TabPageInstance } from "../../types/page";

type HomeData = {
  modules: typeof HOME_MODULES;
  updateAvailable: boolean;
  updateRequested: boolean;
};

let unsubscribeUpdate: (() => void) | null = null;

function refresh(page: PageInstance<HomeData>): void {
  const state = getAppStore().updates.getState();
  page.setData({ updateAvailable: state.available, updateRequested: state.requested });
}

Page({
  data: {
    modules: HOME_MODULES,
    updateAvailable: false,
    updateRequested: false,
  },
  onShow(this: TabPageInstance<HomeData>) {
    syncCustomTabBar(this, 0);
    unsubscribeUpdate?.();
    const store = getAppStore();
    unsubscribeUpdate = store.updates.subscribe(() => refresh(this));
    refresh(this);
  },
  onHide() {
    unsubscribeUpdate?.();
    unsubscribeUpdate = null;
  },
  openModule(this: PageInstance<HomeData>, event: DatasetEvent) {
    const kind = event.currentTarget.dataset.kind;
    getAnalytics().report("training_module_select", {
      exercise_kind: kind === "interval" ? "interval" : "scale_degree",
    });
    wx.navigateTo({
      url: kind === "interval"
        ? "/pages/interval-config/interval-config"
        : "/pages/scale-degree-config/scale-degree-config",
    });
  },
  async applyUpdate() {
    try {
      await getAppStore().updates.apply();
    } catch {
      getAnalytics().report("runtime_failure", {
        stage: "update_apply",
        error_code: "update_apply_failed",
      });
    }
  },
});
