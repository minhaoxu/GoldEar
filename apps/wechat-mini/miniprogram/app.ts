import { createAppLifecycle } from "./platform/lifecycle/app-lifecycle";
import { createUpdateCoordinator } from "./platform/updates/update-coordinator";
import { createAppStore, installAppStore } from "./runtime/app-store";
import { initializeWechatServices } from "./runtime/services";

const lifecycle = createAppLifecycle();
const updates = createUpdateCoordinator(wx.getUpdateManager());
installAppStore(createAppStore(lifecycle, updates));
void initializeWechatServices();

App({
  onHide() {
    lifecycle.hide();
  },
  onShow() {
    lifecycle.show();
  },
});
