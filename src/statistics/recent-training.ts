import type {
  AttemptV1,
  ExerciseKind,
  QuestionCount,
  SessionV1,
} from "../session/types";

export type TrendPoint = Readonly<{
  sessionId: string;
  completedAt: number;
  questionCount: QuestionCount;
  correctCount: number;
  score: number;
}>;

export type TrainingTypeStats = Readonly<{
  exerciseKind: ExerciseKind;
  savedAttemptCount: number;
  points: readonly TrendPoint[];
}>;

function isValidAttempt(attempt: AttemptV1, exerciseKind: ExerciseKind): boolean {
  return (
    attempt.inclusion === "included" &&
    attempt.excludedReason === null &&
    attempt.userAnswer != null &&
    attempt.isCorrect != null &&
    attempt.responseMs != null &&
    attempt.answeredAt != null &&
    attempt.question.exerciseKind === exerciseKind
  );
}

type AttemptSummary = {
  attemptCount: number;
  correctCount: number;
};

export function buildTrainingTypeStats(
  input: Readonly<{
    exerciseKind: ExerciseKind;
    sessions: readonly SessionV1[];
    attempts: readonly AttemptV1[];
    limit?: number;
  }>,
): TrainingTypeStats {
  const attemptsBySessionId = new Map<string, AttemptSummary>();
  let savedAttemptCount = 0;

  for (const attempt of input.attempts) {
    if (!isValidAttempt(attempt, input.exerciseKind)) continue;
    savedAttemptCount += 1;
    const summary = attemptsBySessionId.get(attempt.sessionId) ?? {
      attemptCount: 0,
      correctCount: 0,
    };
    summary.attemptCount += 1;
    if (attempt.isCorrect) summary.correctCount += 1;
    attemptsBySessionId.set(attempt.sessionId, summary);
  }

  const points: TrendPoint[] = [];
  for (const session of input.sessions) {
    if (session.exerciseKind !== input.exerciseKind) continue;
    if (session.questionCount === undefined) continue;
    if (typeof session.endedAt !== "number") continue;

    const summary = attemptsBySessionId.get(session.id);
    if (!summary) continue;
    if (summary.attemptCount !== session.questionCount) continue;

    points.push({
      sessionId: session.id,
      completedAt: session.endedAt,
      questionCount: session.questionCount,
      correctCount: summary.correctCount,
      score: summary.correctCount / session.questionCount,
    });
  }

  const sortedPoints = [...points].sort((left, right) => {
    const completedAtDiff = left.completedAt - right.completedAt;
    if (completedAtDiff !== 0) return completedAtDiff;
    if (left.sessionId < right.sessionId) return -1;
    if (left.sessionId > right.sessionId) return 1;
    return 0;
  });

  const limit = Math.max(0, input.limit ?? 10);
  const limitedPoints = sortedPoints.slice(Math.max(0, sortedPoints.length - limit));

  return {
    exerciseKind: input.exerciseKind,
    savedAttemptCount,
    points: limitedPoints,
  };
}

