# Recent Training Trends and Statistics Reset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current exact-fingerprint minimum statistics card with accessible recent-score trends by exercise type and an atomic reset-all-statistics action.

**Architecture:** Read raw sessions and attempts from IndexedDB, compute presentation data with a pure `buildTrainingTypeStats()` function, and keep aggregates out of storage. A session contributes a trend point only when its persisted fixed target, completion timestamp, and valid included-attempt count agree. The React statistics screen owns only type selection and confirmation UI; App owns async loading and reset orchestration.

**Tech Stack:** React 19.3.1, TypeScript 6.0.3, Vitest 5, Testing Library, IndexedDB via idb 8, accessible SVG, Playwright 1.64.

## Global Constraints

- This plan starts only after `2026-11-14-interval-training.md` is complete and green.
- Work directly on `master`; do not create a worktree.
- Follow real RED → minimal GREEN → refactor for every task and preserve RED evidence.
- Do not read, modify, upload, stage, or commit `resource/`.
- Trend grouping is only by `exerciseKind`; never split by fingerprint, candidate set, form, range, hint, or question count.
- Mix complete 10/20/50-question sessions in one trend while displaying each point's count.
- Use only the most recent 10 eligible sessions, displayed from oldest to newest.
- Legacy sessions without `questionCount` and incomplete sessions never produce trend points.
- Preserve raw attempts for future diagnostics; do not add aggregate stores or schema indexes.
- Reset clears both training stores atomically and does not clear localStorage, settings, PWA caches, or audio assets.
- Do not add a chart dependency, deploy to CloudBase, or package a native app.
- Each task requires independent spec and code-quality reviews.

---

### Task 1: Add Raw Session Reads and Atomic Training-Data Reset

**Files:**
- Modify: `src/storage/db.ts`
- Modify: `src/storage/db.test.ts`

**Interfaces:**
- Adds: `GoldenEarDb.listSessions(exerciseKind?: ExerciseKind): Promise<SessionV1[]>`.
- Adds: `GoldenEarDb.resetTrainingData(): Promise<void>`.
- Preserves: existing database version, stores, indexes, and all current methods.

- [ ] **Step 1: Write failing storage tests**

Add exact read and reset behavior to `src/storage/db.test.ts`:

```ts
it("lists sessions by exercise type without changing stored records", async () => {
  const db = await openGoldenEarDb(uniqueDbName());
  try {
    await db.createSession(session({ id: "scale", exerciseKind: "scale-degree" }));
    await db.createSession(session({ id: "interval", exerciseKind: "interval" }));
    expect(await db.listSessions("interval")).toEqual([
      session({ id: "interval", exerciseKind: "interval" }),
    ]);
    expect(await db.listSessions()).toHaveLength(2);
  } finally {
    db.close();
  }
});

it("clears sessions and attempts in one transaction", async () => {
  const db = await openGoldenEarDb(uniqueDbName());
  try {
    await db.createSession(session({ id: "complete" }));
    await db.saveAttempt(includedAttempt({ sessionId: "complete" }));
    await db.resetTrainingData();
    expect(await db.listSessions()).toEqual([]);
    expect(await db.listAttempts()).toEqual([]);
  } finally {
    db.close();
  }
});
```

Add rollback proof by spying on native `IDBObjectStore.prototype.clear`, aborting the matching database transaction when the `attempts` clear request succeeds, expecting `resetTrainingData()` to reject, then reopening and asserting both original session and attempt still exist.

- [ ] **Step 2: Run storage tests and verify RED**

```bash
npm test -- src/storage/db.test.ts
```

Expected: FAIL because `listSessions` and `resetTrainingData` are absent.

- [ ] **Step 3: Implement indexed reads and a two-store transaction**

Extend the interface:

```ts
export interface GoldenEarDb {
  createSession(session: SessionV1): Promise<void>;
  saveAttempt(attempt: AttemptV1): Promise<void>;
  finishSession(sessionId: string, endedAt: number): Promise<void>;
  getSession(sessionId: string): Promise<SessionV1 | undefined>;
  listSessions(exerciseKind?: ExerciseKind): Promise<SessionV1[]>;
  listAttempts(configFingerprint?: string): Promise<AttemptV1[]>;
  resetTrainingData(): Promise<void>;
  close(): void;
}
```

Use the existing `exerciseKind` index when a kind is supplied. Implement reset with exactly one transaction:

