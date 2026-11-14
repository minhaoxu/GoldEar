# Interval Training Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add complete piano interval-name training while removing unlimited sessions and preserving the proven scale-degree/audio/persistence lifecycle.

**Architecture:** Keep one reducer and one `useTrainingSession` lifecycle. Introduce a small exercise adapter that returns versioned `QuestionV1` snapshots, answer labels, and wrong-answer feedback; implement scale-degree and interval adapters behind it. Interval domain generation remains pure and uses the existing `ShuffleBag` and `AudioPlanV1` boundary.

**Tech Stack:** React 19.3.1, TypeScript 6.0.3, Vitest 5, Testing Library, IndexedDB via idb 8, Web Audio plans, Playwright 1.64.

## Global Constraints

- Work directly on `master`; do not create a worktree.
- Follow real RED → minimal GREEN → refactor for every task and preserve the RED command/output in the task report.
- Do not read, modify, upload, stage, or commit `resource/`.
- Use only the existing `piano` / `piano-demo-v1` path; do not add Bass, synth, humming, or new audio assets.
- Training counts are exactly `10 | 20 | 50`; remove `unlimited` from types, preferences, UI, fixtures, and behavior.
- Do not deploy to CloudBase or package a native mobile application.
- Do not add runtime dependencies.
- Keep iPhone Safari/PWA audio-session initialization and existing interruption recovery behavior unchanged.
- Each task requires an independent spec review and code-quality review before moving on.

---

### Task 1: Make Fixed Session Length an Explicit Persisted Contract

**Files:**
- Modify: `src/session/types.ts`
- Modify: `src/features/scale-degree/model.ts`
- Modify: `src/storage/preferences.ts`
- Modify: `src/ui/ScaleDegreeConfig.tsx`
- Modify: `src/session/reducer.ts`
- Modify: `src/session/use-training-session.ts`
- Modify: `src/app/App.tsx`
- Modify tests and fixtures that currently mention `unlimited`

**Interfaces:**
- Produces: `QuestionCount = 10 | 20 | 50`.
- Produces: optional legacy-compatible `SessionV1.questionCount?: QuestionCount`; every newly created app session supplies it.
- Preserves: old stored sessions without `questionCount` remain readable.

- [ ] **Step 1: Write failing fixed-count contract tests**

Add focused assertions to `src/ui/ScaleDegreeConfig.test.tsx`, `src/session/reducer.test.ts`, `src/session/use-training-session.test.tsx`, and `src/app/App.test.tsx`:

```tsx
it("offers only 10, 20, and 50 question sessions", () => {
  render(<ScaleDegreeConfig initialConfig={DEFAULT_SCALE_DEGREE_CONFIG} onStart={vi.fn()} />);
  expect(screen.getByRole("radio", { name: "10题" })).toBeVisible();
  expect(screen.getByRole("radio", { name: "20题" })).toBeVisible();
  expect(screen.getByRole("radio", { name: "50题" })).toBeVisible();
  expect(screen.queryByRole("radio", { name: "不限" })).not.toBeInTheDocument();
});

it("keeps a fixed session unfinished when the user exits early", () => {
  const state = createTrainingState(session({ questionCount: 10 }), 10);
  expect(trainingReducer(state, { type: "EXIT" }).session.endedAt).toBeNull();
});

it("persists the selected target on every newly created session", async () => {
  const createSession = vi.spyOn(db, "createSession");
  render(<App createAudio={() => fakeAudio()} openDb={async () => db}
    randomUUID={() => "session-10"} />);
  await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  await screen.findByRole("button", { name: "1级" });
  expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
    id: "session-10", questionCount: 10,
  }));
});
```

Update compile-time fixtures so a deliberate `"unlimited"` assignment is rejected:

```ts
// @ts-expect-error unlimited sessions were removed from the product contract
const removedCount: QuestionCount = "unlimited";
void removedCount;
```

- [ ] **Step 2: Run the focused tests and verify RED**

Run:

```bash
npm test -- src/ui/ScaleDegreeConfig.test.tsx src/session/reducer.test.ts src/session/use-training-session.test.tsx src/app/App.test.tsx
```

Expected: FAIL because `QuestionCount` and `SessionV1.questionCount` do not exist and the UI still renders “不限”.

- [ ] **Step 3: Implement the fixed-count contract minimally**

In `src/session/types.ts` define and use:

