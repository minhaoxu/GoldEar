import type {
  AnalyticsReportedEnvVersion,
  AnalyticsReporter,
} from "../platform/analytics/analytics";
import type { AppLifecycle } from "../platform/lifecycle/app-lifecycle";

export function createAppRuntime(
  lifecycle: AppLifecycle,
  analytics: AnalyticsReporter,
  envVersion: AnalyticsReportedEnvVersion = "release",
) {
  return {
    onHide() {
      lifecycle.hide();
    },
    onShow(options: Readonly<{ scene?: number }> = {}) {
      lifecycle.show();
      analytics.report("app_active", {
        scene: Number.isSafeInteger(options.scene) && Number(options.scene) >= 0
          ? Number(options.scene)
          : 0,
        env_version: envVersion,
      });
    },
  };
}