```ts
async resetTrainingData() {
  const tx = db.transaction(["sessions", "attempts"], "readwrite");
  try {
    await Promise.all([
      tx.objectStore("sessions").clear(),
      tx.objectStore("attempts").clear(),
    ]);
    await tx.done;
  } catch (error) {
    try { await tx.done; } catch { /* observe abort */ }
    throw wrapPersistenceError("resetTrainingData", "sessions+attempts", error);
  }
}
```

Expand the public persistence error store label to include `"sessions+attempts"`; keep single-store transaction typings unchanged.

- [ ] **Step 4: Run storage and full checks**

```bash
npm test -- src/storage/db.test.ts
npm run check
```

Expected: storage tests prove successful clear and rollback; all existing persistence tests pass.

- [ ] **Step 5: Commit Task 1**

```bash
git add src/storage/db.ts src/storage/db.test.ts
git commit -m "feat: read and reset raw training data"
```

---

### Task 2: Compute Recent Complete-Session Scores Purely

**Files:**
- Create: `src/statistics/recent-training.ts`
- Create: `src/statistics/recent-training.test.ts`

**Interfaces:**
- Produces: `TrendPoint`, `TrainingTypeStats`, and `buildTrainingTypeStats()`.
- Consumes: raw `SessionV1[]`, `AttemptV1[]`, one `ExerciseKind`, and optional limit defaulting to 10.
- Returns: saved valid attempt count plus chronologically ordered eligible trend points.

- [ ] **Step 1: Write failing pure aggregation tests**

Create these local fixtures using the exported `sessionData` and `question` test records, then assert:

```ts
function completedSession(overrides: Partial<SessionV1> = {}): SessionV1 {
  return {
    ...sessionData,
    id: "complete-session",
    questionCount: 10,
    endedAt: 1,
    ...overrides,
  };
}

function legacySession(overrides: Partial<SessionV1> = {}): SessionV1 {
  const { questionCount, ...legacy } = completedSession(overrides);
  void questionCount;
  return legacy;
}

function incompleteSession(overrides: Partial<SessionV1> = {}): SessionV1 {
  return completedSession({ endedAt: null, ...overrides });
}

function includedAttempts(
  sessionId: string,
  count: number,
  options: { correct: number; exerciseKind?: ExerciseKind },
): AttemptV1[] {
  const exerciseKind = options.exerciseKind ?? "scale-degree";
  return Array.from({ length: count }, (_, index) => ({
    schemaVersion: 1,
    id: `${sessionId}:attempt:${index}`,
    sessionId,
    configFingerprint: `${sessionId}:fingerprint`,
    question: {
      ...question,
      id: `${sessionId}:question:${index}`,
      exerciseKind,
      correctAnswer: "answer",
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < options.correct ? "answer" : "wrong",
    isCorrect: index < options.correct,
    responseMs: 500,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 100 + index,
    feedbackPlans: [],
  }));
}

it("scores only sessions proven complete against their fixed target", () => {
  const result = buildTrainingTypeStats({
    exerciseKind: "scale-degree",
    sessions: [
      completedSession({ id: "complete", questionCount: 10, endedAt: 200 }),
      completedSession({ id: "short", questionCount: 10, endedAt: 300 }),
      legacySession({ id: "legacy", endedAt: 100 }),
      incompleteSession({ id: "open", questionCount: 10 }),
    ],
    attempts: [
      ...includedAttempts("complete", 10, { correct: 7 }),
      ...includedAttempts("short", 3, { correct: 3 }),
      ...includedAttempts("legacy", 10, { correct: 10 }),
    ],
  });
  expect(result.points).toEqual([{
    sessionId: "complete", completedAt: 200, questionCount: 10,
    correctCount: 7, score: 0.7,
  }]);
});

it("groups only by exercise type and mixes fingerprints and question counts", () => {
  const result = buildTrainingTypeStats({
    exerciseKind: "interval",
    sessions: [
      completedSession({ id: "ten", exerciseKind: "interval", questionCount: 10, configFingerprint: "a", endedAt: 10 }),
      completedSession({ id: "fifty", exerciseKind: "interval", questionCount: 50, configFingerprint: "b", endedAt: 20 }),
    ],
    attempts: [
      ...includedAttempts("ten", 10, { correct: 5, exerciseKind: "interval" }),
      ...includedAttempts("fifty", 50, { correct: 40, exerciseKind: "interval" }),
    ],
  });
  expect(result.points.map(point => [point.questionCount, point.score])).toEqual([
    [10, 0.5], [50, 0.8],
  ]);
});
```

Also test: excluded attempts ignored; malformed included records cannot make a session eligible; attempts from another session/type ignored; the newest 10 are chosen from 12 then returned oldest-to-newest; tied timestamps use session ID for deterministic ordering; legacy valid attempts still contribute to `savedAttemptCount` but not points.