```ts
export type QuestionCount = 10 | 20 | 50;

export type SessionV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  exerciseKind: ExerciseKind;
  normalizedConfig: ConfigFingerprintPayloadV1;
  configFingerprint: string;
  questionCount?: QuestionCount;
  startedAt: number;
  endedAt: number | null;
}>;
```

Change both `ScaleDegreeConfig.questionCount` and `TrainingState.questionCount` to `QuestionCount`. Remove every `unlimited` branch. Completion becomes the single condition:

```ts
const finalQuestion = state.includedCount >= state.questionCount;
```

Render only `[10, 20, 50] as const` in `ScaleDegreeConfig`. New sessions created by `App` must copy `nextConfig.questionCount` into the session record. Keep the field optional only so legacy IndexedDB values remain type-safe at the read boundary.

In `use-training-session.test.tsx`, change `realDbFixture()` to default to `10`, delete scenarios whose asserted product behavior is “finish an unlimited session on exit”, and retain their concurrency coverage with fixed-session expectations: reconcile any in-flight creation/write, do not call `finishSession` before the target is reached, and call it exactly once after the final included attempt. Rename the two App tests that currently mention unlimited sessions and remove their click on the deleted “不限” radio.

- [ ] **Step 4: Run focused tests, then the complete baseline**

Run:

```bash
npm test -- src/ui/ScaleDegreeConfig.test.tsx src/session/reducer.test.ts src/session/use-training-session.test.tsx src/app/App.test.tsx
npm run check
```

Expected: all focused tests pass; the full lint/test/build baseline passes with no `unlimited` references under `src/` except the intentional compile-time rejection text.

- [ ] **Step 5: Commit Task 1**

```bash
git add src
git commit -m "refactor: use fixed training session lengths"
```

Before committing, verify `git status --short` still lists `?? resource/` and no path under `resource/` is staged.

---

### Task 2: Generate and Validate All Supported Interval Questions

**Files:**
- Create: `src/features/interval/model.ts`
- Create: `src/features/interval/model.test.ts`
- Create: `src/features/interval/audio-plans.ts`
- Create: `src/features/interval/audio-plans.test.ts`
- Modify: `src/audio/types.ts`

**Interfaces:**
- Produces: `INTERVAL_IDS`, `INTERVAL_LABELS`, `IntervalId`, `IntervalForm`, `IntervalConfig`, `IntervalQuestion`, `intervalSemitones()`, `validateIntervalConfig()`, and `IntervalGenerator`.
- Produces: `buildIntervalPlan()` for prompt and feedback construction.
- Consumes: `MidiRange`, `ShuffleBag`, `AudioPlanV1`, `QuestionCount`.

- [ ] **Step 1: Write failing interval-domain tests**

Create `src/features/interval/model.test.ts` with these local fixtures and explicit mapping/generation assertions:

```ts
const PLAYABLE_RANGE = { minMidi: 48, maxMidi: 84 } as const;

function intervalConfig(overrides: Partial<IntervalConfig> = {}): IntervalConfig {
  return {
    candidateSet: ["m3", "M3"],
    forms: ["melodicAscending"],
    questionRange: PLAYABLE_RANGE,
    instrumentId: "piano",
    assetVersion: "piano-demo-v1",
    questionCount: 10,
    ...overrides,
  };
}

function sequentialIds(): () => string {
  let next = 0;
  return () => `interval-question-${next += 1}`;
}

it.each([
  ["P1", 0], ["m2", 1], ["M2", 2], ["m3", 3], ["M3", 4],
  ["P4", 5], ["TT", 6], ["P5", 7], ["m6", 8], ["M6", 9],
  ["m7", 10], ["M7", 11], ["P8", 12],
] as const)("maps %s to %i semitones", (id, semitones) => {
  expect(intervalSemitones(id)).toBe(semitones);
});

it("emits each legal interval/form pair once per bag", () => {
  const generator = new IntervalGenerator(intervalConfig({
    candidateSet: ["m3", "M3"],
    forms: ["melodicAscending", "harmonic"],
  }), PLAYABLE_RANGE, () => 0, sequentialIds());
  expect(Array.from({ length: 4 }, () => {
    const question = generator.next();
    return `${question.correctAnswer}:${question.form}`;
  }).sort()).toEqual([
    "M3:harmonic", "M3:melodicAscending",
    "m3:harmonic", "m3:melodicAscending",
  ]);
});
```

Add cases proving ascending and descending are inverse orderings, every MIDI lies inside the range, P8 works at both inclusive edges, fewer than two candidates fails, no forms fails, and a selected pair with no legal start fails before generation.

