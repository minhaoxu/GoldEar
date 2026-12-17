import type { ExerciseKind } from "../../shared-generated/index.js";
import type { MiniProgramEnvVersion } from "../runtime/app-environment";

export const ANALYTICS_ACCEPTANCE_STORAGE_KEY = "goldear_analytics_acceptance_v1";

export type AnalyticsExerciseKind = "scale_degree" | "interval";
export type AnalyticsReportedEnvVersion = "develop" | "trial" | "release";
export type RuntimeFailureStage =
  | "session_create"
  | "session_finish"
  | "audio_prepare"
  | "audio_play"
  | "attempt_save"
  | "statistics_load"
  | "statistics_reset"
  | "update_apply";
export type RuntimeFailureCode =
  | "session_create_failed"
  | "session_finish_failed"
  | "audio_prepare_failed"
  | "audio_play_failed"
  | "attempt_save_failed"
  | "statistics_load_failed"
  | "statistics_reset_failed"
  | "update_apply_failed";

type BinaryFlag = 0 | 1;
type QuestionCount = 10 | 20 | 50;

export type AnalyticsEventMap = Readonly<{
  app_active: Readonly<{
    scene: number;
    env_version: AnalyticsReportedEnvVersion;
  }>;
  training_module_select: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
  }>;
  training_start: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
    question_count: QuestionCount;
  }>;
  training_answer: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
    question_index: number;
    correct: BinaryFlag;
    replayed: BinaryFlag;
  }>;
  training_complete: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
    question_count: QuestionCount;
    correct_count: number;
    duration_ms: number;
  }>;
  training_exit: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
    answered_count: number;
    question_count: QuestionCount;
  }>;
  statistics_view: Readonly<{
    exercise_kind: AnalyticsExerciseKind;
    has_points: BinaryFlag;
  }>;
  statistics_reset: Readonly<Record<string, never>>;
  runtime_failure: Readonly<{
    stage: RuntimeFailureStage;
    error_code: RuntimeFailureCode;
  }>;
}>;

export interface AnalyticsReporter {
  report<EventId extends keyof AnalyticsEventMap>(
    eventId: EventId,
    data: AnalyticsEventMap[EventId],
  ): void;
}

type AnalyticsStorage = Readonly<{
  getStorageSync?: (key: string) => unknown;
}>;

export function readAnalyticsAcceptanceEnabled(storage: AnalyticsStorage): boolean {
  try {
    return storage.getStorageSync?.(ANALYTICS_ACCEPTANCE_STORAGE_KEY) === true;
  } catch {
    return false;
  }
}

type AnalyticsValue = string | number;
type AnalyticsPayload = Record<string, AnalyticsValue>;
type ValueValidator = (value: unknown) => value is AnalyticsValue;
type EventSchema = Readonly<Record<string, ValueValidator>>;

const EXERCISE_KINDS: readonly AnalyticsExerciseKind[] = ["scale_degree", "interval"];
const QUESTION_COUNTS: readonly QuestionCount[] = [10, 20, 50];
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

const isNonNegativeInteger: ValueValidator = (value): value is number => (
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
);
const isPositiveInteger = (value: unknown): value is number => (
  typeof value === "number" && Number.isSafeInteger(value) && value >= 1
);
const isQuestionIndex: ValueValidator = (value): value is number => (
  isPositiveInteger(value) && value <= 50
);
const isBinaryFlag: ValueValidator = (value): value is BinaryFlag => value === 0 || value === 1;
const isExerciseKind: ValueValidator = (value): value is AnalyticsExerciseKind => (
  EXERCISE_KINDS.includes(value as AnalyticsExerciseKind)
);
const isQuestionCount: ValueValidator = (value): value is QuestionCount => (
  QUESTION_COUNTS.includes(value as QuestionCount)
);
const isReportedEnvVersion: ValueValidator = (value): value is AnalyticsReportedEnvVersion => (
  value === "develop" || value === "trial" || value === "release"
);
const isFailureStage: ValueValidator = (value): value is RuntimeFailureStage => (
  typeof value === "string" && value in FAILURE_CODE_BY_STAGE
);
const isFailureCode: ValueValidator = (value): value is RuntimeFailureCode => (
  typeof value === "string"
  && Object.values(FAILURE_CODE_BY_STAGE).includes(value as RuntimeFailureCode)
);

