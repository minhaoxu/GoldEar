import type { AttemptV1 } from "../session/types";

export type FingerprintSummary = Readonly<{
  includedCount: number;
  correctCount: number;
  accuracy: number;
}>;

function isIncludedAttempt(attempt: AttemptV1): boolean {
  return (
    attempt.inclusion === "included" &&
    attempt.excludedReason === null &&
    attempt.userAnswer !== null &&
    attempt.isCorrect !== null &&
    attempt.responseMs !== null &&
    attempt.answeredAt !== null
  );
}

export function summarizeFingerprint(attempts: readonly AttemptV1[]): FingerprintSummary {
  let includedCount = 0;
  let correctCount = 0;

  for (const attempt of attempts) {
    if (!isIncludedAttempt(attempt)) continue;
    includedCount += 1;
    if (attempt.isCorrect) correctCount += 1;
  }

  return {
    includedCount,
    correctCount,
    accuracy: includedCount === 0 ? 0 : correctCount / includedCount,
  };
}