Create `src/features/interval/audio-plans.test.ts`:

```ts
it("uses the approved melodic timing", () => {
  expect(buildIntervalPlan("melodicAscending", 60, 64).events).toEqual([
    { midi: 60, startMs: 0, durationMs: 750, velocity: 0.8 },
    { midi: 64, startMs: 950, durationMs: 750, velocity: 0.8 },
  ]);
});

it("uses one event for harmonic unison", () => {
  expect(buildIntervalPlan("harmonic", 60, 60).events).toEqual([
    { midi: 60, startMs: 0, durationMs: 1000, velocity: 0.8 },
  ]);
});
```

- [ ] **Step 2: Run interval tests and verify RED**

Run:

```bash
npm test -- src/features/interval
```

Expected: FAIL because the interval modules do not exist.

- [ ] **Step 3: Implement interval types, validation, plans, and generator**

Define the public contracts exactly:

```ts
export const INTERVAL_IDS = [
  "P1", "m2", "M2", "m3", "M3", "P4", "TT",
  "P5", "m6", "M6", "m7", "M7", "P8",
] as const;

export type IntervalId = (typeof INTERVAL_IDS)[number];
export type IntervalForm = "melodicAscending" | "melodicDescending" | "harmonic";

export type IntervalConfig = Readonly<{
  candidateSet: readonly IntervalId[];
  forms: readonly IntervalForm[];
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: "piano-demo-v1";
  questionCount: QuestionCount;
}>;

export type IntervalQuestion = Readonly<{
  id: string;
  correctAnswer: IntervalId;
  form: IntervalForm;
  firstMidi: number;
  secondMidi: number;
  questionRange: MidiRange;
  cuePlan: null;
  promptPlan: AudioPlanV1;
}>;
```

Build a stable array of `{ intervalId, form }` objects once in the generator constructor and pass it to `ShuffleBag`, so reference equality prevents a boundary repeat. For each emitted pair, enumerate every legal first/second MIDI pair inside the intersection of `questionRange` and `playableRange`, choose uniformly using the injected RNG, and build its `AudioPlanV1` with `buildIntervalPlan()`.

- [ ] **Step 4: Run interval tests and complete checks**

Run:

```bash
npm test -- src/features/interval
npm run check
```

Expected: all interval tests and the existing full suite pass.

- [ ] **Step 5: Commit Task 2**

```bash
git add src/features/interval src/audio/types.ts
git commit -m "feat: generate interval training questions"
```

---

### Task 3: Adapt Both Exercises to One Training Lifecycle

**Files:**
- Create: `src/session/exercise.ts`
- Create: `src/features/scale-degree/exercise.ts`
- Create: `src/features/scale-degree/exercise.test.ts`
- Create: `src/features/interval/exercise.ts`
- Create: `src/features/interval/exercise.test.ts`
- Create: `src/features/interval/feedback.ts`
- Create: `src/features/interval/feedback.test.ts`
- Modify: `src/session/use-training-session.ts`
- Modify: `src/session/use-training-session.test.tsx`
- Modify: `src/audio/types.ts`

**Interfaces:**
- Produces: `TrainingExercise` and `AnswerOption`.
- Produces: `createScaleDegreeExercise()` and `createIntervalExercise()`.
- Changes: `useTrainingSession` consumes `exercise: TrainingExercise`; `answer(answer: string)` replaces the degree-only API.

- [ ] **Step 1: Write failing adapter and generic-session tests**

Define an `INTERVAL_SESSION` fixture in `src/features/interval/exercise.test.ts` with `exerciseKind: "interval"`, an interval `ConfigFingerprintPayloadV1`, `questionCount: 10`, and the existing session timestamps. Then define expected behavior before the interface exists:

```ts
it("snapshots an interval question without a tonal cue", () => {
  const exercise = createIntervalExercise(
    DEFAULT_INTERVAL_CONFIG, PLAYABLE_RANGE, () => 0, () => "q-1",
  );
  expect(exercise.nextQuestion(INTERVAL_SESSION)).toMatchObject({
    exerciseKind: "interval",
    correctAnswer: "P1",
    cuePlan: null,
    musicMetadata: { form: "melodicAscending", firstMidi: 48, secondMidi: 48 },
  });
});

it("accepts a string answer and persists an interval attempt", async () => {
  const fixture = deps(createIntervalExercise(
    DEFAULT_INTERVAL_CONFIG, PLAYABLE_RANGE, () => 0, () => "q-1",
  ), INTERVAL_SESSION);
  const { result } = renderHook(() => useTrainingSession(fixture.deps));
  await act(() => result.current.start());
  await act(() => result.current.answer("m3"));
  expect(fixture.db.saveAttempt).toHaveBeenCalledWith(
    expect.objectContaining({ userAnswer: "m3" }),
  );
});
```

