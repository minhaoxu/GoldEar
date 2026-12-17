import { describe, expect, it, vi } from "vitest";

import type { AnalyticsReporter } from "../miniprogram/platform/analytics/analytics";
import {
  reportRuntimeFailure,
  reportStatisticsView,
  reportTrainingModuleSelect,
  reportUpdateApplyFailure,
} from "../miniprogram/platform/analytics/product-events";

function recording() {
  const report = vi.fn();
  return {
    analytics: { report } as AnalyticsReporter,
    report,
  };
}

describe("product analytics events", () => {
  it("normalizes module selection without exposing configuration", () => {
    const { analytics, report } = recording();
    reportTrainingModuleSelect(analytics, "scale-degree");
    reportTrainingModuleSelect(analytics, "interval");
    expect(report.mock.calls).toEqual([
      ["training_module_select", { exercise_kind: "scale_degree" }],
      ["training_module_select", { exercise_kind: "interval" }],
    ]);
  });

  it("reports only an accepted statistics selection", () => {
    const { analytics, report } = recording();
    reportStatisticsView(analytics, null);
    reportStatisticsView(analytics, {
      selectedKind: "scale-degree",
      points: [],
    });
    reportStatisticsView(analytics, {
      selectedKind: "interval",
      points: [{ score: 1 }],
    });
    expect(report.mock.calls).toEqual([
      ["statistics_view", { exercise_kind: "scale_degree", has_points: 0 }],
      ["statistics_view", { exercise_kind: "interval", has_points: 1 }],
    ]);
  });

  it("maps every closed final failure to its matching code", () => {
    const { analytics, report } = recording();
    for (const stage of [
      "session_create",
      "session_finish",
      "audio_prepare",
      "audio_play",
      "attempt_save",
      "statistics_load",
      "statistics_reset",
      "update_apply",
    ] as const) reportRuntimeFailure(analytics, stage);
    expect(report.mock.calls).toContainEqual([
      "runtime_failure",
      { stage: "session_finish", error_code: "session_finish_failed" },
    ]);
  });

  it("does not classify the expected update safety block as a failure", () => {
    const { analytics, report } = recording();
    reportUpdateApplyFailure(analytics, new Error("update-application-blocked"));
    expect(report).not.toHaveBeenCalled();
    reportUpdateApplyFailure(analytics, new Error("update-download-failed"));
    expect(report).toHaveBeenCalledWith("runtime_failure", {
      stage: "update_apply",
      error_code: "update_apply_failed",
    });
  });

  it("contains reporter exceptions at the product boundary", () => {
    const analytics: AnalyticsReporter = {
      report() {
        throw new Error("reporter-failed");
      },
    };
    expect(() => reportRuntimeFailure(analytics, "audio_play")).not.toThrow();
  });
});
