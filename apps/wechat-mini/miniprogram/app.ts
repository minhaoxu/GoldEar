import { createAppLifecycle } from "./platform/lifecycle/app-lifecycle";
import {
  createWechatAnalytics,
  installAnalytics,
  readAnalyticsAcceptanceEnabled,
} from "./platform/analytics/analytics";
import { readMiniProgramEnvVersion } from "./platform/runtime/app-environment";
import { createUpdateCoordinator } from "./platform/updates/update-coordinator";
import { createAppStore, installAppStore } from "./runtime/app-store";
import { createAppRuntime } from "./runtime/app-runtime";
import { initializeWechatServices } from "./runtime/services";

const lifecycle = createAppLifecycle();
const updates = createUpdateCoordinator(wx.getUpdateManager());
const envVersion = readMiniProgramEnvVersion(wx);
const acceptanceReportingEnabled = readAnalyticsAcceptanceEnabled(wx);
const analytics = createWechatAnalytics(wx, envVersion, { acceptanceReportingEnabled });
installAnalytics(analytics);
installAppStore(createAppStore(lifecycle, updates));
void initializeWechatServices();

App(createAppRuntime(
  lifecycle,
  analytics,
  envVersion === "unknown" ? "release" : envVersion,
));