- [ ] **Step 2: Run the new statistics test and verify RED**

```bash
npm test -- src/statistics/recent-training.test.ts
```

Expected: FAIL because `recent-training.ts` does not exist.

- [ ] **Step 3: Implement the pure model**

Use these exact public types:

```ts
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

export function buildTrainingTypeStats(input: Readonly<{
  exerciseKind: ExerciseKind;
  sessions: readonly SessionV1[];
  attempts: readonly AttemptV1[];
  limit?: number;
}>): TrainingTypeStats;
```

Define one internal validity guard requiring `included`, null exclusion reason, non-null user answer/correctness/response/answered timestamp, and matching question exercise kind. Group valid attempts by `sessionId`. A trend point requires a known fixed `questionCount`, numeric `endedAt`, and exactly that many valid attempts. Sort eligible points by `completedAt`, then `sessionId`; take the final `limit` entries. Count all valid attempts of the selected exercise type for `savedAttemptCount`, including legacy sessions.

Remove `minimum-summary` only after all imports move in Task 4; until then keep the files present so intermediate commits compile. The deletion itself therefore belongs to Task 4, not this commit.

- [ ] **Step 4: Run statistics tests and full checks**

```bash
npm test -- src/statistics/recent-training.test.ts src/statistics/minimum-summary.test.ts
npm run check
```

Expected: new and legacy statistics tests pass; no mutation of input arrays.

- [ ] **Step 5: Commit Task 2**

```bash
git add src/statistics/recent-training.ts src/statistics/recent-training.test.ts
git commit -m "feat: compute recent complete training scores"
```

---

### Task 3: Render Accessible Type-Level Trends and Reset Confirmation

**Files:**
- Create: `src/ui/StatisticsScreen.tsx`
- Create: `src/ui/StatisticsScreen.test.tsx`
- Modify: `src/app/app.css`

**Interfaces:**
- Consumes: `{ statsByKind, loading, resetting, error, onRetry, onReset }`.
- Produces: exercise-type selector, native SVG trend, equivalent text list, and reset confirmation UI.
- Does not access IndexedDB directly.

- [ ] **Step 1: Write failing statistics-screen tests**

Define deterministic screen props in the same test file:

```tsx
const emptyStats = (exerciseKind: ExerciseKind): TrainingTypeStats => ({
  exerciseKind, savedAttemptCount: 0, points: [],
});

function baseProps(overrides: Partial<StatisticsScreenProps> = {}): StatisticsScreenProps {
  return {
    statsByKind: {
      "scale-degree": emptyStats("scale-degree"),
      interval: emptyStats("interval"),
    },
    loading: false,
    resetting: false,
    error: "",
    onRetry: vi.fn(),
    onReset: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function propsWithTenIntervalPoints(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": emptyStats("scale-degree"),
      interval: {
        exerciseKind: "interval",
        savedAttemptCount: 100,
        points: Array.from({ length: 10 }, (_, index) => ({
          sessionId: `interval-${index}`,
          completedAt: index + 1,
          questionCount: 10,
          correctCount: index === 9 ? 8 : index,
          score: (index === 9 ? 8 : index) / 10,
        })),
      },
    },
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => { resolve = res; });
  return { promise, resolve };
}
```

Then write the screen behavior tests:

```tsx
it("shows the same ten interval scores in the SVG and text list", async () => {
  render(<StatisticsScreen {...propsWithTenIntervalPoints()} />);
  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  expect(screen.getByRole("img", { name: "音程最近10次完整训练得分趋势" }))
    .toHaveAttribute("data-point-count", "10");
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  expect(screen.getByText(/8\/10 · 80%/)).toBeVisible();
});

it("requires confirmation before resetting all statistics", async () => {
  const onReset = vi.fn().mockResolvedValue(undefined);
  render(<StatisticsScreen {...baseProps()} onReset={onReset} />);
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  expect(onReset).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "确认重置统计数据" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "取消" }));
  expect(onReset).not.toHaveBeenCalled();
});

it("submits one reset and disables duplicate confirmation", async () => {
  const pending = deferred<void>();
  const onReset = vi.fn(() => pending.promise);
  const { rerender } = render(<StatisticsScreen {...baseProps()}
    resetting={false} onReset={onReset} />);
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  const confirm = screen.getByRole("button", { name: "确认删除全部统计" });
  const submission = userEvent.click(confirm);
  await waitFor(() => expect(onReset).toHaveBeenCalledOnce());
  rerender(<StatisticsScreen {...baseProps()} resetting onReset={onReset} />);
  expect(screen.getByRole("button", { name: "确认删除全部统计" })).toBeDisabled();
  pending.resolve();
  await submission;
});
```

