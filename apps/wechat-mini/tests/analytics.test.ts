import { describe, expect, it, vi } from "vitest";

import { createAppLifecycle } from "../miniprogram/platform/lifecycle/app-lifecycle";
import {
  createWechatAnalytics,
  getAnalytics,
  installAnalytics,
  readAnalyticsAcceptanceEnabled,
  type AnalyticsEventMap,
  type AnalyticsReporter,
} from "../miniprogram/platform/analytics/analytics";
import { createAppRuntime } from "../miniprogram/runtime/app-runtime";

const valid = {
  app_active: { scene: 1001, env_version: "release" },
  training_module_select: { exercise_kind: "interval" },
  training_start: { exercise_kind: "interval", question_count: 10 },
  training_answer: {
    exercise_kind: "interval",
    question_index: 1,
    correct: 1,
    replayed: 0,
  },
  training_complete: {
    exercise_kind: "interval",
    question_count: 10,
    correct_count: 8,
    duration_ms: 12000,
  },
  training_exit: {
    exercise_kind: "interval",
    answered_count: 3,
    question_count: 10,
  },
  statistics_view: { exercise_kind: "scale_degree", has_points: 1 },
  statistics_reset: {},
  runtime_failure: {
    stage: "attempt_save",
    error_code: "attempt_save_failed",
  },
} as const satisfies AnalyticsEventMap;

describe("createWechatAnalytics", () => {
  it("sends each exact valid event in release", () => {
    const reportEvent = vi.fn();
    const analytics = createWechatAnalytics({ reportEvent }, "release");

    analytics.report("app_active", valid.app_active);
    analytics.report("training_module_select", valid.training_module_select);
    analytics.report("training_start", valid.training_start);
    analytics.report("training_answer", valid.training_answer);
    analytics.report("training_complete", valid.training_complete);
    analytics.report("training_exit", valid.training_exit);
    analytics.report("statistics_view", valid.statistics_view);
    analytics.report("statistics_reset", valid.statistics_reset);
    analytics.report("runtime_failure", valid.runtime_failure);

    expect(reportEvent.mock.calls).toEqual(Object.entries(valid));
  });

  it.each(["develop", "trial", "unknown"] as const)(
    "does not send %s traffic",
    (envVersion) => {
      const reportEvent = vi.fn();
      createWechatAnalytics({ reportEvent }, envVersion).report("statistics_reset", {});
      expect(reportEvent).not.toHaveBeenCalled();
    },
  );

  it.each(["develop", "trial"] as const)(
    "sends %s traffic only when the explicit acceptance gate is enabled",
    (envVersion) => {
      const reportEvent = vi.fn();
      const analytics = createWechatAnalytics({ reportEvent }, envVersion, {
        acceptanceReportingEnabled: true,
      });

      analytics.report("app_active", {
        scene: 1001,
        env_version: envVersion,
      });
      analytics.report("statistics_reset", {});

      expect(reportEvent).toHaveBeenNthCalledWith(1, "app_active", {
        scene: 1001,
        env_version: envVersion,
      });
      expect(reportEvent).toHaveBeenNthCalledWith(2, "statistics_reset", {});
    },
  );

  it("does not enable acceptance reporting for unknown environments", () => {
    const reportEvent = vi.fn();
    createWechatAnalytics({ reportEvent }, "unknown", {
      acceptanceReportingEnabled: true,
    }).report("statistics_reset", {});
    expect(reportEvent).not.toHaveBeenCalled();
  });

  it("reads the acceptance gate only from an exact local boolean", () => {
    expect(readAnalyticsAcceptanceEnabled({
      getStorageSync: () => true,
    })).toBe(true);
    expect(readAnalyticsAcceptanceEnabled({
      getStorageSync: () => "true",
    })).toBe(false);
    expect(readAnalyticsAcceptanceEnabled({
      getStorageSync: () => {
        throw new Error("storage unavailable");
      },
    })).toBe(false);
  });

  it("drops payloads with unknown properties", () => {
    const reportEvent = vi.fn();
    const analytics = createWechatAnalytics({ reportEvent }, "release");
    analytics.report("statistics_reset", { leaked: "value" } as never);
    expect(reportEvent).not.toHaveBeenCalled();
  });

  it("drops unsupported enums and invalid integers", () => {
    const reportEvent = vi.fn();
    const analytics = createWechatAnalytics({ reportEvent }, "release");

    analytics.report("training_module_select", {
      exercise_kind: "raw-answer",
    } as never);
    analytics.report("training_answer", {
      exercise_kind: "interval",
      question_index: -1,
      correct: 1,
      replayed: 0,
    });
    analytics.report("training_answer", {
      exercise_kind: "interval",
      question_index: 51,
      correct: 1,
      replayed: 0,
    });
    analytics.report("runtime_failure", {
      stage: "attempt_save",
      error_code: "free-text-error",
    } as never);

    expect(reportEvent).not.toHaveBeenCalled();
  });

  it("is a no-op when reportEvent is absent", () => {
    expect(() => createWechatAnalytics({}, "release")
      .report("statistics_reset", {})).not.toThrow();
  });

  it("swallows reportEvent exceptions", () => {
    const reportEvent = vi.fn(() => {
      throw new Error("transport-failed");
    });
    expect(() => createWechatAnalytics({ reportEvent }, "release")
      .report("statistics_reset", {})).not.toThrow();
    expect(reportEvent).toHaveBeenCalledOnce();
  });

  it("swallows exceptions while reading the reporting API", () => {
    const api = Object.defineProperty({}, "reportEvent", {
      get() {
        throw new Error("getter-failed");
      },
    });
    expect(() => createWechatAnalytics(api, "release")
      .report("statistics_reset", {})).not.toThrow();
  });

  it("accepts the closed session finalization failure pair", () => {
    const reportEvent = vi.fn();
    createWechatAnalytics({ reportEvent }, "release").report("runtime_failure", {
      stage: "session_finish",
      error_code: "session_finish_failed",
    } as never);
    expect(reportEvent).toHaveBeenCalledWith("runtime_failure", {
      stage: "session_finish",
      error_code: "session_finish_failed",
    });
  });

  it("installs and returns the active reporter", () => {
    const reporter: AnalyticsReporter = { report: vi.fn() };
    installAnalytics(reporter);
    expect(getAnalytics()).toBe(reporter);
  });
});

describe("createAppRuntime", () => {
  it("forwards lifecycle changes and reports each foreground occurrence", () => {
    const lifecycle = createAppLifecycle();
    const hidden = vi.fn();
    lifecycle.subscribeHidden(hidden);
    const analytics: AnalyticsReporter = { report: vi.fn() };
    const runtime = createAppRuntime(lifecycle, analytics);

    runtime.onHide();
    expect(lifecycle.isHidden()).toBe(true);
    runtime.onShow({ scene: 1001 });
    expect(lifecycle.isHidden()).toBe(false);
    runtime.onShow({ scene: Number.NaN });

    expect(hidden).toHaveBeenCalledOnce();
    expect(analytics.report).toHaveBeenNthCalledWith(1, "app_active", {
      scene: 1001,
      env_version: "release",
    });
    expect(analytics.report).toHaveBeenNthCalledWith(2, "app_active", {
      scene: 0,
      env_version: "release",
    });
  });

  it("forwards the active non-release environment for acceptance reporting", () => {
    const analytics: AnalyticsReporter = { report: vi.fn() };
    createAppRuntime(createAppLifecycle(), analytics, "trial").onShow({ scene: 1011 });

    expect(analytics.report).toHaveBeenCalledWith("app_active", {
      scene: 1011,
      env_version: "trial",
    });
  });
});
