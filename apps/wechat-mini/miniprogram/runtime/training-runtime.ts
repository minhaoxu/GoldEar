import {
  createTrainingSessionController,
  type AudioPort,
  type LifecyclePort,
  type QuestionCount,
  type SessionV1,
  type TrainingExercise,
  type TrainingRepository,
  type TrainingSessionController,
} from "../shared-generated/index.js";
import {
  analyticsExerciseKind,
  type AnalyticsEventMap,
  type AnalyticsReporter,
} from "../platform/analytics/analytics";

export function withRememberedTrainingConfig(
  repository: TrainingRepository,
  remember: () => void,
): TrainingRepository {
  return {
    ...repository,
    async createSession(session) {
      await repository.createSession(session);
      try {
        remember();
      } catch {
        // Preferences are best effort after the durable session commit.
      }
    },
  };
}

export type TrainingRuntime = Readonly<{
  controller: TrainingSessionController;
  dispose(): void;
}>;

export function createTrainingRuntime(dependencies: Readonly<{
  audio: AudioPort;
  repository: TrainingRepository;
  lifecycle: LifecyclePort;
  exercise: TrainingExercise;
  now: () => number;
  session: SessionV1;
  questionCount: QuestionCount;
  analytics: AnalyticsReporter;
  onActiveChange(active: boolean): void;
}>): TrainingRuntime {
  let committedEndedAt: number | null = null;
  const repository: TrainingRepository = {
    ...dependencies.repository,
    async finishSession(sessionId, endedAt) {
      await dependencies.repository.finishSession(sessionId, endedAt);
      committedEndedAt = endedAt;
    },
  };
  const controller = createTrainingSessionController({
    ...dependencies,
    repository,
  });
  let active = true;
  let previous = controller.getState();
  let startReported = false;
  let endReported = false;
  let correctCount = 0;
  const reportedAttempts = new Set<string>();
  const reportedFailures = new Set<string>();
  const report = <EventId extends keyof AnalyticsEventMap>(
    eventId: EventId,
    data: AnalyticsEventMap[EventId],
  ) => {
    try {
      dependencies.analytics.report(eventId, data);
    } catch {
      return;
    }
  };
  const exerciseKind = analyticsExerciseKind(dependencies.session.exerciseKind);
  const duration = () => {
    const elapsed = (committedEndedAt ?? dependencies.session.startedAt)
      - dependencies.session.startedAt;
    if (!Number.isFinite(elapsed)) return 0;
    return Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.trunc(elapsed)));
  };
  dependencies.onActiveChange(true);
  const unsubscribe = controller.subscribe(() => {
    const next = controller.getState();
    if (!startReported && next.phase === "awaiting-answer") {
      startReported = true;
      report("training_start", {
        exercise_kind: exerciseKind,
        question_count: dependencies.questionCount,
      });
    }
    const attempt = next.pendingAttempt;
    if (next.phase === "persistence-blocked" && attempt
      && !reportedFailures.has(attempt.id)) {
      reportedFailures.add(attempt.id);
      report("runtime_failure", {
        stage: "attempt_save",
        error_code: "attempt_save_failed",
      });
    }
    if (next.phase === "feedback" && attempt?.inclusion === "included"
      && !reportedAttempts.has(attempt.id)) {
      reportedAttempts.add(attempt.id);
      if (attempt.isCorrect) correctCount += 1;
      report("training_answer", {
        exercise_kind: exerciseKind,
        question_index: next.includedCount,
        correct: attempt.isCorrect ? 1 : 0,
        replayed: attempt.cueReplayCount + attempt.promptReplayCount > 0 ? 1 : 0,
      });
    }
    if (!endReported && previous.phase !== "completed" && next.phase === "completed") {
      endReported = true;
      if (next.includedCount >= dependencies.questionCount) {
        report("training_complete", {
          exercise_kind: exerciseKind,
          question_count: dependencies.questionCount,
          correct_count: correctCount,
          duration_ms: duration(),
        });
      } else {
        report("training_exit", {
          exercise_kind: exerciseKind,
          answered_count: next.includedCount,
          question_count: dependencies.questionCount,
        });
      }
    }
    previous = next;
    if (active && next.phase === "completed") {
      active = false;
      dependencies.onActiveChange(false);
    }
  });

  return {
    controller,
    dispose() {
      unsubscribe();
      controller.dispose();
      if (active) {
        active = false;
        dependencies.onActiveChange(false);
      }
    },
  };
}