Also test loading, read error with retry, empty state, one-point SVG, 0%/100% coordinate bounds, scale/interval switching, and reset failure remaining visible without replacing data with empty state.

- [ ] **Step 2: Run the screen tests and verify RED**

```bash
npm test -- src/ui/StatisticsScreen.test.tsx
```

Expected: FAIL because `StatisticsScreen` does not exist.

- [ ] **Step 3: Implement the accessible screen without a chart library**

Use this prop contract:

```ts
export type StatisticsScreenProps = Readonly<{
  statsByKind: Readonly<Record<ExerciseKind, TrainingTypeStats>> | null;
  loading: boolean;
  resetting: boolean;
  error: string;
  onRetry: () => void;
  onReset: () => Promise<void>;
}>;
```

Keep selected kind in local state, defaulting to `scale-degree`. Build an SVG view box of `0 0 320 160`; map chronological point indices across x=24…304 and scores across y=132…20. Render a polyline when at least two points and a circle for every point. Give the SVG `role="img"`, a type-specific `aria-label`, and `data-point-count` for deterministic testing.

Render an ordered text list with local completion time, `${correctCount}/${questionCount}`, and rounded percentage. Show `savedAttemptCount` as a count only; do not show cross-configuration aggregate accuracy.

Implement confirmation with an accessible `role="dialog"`, Cancel, and destructive Confirm buttons. Await `onReset()`; App controls `resetting` and the error message. Add only scoped responsive and danger-action CSS.

- [ ] **Step 4: Run screen tests and full checks**

```bash
npm test -- src/ui/StatisticsScreen.test.tsx
npm run check
```

Expected: all states are covered; SVG and list agree; no new dependency appears in `package.json`.

- [ ] **Step 5: Commit Task 3**

```bash
git add src/ui/StatisticsScreen.tsx src/ui/StatisticsScreen.test.tsx src/app/app.css
git commit -m "feat: show recent training score trends"
```

---

### Task 4: Load, Reset, and Verify Statistics Through App and Browser

**Files:**
- Modify: `src/app/App.tsx`
- Modify: `src/app/App.test.tsx`
- Modify: `src/app/e2e-bridge.ts`
- Modify: `src/app/e2e-bridge.test.ts`
- Modify: `src/test/ui-fixtures.ts`
- Delete: `src/ui/MinimumStats.tsx`
- Delete: `src/ui/MinimumStats.test.tsx`
- Delete: `src/statistics/minimum-summary.ts`
- Delete: `src/statistics/minimum-summary.test.ts`
- Create: `e2e/recent-training-trends.spec.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- App reads all raw records when entering statistics and builds both `TrainingTypeStats` values.
- App resets data through `GoldenEarDb.resetTrainingData()` and reloads only after the transaction resolves.
- E2E bridge can seed complete, incomplete, and legacy records only in test mode.

- [ ] **Step 1: Write failing App integration and browser tests**

First add reusable raw-record factories to `src/test/ui-fixtures.ts`:

```ts
export function trainingSessionFixture(overrides: Partial<SessionV1> = {}): SessionV1 {
  return { ...sessionData, questionCount: 10, endedAt: 1, ...overrides };
}

