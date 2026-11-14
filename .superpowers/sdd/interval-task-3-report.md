# Interval Task 3 Report

## Status

Implemented the shared `TrainingExercise` adapter boundary for scale-degree and interval training while preserving the existing reducer, interruption recovery, persistence reconciliation, exit locking, and scale-degree feedback behavior.

`resource/` remained untouched. `git diff --name-only -- resource` produced no output, and `git status --short` still shows only the pre-existing untracked `resource/` directory.

## Files

- `src/session/exercise.ts`
- `src/session/use-training-session.ts`
- `src/session/use-training-session.test.tsx`
- `src/features/scale-degree/exercise.ts`
- `src/features/scale-degree/exercise.test.ts`
- `src/features/interval/exercise.ts`
- `src/features/interval/exercise.test.ts`
- `src/features/interval/feedback.ts`
- `src/features/interval/feedback.test.ts`
- `src/audio/types.ts`
- `src/app/App.tsx`
- `src/ui/TrainingScreen.tsx`
- `src/ui/TrainingScreen.test.tsx`

## RED

Command:

```bash
npm test -- src/session/use-training-session.test.tsx src/features/scale-degree/exercise.test.ts src/features/interval/exercise.test.ts src/features/interval/feedback.test.ts
```

Output:

```text
FAIL  src/session/use-training-session.test.tsx
Error: Failed to resolve import "../features/interval/exercise"

FAIL  src/features/interval/exercise.test.ts
Error: Failed to resolve import "./exercise"

FAIL  src/features/interval/feedback.test.ts
Error: Failed to resolve import "./feedback"

FAIL  src/features/scale-degree/exercise.test.ts
Error: Failed to resolve import "./exercise"

Test Files  4 failed (4)
Tests       no tests
```

## GREEN

Focused adapter/session command:

```bash
npm test -- src/session/use-training-session.test.tsx src/features/scale-degree/exercise.test.ts src/features/interval/exercise.test.ts src/features/interval/feedback.test.ts
```

Output:

```text
Test Files  4 passed (4)
Tests       92 passed (92)
```

Feature/lifecycle slice command:

```bash
npm test -- src/session src/features/scale-degree src/features/interval
```

Output:

```text
Test Files  10 passed (10)
Tests       156 passed (156)
```

Full verification command:

```bash
npm run check
```

Output:

```text
eslint .                                  OK
vitest run                                29 passed, 262 passed
tsc -b && vite build                      OK
PWA generateSW completed
```

## Self-Review

- Kept `useTrainingSession` generic with one small `exercise` dependency and left reducer/state transitions unchanged.
- Preserved string-based answer persistence and only build feedback for wrong answers.
- Interval feedback preserves original form, constrains selection to `questionRange ∩ playableRange`, chooses the closest legal start with a Chinese note only when adjusted, and keeps the original-question/correct-answer/alternating controls.
- Added only the minimal `App` and `TrainingScreen` API updates needed to compile against the new session contract.

## Concerns

- Feedback-plan `note` is now stored correctly, but the training UI does not render it yet; that appears intentionally deferred to later UI work.
- Interval fingerprint generation is still intentionally out of scope for this task; tests use a manual interval session fixture per the brief.

## Task 3 Fix: Invalid Arbitrary Answers

### Root Cause

The generic string-based `answer()` API in `useTrainingSession` delegated wrong-answer feedback directly to each adapter. Both adapters then cast unchecked strings into exercise-specific types, which meant invalid scale-degree strings could fall through to low-level numeric feedback logic and invalid interval strings could be accepted even when they were not in the configured candidate set.

### Fix

- `createScaleDegreeExercise()` now validates the selected string against its configured `answerOptions` before numeric casting and throws `Error("invalid-answer")` for invalid values.
- `createIntervalExercise()` now validates the selected string against its configured `answerOptions` before interval casting/building feedback and throws `Error("invalid-answer")` for invalid values, including globally-known interval IDs not enabled in the current config.
- `useTrainingSession` now benefits from that adapter rejection path naturally: invalid answers reject before reducer transition/persistence, keep the state in `awaiting-answer`, and never call `db.saveAttempt`.

### RED

Focused failing command:

```bash
npm test -- src/session/use-training-session.test.tsx src/features/scale-degree/exercise.test.ts src/features/interval/exercise.test.ts
```

Output:

```text
FAIL  src/session/use-training-session.test.tsx > useTrainingSession > rejects an invalid scale-degree answer before transition or persistence
AssertionError: promise resolved "undefined" instead of rejecting

FAIL  src/session/use-training-session.test.tsx > useTrainingSession > rejects an invalid interval answer before transition or persistence
AssertionError: promise resolved "undefined" instead of rejecting

FAIL  src/features/interval/exercise.test.ts > interval exercise > rejects a globally known interval id when it is not configured for this exercise
AssertionError: expected [Function] to throw an error

FAIL  src/features/scale-degree/exercise.test.ts > scale-degree exercise > rejects an invalid selected answer string before feedback casting
Expected: "invalid-answer"
Received: "No legal pitch in playableRange for pitch class"
```

### GREEN

Focused adapter/session command:

```bash
npm test -- src/session/use-training-session.test.tsx src/features/scale-degree/exercise.test.ts src/features/interval/exercise.test.ts
```

Output:

```text
Test Files  3 passed (3)
Tests       94 passed (94)
```

Full verification command:

```bash
npm run check
```

Output:

```text
eslint .                                  OK
vitest run                                29 passed, 266 passed
tsc -b && vite build                      OK
PWA generateSW completed
```

### Additional Notes

- Minor finding noted only: interval feedback tests still do not fully pin descending/harmonic/tie-break exact pairs.
- Minor finding noted only: UI consumption of the new exercise metadata remains intentionally deferred to Task 5.