Update the existing `deps()` helper in `use-training-session.test.tsx` to accept `(exercise: TrainingExercise = scaleExerciseFixture, session: SessionV1 = sessionData)` and return those values in the hook dependencies. The current fake audio already resolves playback as `"completed"`, so no wrapper or manual playback completion helper is required.

In `feedback.test.ts`, assert the exact four controls and the adjustment notice:

```ts
expect(buildIntervalFeedback(question, "M7", playableRange)).toMatchObject([
  { kind: "original-question" },
  { kind: "selected-answer", note: expect.stringContaining("起点") },
  { kind: "correct-answer" },
  { kind: "alternating" },
]);
```

Also retain an explicit scale-degree adapter regression that snapshots the same cue, target MIDI, correct answer, and four existing feedback plans.

- [ ] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm test -- src/session/use-training-session.test.tsx src/features/scale-degree/exercise.test.ts src/features/interval/exercise.test.ts src/features/interval/feedback.test.ts
```

Expected: FAIL because the exercise adapters and generic answer API do not exist.

- [ ] **Step 3: Implement the minimal adapter boundary**

Create `src/session/exercise.ts`:

```ts
export type AnswerOption = Readonly<{ value: string; label: string }>;

export type TrainingExercise = Readonly<{
  kind: ExerciseKind;
  title: string;
  awaitingAnswerText: string;
  promptReplayLabel: string;
  answerOptions: readonly AnswerOption[];
  answerLabel(answer: string): string;
  nextQuestion(session: SessionV1): QuestionV1;
  buildFeedback(question: QuestionV1, selected: string): readonly FeedbackPlanV1[];
}>;
```

Add optional `note?: string` to `FeedbackPlanV1`. Move scale-degree snapshot and feedback conversion out of `useTrainingSession` into `createScaleDegreeExercise`. Implement `createIntervalExercise` using `IntervalGenerator`; it writes `form`, `firstMidi`, `secondMidi`, and `questionRange` into `musicMetadata`.

Change session dependencies to:

```ts
type Deps = {
  audio: AudioEngine;
  db: GoldenEarDb;
  exercise: TrainingExercise;
  now: () => number;
  session: SessionV1;
  questionCount: QuestionCount;
};
```

`playQuestion()` calls `deps.exercise.nextQuestion(deps.session)`. `answer(answer: string)` calls `deps.exercise.buildFeedback(question, answer)` only for wrong answers; reducer and persisted attempts remain string-based.

- [ ] **Step 4: Run adapter/session tests and full checks**

Run:

```bash
npm test -- src/session src/features/scale-degree src/features/interval
npm run check
```

Expected: all adapter and lifecycle tests pass; all pre-existing interruption/persistence tests remain green.

- [ ] **Step 5: Commit Task 3**

```bash
git add src/session src/features src/audio/types.ts
git commit -m "refactor: share training lifecycle across exercises"
```

---

### Task 4: Add Interval Configuration and Persist Its Last Successful Setup

**Files:**
- Create: `src/ui/IntervalConfig.tsx`
- Create: `src/ui/IntervalConfig.test.tsx`
- Modify: `src/storage/preferences.ts`
- Modify: `src/storage/preferences.test.ts`
- Modify: `src/statistics/fingerprint.ts`
- Modify: `src/statistics/fingerprint.test.ts`

**Interfaces:**
- Produces: `DEFAULT_INTERVAL_CONFIG`.
- Changes: overload `loadLastConfig()` and `saveLastConfig()` for both exercise kinds.
- Changes: `fingerprintConfig()` accepts scale-degree and interval sources; interval fingerprints normalize candidate and form order.

- [ ] **Step 1: Write failing config, preference, and fingerprint tests**

```tsx
it("submits all 13 intervals, ascending form, and 10 questions by default", async () => {
  const onStart = vi.fn();
  render(<IntervalConfig initialConfig={DEFAULT_INTERVAL_CONFIG} onStart={onStart} />);
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  expect(onStart).toHaveBeenCalledWith(expect.objectContaining({
    candidateSet: INTERVAL_IDS,
    forms: ["melodicAscending"],
    questionCount: 10,
  }));
});