export function trainingAttemptsFixture(input: Readonly<{
  sessionId: string;
  count: number;
  correct: number;
  exerciseKind?: ExerciseKind;
}>): AttemptV1[] {
  const exerciseKind = input.exerciseKind ?? "scale-degree";
  return Array.from({ length: input.count }, (_, index) => ({
    schemaVersion: 1,
    id: `${input.sessionId}:attempt:${index}`,
    sessionId: input.sessionId,
    configFingerprint: `${input.sessionId}:fingerprint`,
    question: {
      ...question,
      id: `${input.sessionId}:question:${index}`,
      exerciseKind,
      correctAnswer: "answer",
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < input.correct ? "answer" : "wrong",
    isCorrect: index < input.correct,
    responseMs: 500,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 100 + index,
    feedbackPlans: [],
  }));
}
```

In `App.test.tsx`, seed a real test database with those factories and assert both loading and reset orchestration:

```tsx
it("shows only complete fixed sessions in type-level trends", async () => {
  const db = await openGoldenEarDb(`app-stats-${crypto.randomUUID()}`);
  const completeScale = trainingSessionFixture({ id: "scale-complete", endedAt: 10 });
  const incompleteScale = trainingSessionFixture({ id: "scale-open", endedAt: null });
  const completeInterval = trainingSessionFixture({
    id: "interval-complete", exerciseKind: "interval", questionCount: 20, endedAt: 20,
  });
  await db.createSession(completeScale);
  await db.createSession(incompleteScale);
  await db.createSession(completeInterval);
  for (const attempt of [
    ...trainingAttemptsFixture({ sessionId: completeScale.id, count: 10, correct: 7 }),
    ...trainingAttemptsFixture({ sessionId: incompleteScale.id, count: 3, correct: 3 }),
    ...trainingAttemptsFixture({
      sessionId: completeInterval.id, count: 20, correct: 16, exerciseKind: "interval",
    }),
  ]) await db.saveAttempt(attempt);
  render(<App openDb={async () => db} createAudio={() => fakeAudio()} />);
  await userEvent.click(screen.getByRole("button", { name: "统计" }));
  expect(await screen.findByText("7/10 · 70%")).toBeVisible();
  expect(screen.queryByText("3/10 · 30%")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  expect(screen.getByText("16/20 · 80%")).toBeVisible();
});

it("keeps data visible when reset rejects and clears it only after success", async () => {
  const reset = vi.spyOn(db, "resetTrainingData")
    .mockRejectedValueOnce(new Error("transaction-aborted"));
  render(<App openDb={async () => db} />);
  await userEvent.click(screen.getByRole("button", { name: "统计" }));
  expect(await screen.findByText("7/10 · 70%")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("现有统计数据未删除");
  expect(screen.getByText("7/10 · 70%")).toBeVisible();

  reset.mockRestore();
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
  expect(await screen.findByText("完成一次训练后将在这里看到趋势")).toBeVisible();
});
```

Create a Playwright scenario that seeds: one incomplete 10-question scale session, complete 10- and 20-question scale sessions, one complete interval session, and one legacy session. Assert the scale line contains only two points in chronological order, the interval line contains one, then reset and assert both are empty while the last interval configuration remains in localStorage.

- [ ] **Step 2: Run focused tests and verify RED**

```bash
npm test -- src/app/App.test.tsx src/app/e2e-bridge.test.ts
npm run e2e -- e2e/recent-training-trends.spec.ts
```

Expected: FAIL because App still loads the exact-fingerprint `MinimumStats` model and the bridge cannot seed session groups.

- [ ] **Step 3: Integrate App and remove the old minimum screen**

When entering `stats`, call `Promise.all([database.listSessions(), database.listAttempts()])`, then compute:

```ts
const statsByKind = {
  "scale-degree": buildTrainingTypeStats({ exerciseKind: "scale-degree", sessions, attempts }),
  interval: buildTrainingTypeStats({ exerciseKind: "interval", sessions, attempts }),
} as const;
```

Use a request generation/ref guard so stale loads cannot overwrite a later reset result. `onReset` sets `resetting`, awaits `database.resetTrainingData()`, then reloads raw records. On rejection, keep `statsByKind` unchanged and publish “重置失败，现有统计数据未删除，请重试。”

Delete the old MinimumStats and minimum-summary files only after all imports and tests have moved. Extend the E2E bridge with a test-only raw seeding method that calls the public DB methods; do not expose it when no bridge is configured.

- [ ] **Step 4: Run all automated gates**

```bash
npm run check
npm run e2e
git diff --check
git status --short
```

Expected: lint, all unit tests, TypeScript/Vite/PWA build, and all Playwright scenarios pass. `resource/` remains the only unrelated untracked path.

- [ ] **Step 5: Perform local browser acceptance setup and record evidence**

Start the local app with the existing Vite development workflow, then verify in a normal desktop browser:

1. Complete a 10-question scale-degree session.
2. Start another 10-question scale-degree session, answer 3, then exit; confirm it does not add a point.
3. Complete a 20-question scale-degree session; confirm both complete runs share one trend.
4. Complete a 10-question interval session; confirm it appears only under 音程.
5. Reset statistics; confirm both trends clear and both last configurations remain selected.

Record the exact URL, commands, and observed results in `docs/verification/gate-2.md`. Do not claim the user's Human Gate before the user performs their own local-browser acceptance.

- [ ] **Step 6: Commit Task 4**

```bash
git add src e2e/recent-training-trends.spec.ts docs/verification/gate-2.md
git commit -m "feat: integrate recent trends and statistics reset"
```

Before handoff, run `git status --short`, `git log -6 --oneline`, and confirm no staged or tracked changes remain besides any explicitly documented local acceptance evidence; `?? resource/` must remain untouched.