const EVENT_SCHEMAS: Readonly<Record<keyof AnalyticsEventMap, EventSchema>> = {
  app_active: {
    scene: isNonNegativeInteger,
    env_version: isReportedEnvVersion,
  },
  training_module_select: {
    exercise_kind: isExerciseKind,
  },
  training_start: {
    exercise_kind: isExerciseKind,
    question_count: isQuestionCount,
  },
  training_answer: {
    exercise_kind: isExerciseKind,
    question_index: isQuestionIndex,
    correct: isBinaryFlag,
    replayed: isBinaryFlag,
  },
  training_complete: {
    exercise_kind: isExerciseKind,
    question_count: isQuestionCount,
    correct_count: isNonNegativeInteger,
    duration_ms: isNonNegativeInteger,
  },
  training_exit: {
    exercise_kind: isExerciseKind,
    answered_count: isNonNegativeInteger,
    question_count: isQuestionCount,
  },
  statistics_view: {
    exercise_kind: isExerciseKind,
    has_points: isBinaryFlag,
  },
  statistics_reset: {},
  runtime_failure: {
    stage: isFailureStage,
    error_code: isFailureCode,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateAnalyticsPayload(
  eventId: keyof AnalyticsEventMap,
  data: unknown,
): AnalyticsPayload | null {
  if (!isRecord(data)) return null;
  const schema = EVENT_SCHEMAS[eventId];
  const actualKeys = Object.keys(data).sort();
  const expectedKeys = Object.keys(schema).sort();
  if (actualKeys.length !== expectedKeys.length
    || actualKeys.some((key, index) => key !== expectedKeys[index])) return null;

  const payload: AnalyticsPayload = {};
  for (const key of expectedKeys) {
    const value = data[key];
    const validate = schema[key];
    if (!validate || !validate(value)) return null;
    payload[key] = value;
  }

  if (eventId === "training_complete"
    && Number(payload.correct_count) > Number(payload.question_count)) return null;
  if (eventId === "training_exit"
    && Number(payload.answered_count) > Number(payload.question_count)) return null;
  if (eventId === "runtime_failure"
    && FAILURE_CODE_BY_STAGE[payload.stage as RuntimeFailureStage] !== payload.error_code) return null;
  return payload;
}

const noOpAnalytics: AnalyticsReporter = {
  report() {
    return;
  },
};

let installedAnalytics: AnalyticsReporter = noOpAnalytics;

export function analyticsExerciseKind(kind: ExerciseKind): AnalyticsExerciseKind {
  return kind === "scale-degree" ? "scale_degree" : "interval";
}

export function createWechatAnalytics(
  api: Readonly<{
    reportEvent?: (eventId: string, data: AnalyticsPayload) => void;
  }>,
  envVersion: MiniProgramEnvVersion,
  options: Readonly<{ acceptanceReportingEnabled?: boolean }> = {},
): AnalyticsReporter {
  const acceptanceReportingEnabled = options.acceptanceReportingEnabled === true
    && (envVersion === "develop" || envVersion === "trial");
  return {
    report(eventId, data) {
      try {
        if (envVersion !== "release" && !acceptanceReportingEnabled) return;
        const reportEvent = api.reportEvent;
        if (typeof reportEvent !== "function") return;
        const payload = validateAnalyticsPayload(eventId, data);
        if (!payload) return;
        reportEvent.call(api, eventId, payload);
      } catch {
        return;
      }
    },
  };
}

export function installAnalytics(analytics: AnalyticsReporter): void {
  installedAnalytics = analytics;
}

export function getAnalytics(): AnalyticsReporter {
  return installedAnalytics;
}