it("rejects fewer than two candidates", async () => {
  render(<IntervalConfig initialConfig={{
    ...DEFAULT_INTERVAL_CONFIG, candidateSet: ["P1"],
  }} onStart={vi.fn()} />);
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("至少选择两个候选音程");
});

it("rejects zero playback forms", async () => {
  render(<IntervalConfig initialConfig={{
    ...DEFAULT_INTERVAL_CONFIG, forms: [],
  }} onStart={vi.fn()} />);
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("至少选择一种播放形式");
});

it("normalizes interval candidate and form order", async () => {
  expect(await fingerprintConfig(intervalSource({
    candidateSet: ["P5", "m3"], forms: ["harmonic", "melodicAscending"],
  }))).toEqual(await fingerprintConfig(intervalSource({
    candidateSet: ["m3", "P5"], forms: ["melodicAscending", "harmonic"],
  })));
});
```

Preference tests must prove a valid interval config round-trips, malformed values return `null`, and a rejected session start never overwrites the saved value.

- [ ] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Expected: FAIL because interval config UI, preference support, and interval fingerprint normalization do not exist.

- [ ] **Step 3: Implement config, safe preference overloads, and fingerprint normalization**

Use these defaults:

```ts
export const DEFAULT_INTERVAL_CONFIG: IntervalConfig = {
  candidateSet: INTERVAL_IDS,
  forms: ["melodicAscending"],
  questionRange: { minMidi: 48, maxMidi: 84 },
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  questionCount: 10,
};
```

Render checkboxes from `INTERVAL_IDS`/`INTERVAL_LABELS`, three form checkboxes, the same C3–C6 range controls, and 10/20/50 radios. Use `validateIntervalConfig()` on submit and map each reason to a concrete Chinese message.

Add TypeScript overloads so `loadLastConfig(storage, "interval")` returns `IntervalConfig | null` and `loadLastConfig(storage, "scale-degree")` remains `ScaleDegreeConfig | null`. Validate parsed JSON before returning it.

For interval fingerprints set `tonicPitchClass` and `hintKind` to `null`, sort candidates by `INTERVAL_IDS`, sort forms as ascending/descending/harmonic, and use `generatorVersion: "interval-v1"`, `scoringVersion: "scoring-v1"`.

- [ ] **Step 4: Run focused and complete checks**

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
npm run check
```

Expected: all tests pass and no existing scale-degree fingerprint changes.

- [ ] **Step 5: Commit Task 4**

```bash
git add src/ui/IntervalConfig.tsx src/ui/IntervalConfig.test.tsx src/storage src/statistics
git commit -m "feat: configure interval training"
```

---

### Task 5: Enable the Interval Flow in the Application UI

**Files:**
- Modify: `src/ui/HomeScreen.tsx`
- Modify: `src/ui/HomeScreen.test.tsx`
- Modify: `src/ui/TrainingScreen.tsx`
- Modify: `src/ui/TrainingScreen.test.tsx`
- Modify: `src/app/App.tsx`
- Modify: `src/app/App.test.tsx`
- Modify: `src/app/app.css`
- Modify: `src/test/ui-fixtures.ts`

**Interfaces:**
- Home screen exposes separate scale-degree and interval callbacks.
- Training screen consumes `TrainingExercise` presentation metadata and submits string answers.
- App can start either exercise while keeping one active-session/update boundary.

- [ ] **Step 1: Write failing UI and App integration tests**

```tsx
it("opens the enabled interval configuration from home", async () => {
  render(<App createAudio={() => fakeAudio()} openDb={openTestDb} />);
  await userEvent.click(screen.getByRole("button", { name: /音程/ }));
  expect(screen.getByRole("heading", { name: "配置音程训练" })).toBeVisible();
});

it("renders interval answer labels and only whole-question replay", async () => {
  render(<TrainingScreen session={intervalSession} exercise={intervalExercise} />);
  expect(screen.getByRole("button", { name: "小三度" })).toBeVisible();
  expect(screen.getByRole("button", { name: "重播整道音程" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "重播提示" })).not.toBeInTheDocument();
});

it("starts an interval session and persists interval metadata", async () => {
  const createSession = vi.spyOn(db, "createSession");
  const saveAttempt = vi.spyOn(db, "saveAttempt");
  render(<App createAudio={() => fakeAudio()} openDb={async () => db}
    random={() => 0} randomUUID={() => "interval-session"} />);
  await userEvent.click(screen.getByRole("button", { name: /音程/ }));
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  const firstAnswer = await screen.findByRole("button", { name: "纯一度" });
  await userEvent.click(firstAnswer);
  expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
    id: "interval-session", exerciseKind: "interval", questionCount: 10,
  }));
  expect(saveAttempt).toHaveBeenCalledWith(expect.objectContaining({
    userAnswer: "P1",
    question: expect.objectContaining({
      exerciseKind: "interval",
      musicMetadata: expect.objectContaining({
        form: "melodicAscending",
        firstMidi: expect.any(Number),
        secondMidi: expect.any(Number),
      }),
    }),
  }));
});
```

