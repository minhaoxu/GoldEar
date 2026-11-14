# Interval Task 2 Report

## Scope

Implemented Interval Plan Task 2 in the pure interval domain layer only:

- Added `src/features/interval/model.ts`
- Added `src/features/interval/model.test.ts`
- Added `src/features/interval/audio-plans.ts`
- Added `src/features/interval/audio-plans.test.ts`
- Updated `src/audio/types.ts`

Two narrow follow-on fixes were required to keep the repo green after refining `AudioPlanV1.assetVersion` to the literal `AssetVersion` type:

- Updated `src/features/scale-degree/feedback.ts`
- Updated `src/storage/db.test.ts`

No files under `resource/` were read, modified, staged, or committed.

## TDD Record

### RED

Command:

```bash
npm test -- src/features/interval
```

Observed failure:

```text
FAIL  src/features/interval/audio-plans.test.ts
Error: Failed to resolve import "./audio-plans"

FAIL  src/features/interval/model.test.ts
Error: Failed to resolve import "./model"
```

This was the expected red state because the interval modules did not exist yet.

### GREEN

Command:

```bash
npm test -- src/features/interval
```

Observed success:

```text
Test Files  2 passed (2)
Tests       26 passed (26)
```

## Full Verification

First full-check command:

```bash
npm run check
```

First result:

```text
src/features/scale-degree/feedback.ts(...): error TS2322: Type 'string' is not assignable to type '"piano-demo-v1"'.
src/storage/db.test.ts(...): error TS2322: Type '{ ... assetVersion: string ... }' is not assignable to type 'AudioPlanV1'.
```

Follow-up fixes:

- Narrowed `assetVersion` helper parameters in `src/features/scale-degree/feedback.ts`
- Annotated `promptPlan()` in `src/storage/db.test.ts` as `AudioPlanV1`

Final full-check command:

```bash
npm run check
```

Observed success:

```text
eslint .                           -> passed
vitest run                         -> 26 files, 256 tests passed
tsc -b && vite build               -> passed
```

## What Changed

- Added interval id/form/config/question domain types and labels.
- Added interval semitone mapping and config validation over the intersection of `questionRange` and `playableRange`.
- Added `IntervalGenerator` that constructs stable `{ intervalId, form }` pair objects once and feeds them to `ShuffleBag` to avoid cross-bag boundary repeats by reference equality.
- Added legal pair enumeration for melodic ascending, melodic descending, and harmonic forms.
- Added exact approved interval prompt timing, including one-event harmonic unison.
- Added focused interval tests for mappings, bag coverage, inverse ordering, range legality, edge-octave support, and prompt timing.

## Self-Review

- Validation checks every selected candidate/form combination against the playable/question intersection before generation.
- Generator remains pure: no UI, preferences, tonal cue, adapter, or feedback logic was added.
- `ShuffleBag` boundary-repeat protection is preserved because pair objects are created once in the constructor and reused.
- Harmonic `P1` produces exactly one event; all other harmonic intervals produce two simultaneous events.
- `resource/` remained untouched:

```bash
git status --short -- resource
```

```text
?? resource/
```

## Concerns

- The only scope expansion beyond the brief’s file list was the two tiny type-alignment fixes needed after refining `AudioPlanV1.assetVersion`; without them, `npm run check` could not pass.

## Review Fix

Applied the Important review fix by restoring `src/audio/types.ts` shared `AudioPlanV1.assetVersion` to `string`, removing the exported `AssetVersion` alias, keeping the strict `"piano-demo-v1"` literal only in interval-local contracts, and reverting the unrelated accommodations in:

- `src/features/scale-degree/feedback.ts`
- `src/storage/db.test.ts`

Focused verification command:

```bash
npm test -- src/features/interval
```

Observed result:

```text
Test Files  2 passed (2)
Tests       26 passed (26)
```

Full verification command:

```bash
npm run check
```

Observed result:

```text
eslint .                           -> passed
vitest run                         -> 26 files, 256 tests passed
tsc -b && vite build               -> passed
```
