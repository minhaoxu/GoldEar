import type { ExerciseKind } from "../../shared-generated/index.js";
import {
  analyticsExerciseKind,
  type AnalyticsEventMap,
  type AnalyticsReporter,
  type RuntimeFailureCode,
  type RuntimeFailureStage,
} from "./analytics";

const FAILURE_CODE_BY_STAGE: Readonly<Record<RuntimeFailureStage, RuntimeFailureCode>> = {
  session_create: "session_create_failed",
  session_finish: "session_finish_failed",
  audio_prepare: "audio_prepare_failed",
  audio_play: "audio_play_failed",
  attempt_save: "attempt_save_failed",
  statistics_load: "statistics_load_failed",
  statistics_reset: "statistics_reset_failed",
  update_apply: "update_apply_failed",
};

function safeReport<EventId extends keyof AnalyticsEventMap>(
  analytics: AnalyticsReporter,
  eventId: EventId,
  data: AnalyticsEventMap[EventId],
): void {
  try {
    analytics.report(eventId, data);
  } catch {
    return;
  }
}

export function reportTrainingModuleSelect(
  analytics: AnalyticsReporter,
  kind: ExerciseKind,
): void {
  safeReport(analytics, "training_module_select", {
    exercise_kind: analyticsExerciseKind(kind),
  });
}

export function reportStatisticsView(
  analytics: AnalyticsReporter,
  selected: Readonly<{
    selectedKind: ExerciseKind;
    points: readonly unknown[];
  }> | null,
): void {
  if (!selected) return;
  safeReport(analytics, "statistics_view", {
    exercise_kind: analyticsExerciseKind(selected.selectedKind),
    has_points: selected.points.length > 0 ? 1 : 0,
  });
}

export function reportStatisticsReset(analytics: AnalyticsReporter): void {
  safeReport(analytics, "statistics_reset", {});
}

export function reportRuntimeFailure(
  analytics: AnalyticsReporter,
  stage: RuntimeFailureStage,
): void {
  safeReport(analytics, "runtime_failure", {
    stage,
    error_code: FAILURE_CODE_BY_STAGE[stage],
  });
}

export function reportUpdateApplyFailure(
  analytics: AnalyticsReporter,
  error: unknown,
): void {
  if (error instanceof Error && error.message === "update-application-blocked") return;
  reportRuntimeFailure(analytics, "update_apply");
}