Also assert wrong-answer feedback labels, the optional start-adjustment note, answer buttons remaining hidden while audio plays, and scale-degree UI remaining unchanged.

- [ ] **Step 2: Run focused UI tests and verify RED**

```bash
npm test -- src/ui/HomeScreen.test.tsx src/ui/TrainingScreen.test.tsx src/app/App.test.tsx
```

Expected: FAIL because interval navigation is disabled and TrainingScreen is degree-specific.

- [ ] **Step 3: Implement App and shared training presentation**

Change `HomeScreen` props to:

```ts
type HomeScreenProps = {
  onConfigureScaleDegree: () => void;
  onConfigureInterval: () => void;
};
```

Replace the disabled interval card with an active callback. Add separate `scale-config` and `interval-config` views in `App`. Keep two config states loaded from their own preference keys. Factor the shared start transaction into one internal function that receives the validated config, fingerprint source, exercise adapter, and preference callback; it must still call `resumeFromUserGesture()` before the first unrelated await.

Update `TrainingScreen` to map `exercise.answerOptions`, call `session.answer(option.value)`, render `exercise.answerLabel()` for selected/correct results, show cue replay only when `question.cuePlan` exists, and render `plan.note` near feedback controls.

Add only the CSS necessary for 13 compact answer buttons and the existing responsive layout; do not redesign unrelated screens.

- [ ] **Step 4: Run focused tests and complete verification**

```bash
npm test -- src/ui src/app src/session src/features
npm run check
```

Expected: UI and App tests pass; lint, all unit tests, TypeScript, Vite and PWA build pass.

- [ ] **Step 5: Commit Task 5**

```bash
git add src
git commit -m "feat: add interval training flow"
```

---

### Task 6: Add Browser Acceptance Coverage for Interval Training

**Files:**
- Modify: `src/app/e2e-bridge.ts`
- Modify: `src/app/e2e-bridge.test.ts`
- Modify: `e2e/gate-1.spec.ts` or create `e2e/interval-training.spec.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- E2E bridge supports deterministic interval question generation without changing production defaults.
- Browser test proves a saved, completed 10-question interval session and scale-degree regression.

- [ ] **Step 1: Write the failing browser scenario**

Add a deterministic test that:

```ts
test("completes a ten-question interval session with persisted answers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /音程/ }).click();
  await page.getByRole("button", { name: "开始训练" }).click();
  for (let question = 0; question < 10; question += 1) {
    await page.getByRole("button", { name: "纯一度" }).click();
    await page.getByRole("button", { name: question === 9 ? "结束训练" : "下一题" }).click();
  }
  await expect(page.getByRole("heading", { name: "训练结束" })).toBeVisible();
});
```

The deterministic bridge seed/config must make the expected answer explicit; do not inspect private React state.

- [ ] **Step 2: Run the scenario and verify RED**

```bash
npm run e2e -- e2e/interval-training.spec.ts
```

Expected: FAIL until the deterministic interval bridge support and selectors are complete.

- [ ] **Step 3: Implement only the required deterministic bridge support**

Reuse the existing injected `random`, `randomUUID`, fake audio completion, and IndexedDB inspection mechanisms. Add an interval seed/config hook only under the existing E2E bridge boundary. Production behavior must remain unaffected when the bridge is absent.

- [ ] **Step 4: Run all final Task 6 gates**

```bash
npm run check
npm run e2e
git diff --check
git status --short
```

Expected: all unit/build/E2E checks pass; status contains only intended tracked changes plus `?? resource/`.

- [ ] **Step 5: Record evidence and commit**

Update `docs/verification/gate-2.md` with commands, counts, and local-only scope. Then commit:

```bash
git add e2e src/app/e2e-bridge.ts src/app/e2e-bridge.test.ts docs/verification/gate-2.md
git commit -m "test: cover interval training in browser"
```

Do not claim CloudBase, iPhone real-device, or native-package acceptance from this local browser gate.
