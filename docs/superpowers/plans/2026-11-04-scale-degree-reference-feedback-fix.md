# Scale-Degree Reference Feedback Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make “播放主音与正确音级” preserve the ascending major scale-degree relationship at every legal octave.

**Architecture:** Keep feedback construction pure and local to the existing scale-degree feature. Select a legal tonic/correct pair as a unit, minimizing the correct note's octave distance from the question target without changing other feedback plans.

**Tech Stack:** TypeScript 6.0.3, Vitest 5.0.5, React 19.3.1, native Web Audio API.

## Global Constraints

- MVP v1 remains piano-only; do not add bass, synth, intervals, humming or native packaging.
- `resource/` is user-owned and must remain untracked and unmodified.
- Keep the existing `FeedbackPlanV1`, persisted attempt schema and UI copy unchanged.
- Use a genuine RED → GREEN TDD cycle and preserve the failure evidence.
- Do not weaken browser assertions or expand the existing WebKit skips.

---

### Task 1: Preserve the ascending tonic-to-correct interval

**Files:**
- Modify: `src/features/scale-degree/feedback.ts`
- Test: `src/features/scale-degree/feedback.test.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: `majorDegreeOffset(degree)`, `ScaleDegreeQuestion`, `MidiRange`.
- Produces: the existing `buildScaleDegreeFeedback(...)` return type with a corrected `reference-and-correct` plan.

- [ ] **Step 1: Write the failing high-degree regression test**

Add a table-driven test for C-major targets G4, A4 and B4:

```ts
it.each([
  [5, 67, [60, 67]],
  [6, 69, [60, 69]],
  [7, 71, [60, 71]],
] as const)("keeps C-major degree %s ascending from tonic", (degree, target, expected) => {
  const result = buildScaleDegreeFeedback(questionWithTarget(target, degree), 2, PIANO_RANGE);
  expect(result[3].plan.events.map((event) => event.midi)).toEqual(expected);
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run:

```bash
npm test -- src/features/scale-degree/feedback.test.ts
```

Expected: the new degree 5, 6 and 7 cases fail with descending pairs such as
`[72, 67]`, `[72, 69]` and `[72, 71]`.

- [ ] **Step 3: Add all-tonic/all-degree and low-boundary tests while still RED**

Cover all 12 pitch classes and degrees 1–7. For every generated reference pair,
assert both pitches are in range and:

```ts
correctMidi - tonicMidi === majorDegreeOffset(degree)
```

Add a low-boundary case where the original correct target cannot retain a tonic
below it; assert that the whole pair moves up an octave while keeping the exact
ascending interval.

- [ ] **Step 4: Implement the minimal pair selector**

In `feedback.ts`, enumerate tonic MIDI candidates whose pitch class matches the
question tonic and whose `tonicMidi + offset` remains in `playableRange`. Sort
the resulting pairs by absolute distance between their correct MIDI and
`question.targetMidi`, then by lower correct MIDI. Use the selected pair only
for `reference-and-correct`:

```ts
const [referenceTonicMidi, referenceCorrectMidi] = nearestAscendingDegreePair(
  question.tonicPitchClass,
  question.correctAnswer,
  question.targetMidi,
  playableRange,
);
```

Keep `selectedMidi`, `correctMidi`, `tonicMidi` behavior for the other existing
plans unchanged, removing the old standalone `tonicMidi` only if it becomes
unused.

- [ ] **Step 5: Run focused GREEN verification**

Run:

```bash
npm test -- src/features/scale-degree/feedback.test.ts src/features/scale-degree/model.test.ts src/domain/music.test.ts src/audio/sample-loader.test.ts src/audio/audio-engine.test.ts
```

Expected: all focused tests pass.

- [ ] **Step 6: Run repository verification**

Run:

```bash
npm run check
npm run e2e -- --project=chromium
git diff --check
```

Expected: lint, all unit/integration tests, TypeScript build, PWA build and all
five Chromium scenarios pass; the working diff has no whitespace errors.

- [ ] **Step 7: Record evidence and commit**

Append the RED/GREEN outputs and behavior boundary to
`docs/verification/gate-1.md`, then commit only the two source/test files and
tracked documentation:

```bash
git add src/features/scale-degree/feedback.ts src/features/scale-degree/feedback.test.ts docs/verification/gate-1.md
git commit -m "fix: preserve scale-degree reference direction"
```
