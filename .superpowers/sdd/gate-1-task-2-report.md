# Golden Ear — Gate 1 Task 2 Report (Major Scale-Degree Generator + AudioPlans)

## Status

Complete ✅

- Base commit: `ca01d57`
- Task 2 commit: `88e5cfc`

## Files Changed

Created:

- `src/audio/types.ts`
- `src/domain/shuffle-bag.ts`
- `src/domain/shuffle-bag.test.ts`
- `src/features/scale-degree/model.ts`
- `src/features/scale-degree/model.test.ts`
- `src/features/scale-degree/hints.ts`
- `src/features/scale-degree/hints.test.ts`
- `src/features/scale-degree/feedback.ts`
- `src/features/scale-degree/feedback.test.ts`

Modified:

- `docs/verification/gate-1.md`

## Task 2 RED (Expected Failure)

Command:

`npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts`

Reason (expected):

- FAIL because the referenced modules did not yet exist (`Failed to resolve import "./shuffle-bag"`, `./model`, `./hints`, `./feedback"`).

Full RED output is preserved in `docs/verification/gate-1.md`.

## Task 2 GREEN (Targeted + Full + Lint + Build)

Commands and outputs:

- Targeted GREEN:

```
> goldear@0.0.0 test
> vitest run src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts

 RUN  v5.0.5 /Users/simon/playground/GoldEar

 Test Files  4 passed (4)
      Tests  20 passed (20)
   Start at  18:11:41
   Duration  588ms (environment 79%, setup 18%, transform 1%, tests 1%, import 1%, worker 1%)
```

- Full test:

```
> goldear@0.0.0 test
> vitest run

 RUN  v5.0.5 /Users/simon/playground/GoldEar

 Test Files  5 passed (5)
      Tests  30 passed (30)
   Start at  18:11:42
   Duration  580ms (environment 83%, setup 13%, transform 1%, tests 1%, import 1%, worker 1%)
```

- Lint:

```
> goldear@0.0.0 lint
> eslint .
```

- Build:

```
> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 58ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## What Was Implemented

### Audio Contracts

`src/audio/types.ts`:

- `AudioPlanV1` and `FeedbackPlanV1` exactly as required.
- Piano-only: `InstrumentId = "piano"`.

### ShuffleBag

`src/domain/shuffle-bag.ts`:

- Generic `ShuffleBag<T>` with injected RNG.
- Fisher–Yates shuffle.
- Bag boundary rule: when a new bag would start with the previous bag’s last item, it rotates once (shift+push) so the first item differs (when length >= 2).

### Scale Degree Generator + Validation

`src/features/scale-degree/model.ts`:

- `ScaleDegreeConfig`, `ScaleDegreeQuestion`, `validateScaleDegreeConfig`, `ScaleDegreeGenerator`.
- Consumes Task 1 primitives (`PitchClass`, `MajorDegree`, `MidiRange`, `midiForDegreeInRange`).
- Randomness and IDs injected into generator (`rng: () => number`, `id: () => string`).
- Validation rejects impossible configurations *before* generator construction:
  - fewer than 2 candidates -> `select-at-least-two-candidates`
  - candidate with no legal pitch in the playable/question intersection -> `candidate-has-no-legal-pitch` (with `candidate`)
  - hint kind without legal anchor in playable range -> `hint-has-no-legal-anchor`
  - invalid range ordering / disjoint ranges -> explicit rejection reasons
- Generator does not “retry” impossible configs; it throws on construction if validation fails.

### Deterministic Cue + Prompt Plans (Spec 5.3/5.4)

`src/features/scale-degree/hints.ts`:

- `findCueAnchor` implements “closest to MIDI 60; ties choose lower” among legal tonic anchors that can contain the entire hint.
- Hint timings:
  - tonic: duration 800ms
  - scale: 15 notes, duration 250ms each, start step 300ms
  - I–V–I: triads, 700ms each chord, start step 850ms
- Prompt plan: single note 900ms, velocity `0.8`.
- Generator offsets prompt start time to `cueEnd + 400ms` (silence gap), matching 5.4.

### Feedback Plans (Spec 9.1)

`src/features/scale-degree/feedback.ts`:

- Returns in order:
  1) selected-answer
  2) correct-answer
  3) alternating (2 rounds)
  4) reference-and-correct (tonic then correct)
- Uses same tonic and instrument/asset as the question, and chooses the nearest legal octave (pitch-class match) to the original target MIDI within `playableRange`.
- Event timing for feedback sequences: 900ms note duration + 400ms gap between notes.

## Test Coverage Against Requirements

- All 12 tonics: covered in `hints.test.ts` (anchor existence) and `model.test.ts` (generator+validation loops).
- All 7 degrees: covered in `model.test.ts` (candidate set `[1..7]`, repeated generation).
- All 3 hint kinds: covered in both `hints.test.ts` and `model.test.ts`.
- Range inclusivity and edge handling:
  - `validateScaleDegreeConfig` rejects candidates with no pitch in intersection.
  - Feedback tests cover `PIANO_RANGE.minMidi` and `PIANO_RANGE.maxMidi` selection.
- Transposition equivalence:
  - Hints: midi shifts for all hint kinds.
  - Generator: deterministic, same degrees chosen and all cue midis and targets shift by same semitone delta.
- Deterministic cue anchor/timings and deterministic prompt timing offset:
  - cue shape/timing checks in `hints.test.ts`
  - prompt startMs = cueEnd + 400 check in `model.test.ts`
- Cross-bag non-repeat: tested in `shuffle-bag.test.ts` and `model.test.ts`.

## Git Status / Hygiene

- `git status --porcelain` after commit:
  - `?? resource/` remains untracked (intentionally user-owned). No files under `resource/` were staged or committed.

## Self-Review Against Brief / Spec

- ✅ Pure domain generation + AudioPlan construction only; no WebAudio nodes, UI, storage, synth, or Bass terms.
- ✅ Uses Task 1 primitives from `src/domain/music.ts` (no pitch logic duplication).
- ✅ Piano-only (`instrumentId: "piano"`, `assetVersion: "piano-demo-v1"`).
- ✅ Randomness and IDs injected into generator (tests use deterministic sequences).
- ✅ Config validation rejects impossible configs before generator construction; generator does not retry.
- ✅ Cue timings and anchor algorithm implemented per design sections 5.3/5.4.
- ✅ Feedback ordering matches spec 9.1 and brief.
- ✅ Evidence appended to `docs/verification/gate-1.md` without altering Task 1 evidence.
- ✅ Ran targeted tests, full tests, lint, and build; outputs recorded (see verification + above).

## Concerns / Follow-ups

- `ScaleDegreeGenerator` currently uses a fixed internal `PIANO_PLAYABLE_RANGE` constant. If/when instrument manifests become available, this should likely be supplied from outside (e.g., selected sample manifest playable range).
- `docs/verification/gate-1.md` Task 2 GREEN section was updated once after adding more property tests (counts changed). It now matches the latest verified run, but the earlier 18-test snippet is no longer present.

