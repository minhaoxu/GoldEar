# GoldEar WeChat Release Navigation and Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Deliver readable custom WeChat navigation chrome, release-safe Settings diagnostics, and privacy-bounded We分析 events without changing training behavior or adding a dependency.

**Architecture:** Add two platform boundaries first: normalized Mini Program environment detection and a typed, runtime-validated analytics reporter. Integrate analytics at durable business transitions, then build first-party custom navigation and tab components on pure geometry/state helpers so layout and behavior are testable without WeChat Developer Tools.

**Tech Stack:** Native WeChat Mini Program WXML/WXSS/TypeScript, `wx.reportEvent`, We分析, npm workspaces, TypeScript 7, Vitest 5, existing WeChat Developer Tools and package-audit scripts.

## Global Constraints

- Work only in `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity` on `worktree-wechat-mini-parity`.
- Treat `8ba180c` as the approved design baseline.
- Preserve the existing local-only dirt exactly: `apps/wechat-mini/project.config.json`, root `project.config.json`, and root `project.private.config.json` must never be staged.
- Do not add a third-party UI, analytics, storage, or validation dependency.
- Keep the WeChat main package at or below `1,250,000` bytes and retain exactly seven approved bundled WAV files totaling `926,408` bytes.
- Report We分析 events only in normalized `release`; `develop`, `trial`, unknown environments, missing APIs, invalid payloads, and reporter exceptions are no-ops.
- Never report identifiers, raw answers, notes, MIDI values, config fingerprints, session IDs, storage content, free text, exception messages, stack traces, URLs, or client timestamps.
- Analytics must never change, reject, or delay audio, persistence, completion, reset, updates, or navigation.
- Use RED/GREEN TDD for every TypeScript behavior change. Static WXML/WXSS/config contracts also start as failing assertions.
- Retain normal `switchTab`, `navigateTo`, `navigateBack`, training lifecycle, statistics request-token, and update-safety semantics.
- Screenshots remain under `/private/tmp/goldear-wechat-ui-review/` and never enter Git.
- Do not merge, push, deploy, upload, publish, or configure the real We分析 console in this plan.

## File Structure

```text
apps/wechat-mini/miniprogram/platform/runtime/app-environment.ts
  Normalizes WeChat account environment without exposing raw account data.

apps/wechat-mini/miniprogram/platform/analytics/analytics.ts
  Owns the closed event schema, runtime payload validation, release gate,
  wx.reportEvent adapter, no-op fallback, and installed reporter accessor.

apps/wechat-mini/miniprogram/runtime/app-runtime.ts
  Creates testable App onShow/onHide handlers and emits app_active.

apps/wechat-mini/miniprogram/view-models/settings.ts
  Derives release/develop/trial diagnostics without reading hidden storage.

apps/wechat-mini/miniprogram/view-models/navigation.ts
  Calculates capsule-safe navigation geometry from plain input records.

apps/wechat-mini/miniprogram/components/app-navigation/
  Renders the shared top chrome and delegates only exceptional back behavior.

apps/wechat-mini/miniprogram/platform/navigation/tab-bar.ts
  Synchronizes official custom-tab selection from tab-page onShow hooks.

apps/wechat-mini/miniprogram/custom-tab-bar/
  Renders three text-only tabs and changes state only after successful switchTab.
```

---

### Task 1: Normalize Environment and Install a Typed We分析 Reporter

**Files:**
- Create: `apps/wechat-mini/miniprogram/platform/runtime/app-environment.ts`
- Create: `apps/wechat-mini/miniprogram/platform/analytics/analytics.ts`
- Create: `apps/wechat-mini/miniprogram/runtime/app-runtime.ts`
- Create: `apps/wechat-mini/tests/app-environment.test.ts`
- Create: `apps/wechat-mini/tests/analytics.test.ts`
- Modify: `apps/wechat-mini/miniprogram/types/wx.d.ts`
- Modify: `apps/wechat-mini/miniprogram/app.ts`

**Interfaces:**
- Produces: `MiniProgramEnvVersion = "develop" | "trial" | "release" | "unknown"`.
- Produces: `readMiniProgramEnvVersion(api): MiniProgramEnvVersion`.
- Produces: `AnalyticsEventMap`, `AnalyticsReporter`, `createWechatAnalytics`, `installAnalytics`, and `getAnalytics`.
- Produces: `createAppRuntime(lifecycle, analytics)` with `onShow(options)` and `onHide()`.
- Consumes later: Tasks 2 and 3 use the installed reporter and environment normalizer.

- [x] **Step 1: Write RED environment and analytics tests**

Create `apps/wechat-mini/tests/app-environment.test.ts` with explicit release,
trial, develop, unknown, missing-API, and throwing-API cases:

```ts
import { describe, expect, it } from "vitest";
import { readMiniProgramEnvVersion } from "../miniprogram/platform/runtime/app-environment";

describe("readMiniProgramEnvVersion", () => {
  it.each(["develop", "trial", "release"] as const)("normalizes %s", (envVersion) => {
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => ({ miniProgram: { envVersion } }),
    })).toBe(envVersion);
  });

  it("fails closed to unknown for missing invalid or throwing APIs", () => {
    expect(readMiniProgramEnvVersion({})).toBe("unknown");
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => ({ miniProgram: { envVersion: "preview" } }),
    })).toBe("unknown");
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => { throw new Error("account-info-failed"); },
    })).toBe("unknown");
  });
});
```

Create `apps/wechat-mini/tests/analytics.test.ts`. Cover all nine event IDs with
one valid table and then prove release-only delivery, exact-property validation,
closed enums, non-negative safe integers, no-op missing API, and swallowed
reporter exceptions:

```ts
import { describe, expect, it, vi } from "vitest";
import {
  createWechatAnalytics,
  type AnalyticsEventMap,
} from "../miniprogram/platform/analytics/analytics";

const valid = {
  app_active: { scene: 1001, env_version: "release" },
  training_module_select: { exercise_kind: "interval" },
  training_start: { exercise_kind: "interval", question_count: 10 },
  training_answer: { exercise_kind: "interval", question_index: 1, correct: 1, replayed: 0 },
  training_complete: { exercise_kind: "interval", question_count: 10, correct_count: 8, duration_ms: 12000 },
  training_exit: { exercise_kind: "interval", answered_count: 3, question_count: 10 },
  statistics_view: { exercise_kind: "scale_degree", has_points: 1 },
  statistics_reset: {},
  runtime_failure: { stage: "attempt_save", error_code: "attempt_save_failed" },
} satisfies AnalyticsEventMap;

describe("createWechatAnalytics", () => {
  it("sends each exact valid event in release", () => {
    const reportEvent = vi.fn();
    const analytics = createWechatAnalytics({ reportEvent }, "release");
    analytics.report("app_active", valid.app_active);
    analytics.report("training_module_select", valid.training_module_select);
    analytics.report("training_start", valid.training_start);
    analytics.report("training_answer", valid.training_answer);
    analytics.report("training_complete", valid.training_complete);
    analytics.report("training_exit", valid.training_exit);
    analytics.report("statistics_view", valid.statistics_view);
    analytics.report("statistics_reset", valid.statistics_reset);
    analytics.report("runtime_failure", valid.runtime_failure);
    expect(reportEvent.mock.calls).toEqual(Object.entries(valid));
  });

  it("drops preview traffic invalid payloads and reporter exceptions", () => {
    const reportEvent = vi.fn(() => { throw new Error("transport-failed"); });
    createWechatAnalytics({ reportEvent }, "trial").report("statistics_reset", {});
    createWechatAnalytics({ reportEvent }, "release").report(
      "training_answer",
      { exercise_kind: "interval", question_index: -1, correct: 1, replayed: 0 },
    );
    expect(reportEvent).not.toHaveBeenCalled();
    expect(() => createWechatAnalytics({ reportEvent }, "release")
      .report("statistics_reset", {})).not.toThrow();
  });
});
```

- [x] **Step 2: Run the focused tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/app-environment.test.ts tests/analytics.test.ts
```

Expected: FAIL because both modules are absent.

- [x] **Step 3: Implement the environment boundary and analytics schema**

Implement `app-environment.ts` with no access to account fields other than
`miniProgram.envVersion`:

```ts
export type MiniProgramEnvVersion = "develop" | "trial" | "release" | "unknown";

export type AccountInfoApi = Readonly<{
  getAccountInfoSync?: () => Readonly<{
    miniProgram?: Readonly<{ envVersion?: string }>;
  }>;
}>;

export function readMiniProgramEnvVersion(api: AccountInfoApi): MiniProgramEnvVersion {
  try {
    const value = api.getAccountInfoSync?.().miniProgram?.envVersion;
    return value === "develop" || value === "trial" || value === "release"
      ? value
      : "unknown";
  } catch {
    return "unknown";
  }
}
```

Implement `analytics.ts` with the exact `AnalyticsEventMap` from the approved
spec. Define `EXERCISE_KINDS`, `FAILURE_STAGES`, and `FAILURE_CODES` as readonly
closed arrays. Define one exact schema per event and validate that
`Object.keys(data)` equals the schema’s property list before validating values.
The public reporter remains typed while the internal validator treats incoming
data as unknown:

```ts
export interface AnalyticsReporter {
  report<EventId extends keyof AnalyticsEventMap>(
    eventId: EventId,
    data: AnalyticsEventMap[EventId],
  ): void;
}

export function createWechatAnalytics(
  api: Readonly<{ reportEvent?: (eventId: string, data: Record<string, string | number>) => void }>,
  envVersion: MiniProgramEnvVersion,
): AnalyticsReporter {
  return {
    report(eventId, data) {
      if (envVersion !== "release" || typeof api.reportEvent !== "function") return;
      const payload = validateAnalyticsPayload(eventId, data);
      if (!payload) return;
      try {
        api.reportEvent(eventId, payload);
      } catch {
        return;
      }
    },
  };
}
```

Initialize the module accessor to a no-op reporter so imports cannot fail before
`app.ts` installs the release-aware instance.

- [x] **Step 4: Add a testable App runtime and emit active events**

Implement `runtime/app-runtime.ts`:

```ts
import type { AppLifecycle } from "../platform/lifecycle/app-lifecycle";
import type { AnalyticsReporter } from "../platform/analytics/analytics";

export function createAppRuntime(lifecycle: AppLifecycle, analytics: AnalyticsReporter) {
  return {
    onHide() {
      lifecycle.hide();
    },
    onShow(options: Readonly<{ scene?: number }> = {}) {
      lifecycle.show();
      analytics.report("app_active", {
        scene: Number.isSafeInteger(options.scene) && Number(options.scene) >= 0
          ? Number(options.scene)
          : 0,
        env_version: "release",
      });
    },
  };
}
```

Add a test in `analytics.test.ts` proving two `onShow` calls emit two
`app_active` occurrences and one `onHide` call reaches the lifecycle.

Extend `wx.d.ts` with optional `getAccountInfoSync` and `reportEvent`. Update
`app.ts` in this exact initialization order:

```ts
const envVersion = readMiniProgramEnvVersion(wx);
const analytics = createWechatAnalytics(wx, envVersion);
installAnalytics(analytics);
const runtime = createAppRuntime(lifecycle, analytics);
App(runtime);
```

- [x] **Step 5: Run GREEN and the complete WeChat gate**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/app-environment.test.ts tests/analytics.test.ts
npm run check:wechat
```

Expected: focused tests PASS; all WeChat tests, lint, typecheck, shared generation,
and package audit PASS.

- [x] **Step 6: Commit only Task 1 files**

```bash
git add apps/wechat-mini/miniprogram/platform/runtime/app-environment.ts apps/wechat-mini/miniprogram/platform/analytics/analytics.ts apps/wechat-mini/miniprogram/runtime/app-runtime.ts apps/wechat-mini/miniprogram/types/wx.d.ts apps/wechat-mini/miniprogram/app.ts apps/wechat-mini/tests/app-environment.test.ts apps/wechat-mini/tests/analytics.test.ts
git commit -m "feat: add release WeChat analytics boundary"
```

---

### Task 2: Emit Core Training, Statistics, and Reliability Events

**Files:**
- Modify: `apps/wechat-mini/miniprogram/runtime/training-runtime.ts`
- Modify: `apps/wechat-mini/miniprogram/runtime/services.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/training/training.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.ts`
- Modify: `apps/wechat-mini/tests/training-runtime.test.ts`
- Modify: `apps/wechat-mini/tests/training-page-flow.test.ts`
- Modify: `apps/wechat-mini/tests/statistics-page-flow.test.ts`
- Modify: `apps/wechat-mini/tests/native-pages.test.ts`

**Interfaces:**
- Consumes: Task 1 `AnalyticsReporter` and installed `getAnalytics()`.
- Produces: `createTrainingRuntime` emits durable start, answer, complete, and exit events once.
- Produces: pages emit module selection, accepted statistics views/resets, audio preparation failures, and final visible operation failures.
- Preserves: excluded attempts never emit `training_answer`; retry of the same attempt never duplicates it.

- [x] **Step 1: Write RED runtime event tests**

Extend `training-runtime.test.ts` with a recording reporter and assertions around
the existing persisted ten-question flow:

```ts
const report = vi.fn();
const analytics = { report } as AnalyticsReporter;

const runtime = createTrainingRuntime({
  audio,
  repository,
  lifecycle,
  exercise,
  now: () => now += 10,
  session,
  questionCount: 10,
  analytics,
  onActiveChange: vi.fn(),
});

await runtime.controller.start();
for (let index = 0; index < 10; index += 1) {
  await runtime.controller.answer("1");
  await runtime.controller.next();
}

expect(report.mock.calls.filter(([id]) => id === "training_start")).toHaveLength(1);
expect(report.mock.calls.filter(([id]) => id === "training_answer")).toHaveLength(10);
expect(report.mock.calls.filter(([id]) => id === "training_complete")).toEqual([
  ["training_complete", expect.objectContaining({ correct_count: 10, question_count: 10 })],
]);
```

Add separate tests proving:

- a save failure followed by `retryPersistence()` emits one `runtime_failure`
  and exactly one `training_answer` after durable success;
- an excluded interruption attempt emits no `training_answer`;
- incomplete `exit()` emits one `training_exit` and no completion;
- repeated completion callbacks and `dispose()` do not duplicate events.

- [x] **Step 2: Run the runtime tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/training-runtime.test.ts
```

Expected: FAIL because `createTrainingRuntime` has no analytics dependency or
event guards.

- [x] **Step 3: Implement durable transition observation in training runtime**

Add `analytics: AnalyticsReporter` to the dependencies. Keep local guards and
counters in the wrapper, not shared core:

```ts
let previous = controller.getState();
let startReported = false;
let endReported = false;
let correctCount = 0;
const reportedAttempts = new Set<string>();
const reportedFailures = new Set<string>();

const unsubscribe = controller.subscribe(() => {
  const next = controller.getState();
  if (!startReported && next.phase === "awaiting-answer") {
    startReported = true;
    dependencies.analytics.report("training_start", {
      exercise_kind: analyticsKind(dependencies.session.exerciseKind),
      question_count: dependencies.questionCount,
    });
  }
  const attempt = next.pendingAttempt;
  if (next.phase === "persistence-blocked" && attempt
      && !reportedFailures.has(attempt.id)) {
    reportedFailures.add(attempt.id);
    dependencies.analytics.report("runtime_failure", {
      stage: "attempt_save",
      error_code: "attempt_save_failed",
    });
  }
  if (next.phase === "feedback" && attempt?.inclusion === "included"
      && !reportedAttempts.has(attempt.id)) {
    reportedAttempts.add(attempt.id);
    if (attempt.isCorrect) correctCount += 1;
    dependencies.analytics.report("training_answer", {
      exercise_kind: analyticsKind(dependencies.session.exerciseKind),
      question_index: next.includedCount,
      correct: attempt.isCorrect ? 1 : 0,
      replayed: attempt.cueReplayCount + attempt.promptReplayCount > 0 ? 1 : 0,
    });
  }
  if (!endReported && previous.phase !== "completed" && next.phase === "completed") {
    endReported = true;
    reportTrainingEnd(next.includedCount, correctCount);
  }
  previous = next;
});
```

`reportTrainingEnd` emits `training_complete` when the included count reached the
fixed target; otherwise it emits `training_exit`. Clamp duration to a finite
non-negative safe integer. Keep `onActiveChange` behavior exactly as before.

- [x] **Step 4: Add page-level RED tests for remaining event points**

Extend `native-pages.test.ts`, `training-page-flow.test.ts`, and
`statistics-page-flow.test.ts` to require these source/runtime contracts:

```ts
expect(homeSource).toContain('report("training_module_select"');
expect(scaleConfigSource).toContain('stage: "audio_prepare"');
expect(intervalConfigSource).toContain('stage: "audio_prepare"');
expect(trainingSource).toContain('stage: "audio_play"');
expect(statisticsSource).toContain('report("statistics_view"');
expect(statisticsSource).toContain('report("statistics_reset"');
expect(statisticsSource).toContain('stage: "statistics_load"');
expect(statisticsSource).toContain('stage: "statistics_reset"');
expect(settingsSource).toContain('stage: "update_apply"');
```

Add pure assertions around accepted statistics models: only an accepted current
request can report `statistics_view`, and reset reports only after the reset
coordinator returns a current result.

- [x] **Step 5: Run the page tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/native-pages.test.ts tests/training-page-flow.test.ts tests/statistics-page-flow.test.ts
```

Expected: FAIL on the missing reporting calls and failure-stage mappings.

- [x] **Step 6: Wire analytics into services and pages**

Add `analytics: AnalyticsReporter` to `WechatServices` and populate it with
`getAnalytics()`. Pass it to `createTrainingRuntime`.

Emit `training_module_select` before the Home navigation attempt with the
normalized kind. In both config pages, report `runtime_failure` with
`audio_prepare_failed` only when resume/preparation rejects visibly.

Change the training-page `run` helper to accept one optional closed failure
stage. When the operation rejects, report the matching closed code before
publishing the existing UI error. For initial start failure, map
`audio-blocked` to `audio_play`; otherwise map to `session_create`.

In statistics, report only after `requests.load()` or `requests.reset()` returns
a non-null current model. Report the selected kind and `has_points`. When
`selectKind` accepts a different kind from an already loaded model, publish the
new view after `setData`. Report final load/reset failures from their existing
catch branches.

In Settings, report `audio_play_failed` from the diagnostic playback catch and
report `update_apply_failed` from a real update failure. Do not classify the
expected `update-application-blocked` safety response as a runtime failure. In
Home, catch a rejected update apply, let the existing coordinator state drive
the visible prompt error, and report `update_apply_failed` once.

- [x] **Step 7: Run GREEN and regression gates**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/training-runtime.test.ts tests/training-page-flow.test.ts tests/statistics-page-flow.test.ts tests/native-pages.test.ts
npm run check:wechat
npm run test:parity
```

Expected: all focused tests PASS; the complete WeChat and parity gates PASS with
no shared-core behavior change.

- [x] **Step 8: Commit only Task 2 files**

```bash
git add apps/wechat-mini/miniprogram/runtime/training-runtime.ts apps/wechat-mini/miniprogram/runtime/services.ts apps/wechat-mini/miniprogram/pages/home/home.ts apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.ts apps/wechat-mini/miniprogram/pages/interval-config/interval-config.ts apps/wechat-mini/miniprogram/pages/training/training.ts apps/wechat-mini/miniprogram/pages/statistics/statistics.ts apps/wechat-mini/miniprogram/pages/settings/settings.ts apps/wechat-mini/tests/training-runtime.test.ts apps/wechat-mini/tests/training-page-flow.test.ts apps/wechat-mini/tests/statistics-page-flow.test.ts apps/wechat-mini/tests/native-pages.test.ts
git commit -m "feat: report WeChat training funnel events"
```

---

### Task 3: Hide Release Storage Diagnostics and Preserve Audio Status

**Files:**
- Create: `apps/wechat-mini/miniprogram/view-models/settings.ts`
- Create: `apps/wechat-mini/tests/settings-page-flow.test.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.wxss`
- Modify: `apps/wechat-mini/tests/native-pages.test.ts`

**Interfaces:**
- Consumes: Task 1 `MiniProgramEnvVersion` and `readMiniProgramEnvVersion`.
- Produces: `loadSettingsDiagnostics(envVersion, readStorage)` that never calls `readStorage` outside develop/trial.
- Produces: Settings data field `showStorageDiagnostics: boolean`.

- [x] **Step 1: Write RED release Settings tests**

Create `settings-page-flow.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { loadStorageDiagnostics } from "../miniprogram/view-models/settings";

describe("release Settings diagnostics", () => {
  it.each(["release", "unknown"] as const)("hides storage in %s", (envVersion) => {
    const readStorage = vi.fn();
    expect(loadStorageDiagnostics(envVersion, readStorage)).toEqual({
      showStorageDiagnostics: false,
      storageState: "",
    });
    expect(readStorage).not.toHaveBeenCalled();
  });

  it.each(["develop", "trial"] as const)("keeps storage in %s", (envVersion) => {
    const readStorage = vi.fn(() => ({ currentSize: 12, limitSize: 10240 }));
    expect(loadStorageDiagnostics(envVersion, readStorage)).toEqual({
      showStorageDiagnostics: true,
      storageState: "微信本地存储：12 KB / 10240 KB",
    });
  });
});
```

Extend `native-pages.test.ts` to require the audio card to contain
`audioCacheState` and the storage card to use
`wx:if="{{showStorageDiagnostics}}"`.

- [x] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/settings-page-flow.test.ts tests/native-pages.test.ts
```

Expected: FAIL because the view-model and conditional markup are absent.

- [x] **Step 3: Implement release-aware diagnostics**

Implement `loadStorageDiagnostics` as a pure function. In Settings `onShow`,
normalize the environment once and apply the returned diagnostic fields. In
`refresh`, call the pure helper with `() => wx.getStorageInfoSync()` and merge
its result with audio, cache, and update state.

Move these lines into the existing `音频` card:

```xml
<text class="storage-note">音频离线缓存</text>
<text class="muted storage-note">{{audioCacheState}}</text>
```

Render a separate release-conditional storage card:

```xml
<view wx:if="{{showStorageDiagnostics}}" class="card">
  <view class="section-title">微信本地存储</view>
  <text class="muted">{{storageState}}</text>
  <text class="muted storage-note">训练记录保存在当前微信账号与本机的小程序存储中。</text>
</view>
```

Change the generic settings-load error copy to `无法读取音频和设置状态。` so a
release user is not told to inspect a hidden storage module.

- [x] **Step 4: Run GREEN and WeChat checks**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/settings-page-flow.test.ts tests/native-pages.test.ts
npm run check:wechat
```

Expected: release/unknown avoid the storage API; develop/trial retain it; audio
diagnostics and all existing update behavior PASS.

- [x] **Step 5: Commit only Task 3 files**

```bash
git add apps/wechat-mini/miniprogram/view-models/settings.ts apps/wechat-mini/miniprogram/pages/settings/settings.ts apps/wechat-mini/miniprogram/pages/settings/settings.wxml apps/wechat-mini/miniprogram/pages/settings/settings.wxss apps/wechat-mini/tests/settings-page-flow.test.ts apps/wechat-mini/tests/native-pages.test.ts
git commit -m "feat: hide release storage diagnostics"
```

---

### Task 4: Build Capsule-Safe Custom Top Navigation

**Files:**
- Create: `apps/wechat-mini/miniprogram/view-models/navigation.ts`
- Create: `apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.json`
- Create: `apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.ts`
- Create: `apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.wxml`
- Create: `apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.wxss`
- Create: `apps/wechat-mini/tests/navigation-layout.test.ts`
- Modify: `apps/wechat-mini/miniprogram/app.json`
- Modify: `apps/wechat-mini/miniprogram/types/wx.d.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.json`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.json`
- Modify: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.json`
- Modify: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/training/training.json`
- Modify: `apps/wechat-mini/miniprogram/pages/training/training.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.json`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.json`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.wxml`
- Modify: `apps/wechat-mini/tests/native-pages.test.ts`
- Modify: `apps/wechat-mini/tests/project-config.test.ts`
- Modify: `apps/wechat-mini/tests/ui-layout-contract.test.ts`

**Interfaces:**
- Produces: `buildNavigationMetrics(windowInfo, capsuleRect): NavigationMetrics`.
- Produces: `<app-navigation title="训练" show-back="{{false}}" />` and the matching pushed-page form with `show-back="{{true}}"`.
- Consumes: optional `wx.getWindowInfo()` and `wx.getMenuButtonBoundingClientRect()` with deterministic fallback.

- [x] **Step 1: Write RED pure geometry and static layout tests**

Create `navigation-layout.test.ts` with exact standard, narrow, missing-safe-area,
invalid-capsule, and iPad cases:

```ts
import { describe, expect, it } from "vitest";
import { buildNavigationMetrics } from "../miniprogram/view-models/navigation";

describe("custom navigation geometry", () => {
  it("keeps the title clear of a valid capsule", () => {
    expect(buildNavigationMetrics(
      { windowWidth: 375, statusBarHeight: 47 },
      { top: 51, bottom: 83, left: 288, right: 363, width: 75, height: 32 },
    )).toEqual({
      statusBarHeight: 47,
      navigationRowHeight: 44,
      titleSidePadding: 99,
    });
  });

  it("uses conservative finite fallback geometry", () => {
    expect(buildNavigationMetrics({}, {})).toEqual({
      statusBarHeight: 20,
      navigationRowHeight: 44,
      titleSidePadding: 56,
    });
  });
});
```

Extend static tests to require global `navigationStyle: "custom"`, `38rpx`,
weight `700`, `88rpx` back target, single-line ellipsis, no wildcard selector,
and exactly six page-level component declarations and usages.

- [x] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/navigation-layout.test.ts tests/native-pages.test.ts tests/project-config.test.ts tests/ui-layout-contract.test.ts
```

Expected: FAIL because custom navigation and its global config are absent.

- [x] **Step 3: Implement pure geometry and component behavior**

Implement finite-number guards. For valid capsule data use:

```ts
const topGap = Math.max(0, capsule.top - statusBarHeight);
const navigationRowHeight = Math.max(44, capsule.height + topGap * 2);
const titleSidePadding = Math.max(56, windowWidth - capsule.left + 12);
```

Fallback is exactly `{ statusBarHeight: 20, navigationRowHeight: 44,
titleSidePadding: 56 }` in CSS pixels.

The component computes inline pixel styles on `attached`, renders the title once,
and calls `wx.navigateBack()` for normal back taps. Support an optional
`delegateBack` boolean: when true, emit `back` instead of navigating.

Required WXML shape:

```xml
<view class="app-navigation" style="padding-top: {{statusBarHeight}}px;">
  <view class="app-navigation__row" style="height: {{navigationRowHeight}}px; padding-left: {{titleSidePadding}}px; padding-right: {{titleSidePadding}}px;">
    <button wx:if="{{showBack}}" class="app-navigation__back" bindtap="tapBack" aria-label="返回">←</button>
    <text class="app-navigation__title">{{title}}</text>
  </view>
</view>
```

- [x] **Step 4: Register and render custom navigation on all six pages**

Set `window.navigationStyle` to `custom` in `app.json`. Register
`app-navigation` in each exact page JSON and prepend it before `page-shell`:

```xml
<app-navigation title="训练" />
<app-navigation title="配置调内音级" show-back="{{true}}" />
<app-navigation title="配置音程" show-back="{{true}}" />
<app-navigation title="{{title}}" show-back="{{true}}" />
<app-navigation title="统计" />
<app-navigation title="设置" />
```

Use exactly the matching line in home, scale-degree config, interval config,
training, statistics, and settings WXML respectively. Retain existing in-page
hero titles and existing explicit page buttons.

Extend `wx.d.ts` only with the geometry methods and optional fields consumed by
the component; do not widen unrelated APIs to `any`.

- [x] **Step 5: Run GREEN and real compiler gate**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/navigation-layout.test.ts tests/native-pages.test.ts tests/project-config.test.ts tests/ui-layout-contract.test.ts
npm run check:wechat
```

Expected: focused tests and package compile PASS. Then compile the project in the
installed WeChat Developer Tools and confirm no WXML/WXSS selector or component
resolution error before committing.

- [x] **Step 6: Commit only Task 4 files**

```bash
git add apps/wechat-mini/miniprogram/view-models/navigation.ts apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.json apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.ts apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.wxml apps/wechat-mini/miniprogram/components/app-navigation/app-navigation.wxss apps/wechat-mini/miniprogram/app.json apps/wechat-mini/miniprogram/types/wx.d.ts apps/wechat-mini/miniprogram/pages/home/home.json apps/wechat-mini/miniprogram/pages/home/home.wxml apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.json apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml apps/wechat-mini/miniprogram/pages/interval-config/interval-config.json apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml apps/wechat-mini/miniprogram/pages/training/training.json apps/wechat-mini/miniprogram/pages/training/training.wxml apps/wechat-mini/miniprogram/pages/statistics/statistics.json apps/wechat-mini/miniprogram/pages/statistics/statistics.wxml apps/wechat-mini/miniprogram/pages/settings/settings.json apps/wechat-mini/miniprogram/pages/settings/settings.wxml apps/wechat-mini/tests/navigation-layout.test.ts apps/wechat-mini/tests/native-pages.test.ts apps/wechat-mini/tests/project-config.test.ts apps/wechat-mini/tests/ui-layout-contract.test.ts
git commit -m "feat: add readable WeChat top navigation"
```

---

### Task 5: Build the Official Custom Text Tab Bar

**Files:**
- Create: `apps/wechat-mini/miniprogram/platform/navigation/tab-bar.ts`
- Create: `apps/wechat-mini/miniprogram/custom-tab-bar/index.json`
- Create: `apps/wechat-mini/miniprogram/custom-tab-bar/index.ts`
- Create: `apps/wechat-mini/miniprogram/custom-tab-bar/index.wxml`
- Create: `apps/wechat-mini/miniprogram/custom-tab-bar/index.wxss`
- Create: `apps/wechat-mini/tests/tab-bar.test.ts`
- Modify: `apps/wechat-mini/miniprogram/app.json`
- Modify: `apps/wechat-mini/miniprogram/app.wxss`
- Modify: `apps/wechat-mini/miniprogram/types/page.ts`
- Modify: `apps/wechat-mini/miniprogram/types/wx.d.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.wxml`
- Modify: `apps/wechat-mini/tests/native-pages.test.ts`
- Modify: `apps/wechat-mini/tests/project-config.test.ts`
- Modify: `apps/wechat-mini/tests/ui-layout-contract.test.ts`

**Interfaces:**
- Produces: `syncCustomTabBar(page, selectedIndex)` for tab root `onShow` hooks.
- Produces: component method `switchTab(event)` that commits selected state only in the `success` callback.
- Preserves: same page paths, labels, colors, and official `wx.switchTab` semantics.

- [x] **Step 1: Write RED tab behavior and layout tests**

Create `tab-bar.test.ts` around an exported testable state helper:

```ts
import { describe, expect, it, vi } from "vitest";
import { createTabSwitch } from "../miniprogram/platform/navigation/tab-bar";

describe("custom tab switching", () => {
  it("does nothing for the selected tab", () => {
    const switchTab = vi.fn();
    const commit = vi.fn();
    createTabSwitch({ switchTab }, commit)(1, 1, "/pages/statistics/statistics");
    expect(switchTab).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  it("commits only after successful switch", () => {
    const commit = vi.fn();
    const switchTab = vi.fn(({ success }) => success());
    createTabSwitch({ switchTab }, commit)(0, 2, "/pages/settings/settings");
    expect(commit).toHaveBeenCalledWith(2);
  });

  it("retains selection after failed switch", () => {
    const commit = vi.fn();
    const switchTab = vi.fn(({ fail }) => fail(new Error("switch-failed")));
    createTabSwitch({ switchTab }, commit)(0, 2, "/pages/settings/settings");
    expect(commit).not.toHaveBeenCalled();
  });
});
```

Extend config and layout tests to require `custom: true`, labels in their
existing order, `28rpx`, normal weight `600`, selected weight `700`, three 44px
targets, safe-area padding, and no icon asset.

- [x] **Step 2: Run focused tests and verify RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/tab-bar.test.ts tests/native-pages.test.ts tests/project-config.test.ts tests/ui-layout-contract.test.ts
```

Expected: FAIL because the helper, component, and custom config are absent.

- [x] **Step 3: Implement the tab switch and page synchronization helpers**

Implement these exact semantics:

```ts
export function createTabSwitch(
  api: Readonly<{ switchTab(options: { url: string; success(): void; fail(error: unknown): void }): void }>,
  commit: (index: number) => void,
) {
  return (current: number, next: number, url: string) => {
    if (current === next) return;
    api.switchTab({
      url,
      success: () => commit(next),
      fail: () => undefined,
    });
  };
}

export function syncCustomTabBar(page: TabPageInstance, selected: number): void {
  page.getTabBar?.()?.setData({ selected });
}
```

Extend `PageInstance` through a separate `TabPageInstance` type and add optional
`success`/`fail` callbacks to the exact `switchTab` declaration.

- [x] **Step 4: Implement the official custom-tab-bar component**

Use this fixed list in component data:

```ts
const items = [
  { text: "训练", pagePath: "/pages/home/home" },
  { text: "统计", pagePath: "/pages/statistics/statistics" },
  { text: "设置", pagePath: "/pages/settings/settings" },
] as const;
```

Render three buttons with `data-index` and `data-path`. Use the Task 5 helper so
selected state changes only after `wx.switchTab` succeeds. WXML uses no dynamic
component or wildcard selector.

WXSS must contain these literal contracts:

```css
.custom-tab-bar { padding-bottom: env(safe-area-inset-bottom); }
.custom-tab-bar__item { height: 88rpx; min-height: 44px; font-size: 28rpx; font-weight: 600; }
.custom-tab-bar__item--selected { color: #a47a29; font-weight: 700; }
```

Set `tabBar.custom` to `true` while retaining all existing tab declarations.
Add one shared tab-page bottom reserve class to `app.wxss` and apply it to the
three tab roots so the final control is never obscured.

- [x] **Step 5: Synchronize all three tab roots**

At the start of each tab page’s existing `onShow`, call:

```ts
syncCustomTabBar(this, 0);
syncCustomTabBar(this, 1);
syncCustomTabBar(this, 2);
```

Use only the matching call in Home, Statistics, and Settings respectively. Keep
their existing update, data-load, audio, and analytics behavior after the sync.

- [x] **Step 6: Run GREEN and real component gate**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/tab-bar.test.ts tests/native-pages.test.ts tests/project-config.test.ts tests/ui-layout-contract.test.ts
npm run check:wechat
node scripts/audit-wechat-package.mjs
```

Expected: focused tests PASS; package remains within budget. In WeChat Developer
Tools, switch through all three tabs and verify selected state updates, repeated
tap is stable, and the bottom bar clears the safe area.

- [x] **Step 7: Commit only Task 5 files**

```bash
git add apps/wechat-mini/miniprogram/platform/navigation/tab-bar.ts apps/wechat-mini/miniprogram/custom-tab-bar/index.json apps/wechat-mini/miniprogram/custom-tab-bar/index.ts apps/wechat-mini/miniprogram/custom-tab-bar/index.wxml apps/wechat-mini/miniprogram/custom-tab-bar/index.wxss apps/wechat-mini/miniprogram/app.json apps/wechat-mini/miniprogram/app.wxss apps/wechat-mini/miniprogram/types/page.ts apps/wechat-mini/miniprogram/types/wx.d.ts apps/wechat-mini/miniprogram/pages/home/home.ts apps/wechat-mini/miniprogram/pages/home/home.wxml apps/wechat-mini/miniprogram/pages/statistics/statistics.ts apps/wechat-mini/miniprogram/pages/statistics/statistics.wxml apps/wechat-mini/miniprogram/pages/settings/settings.ts apps/wechat-mini/miniprogram/pages/settings/settings.wxml apps/wechat-mini/tests/tab-bar.test.ts apps/wechat-mini/tests/native-pages.test.ts apps/wechat-mini/tests/project-config.test.ts apps/wechat-mini/tests/ui-layout-contract.test.ts
git commit -m "feat: add readable WeChat custom tabs"
```

---

### Task 6: Verify, Review, and Record Release Evidence

**Files:**
- Modify: `README.md`
- Modify: `docs/verification/wechat-mini-program.md`
- Modify: `docs/superpowers/plans/2026-12-17-wechat-release-navigation-analytics.md`
- Create: `.superpowers/sdd/wechat-release-navigation-analytics-review.md`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: exact automated counts, package bytes, simulator matrix, reviewer findings, We分析 event-registration ledger, and external-gate status.

- [x] **Step 1: Run fresh complete automated gates**

Run each command separately and record its exact output summary:

```bash
npm run check:wechat
npm run test:parity
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check 8ba180c..HEAD
```

Expected: all lint, unit, type, build, parity, and package gates PASS. PWA E2E has
no new skip. If the matching Playwright WebKit revision is unavailable, record
Chromium separately and classify WebKit as an environment blocker rather than a
test assertion pass.

- [x] **Step 2: Audit privacy and repository boundaries**

Run:

```bash
rg -n "openid|unionid|sessionId|configFingerprint|correctAnswer|userAnswer|stack|message" apps/wechat-mini/miniprogram/platform/analytics apps/wechat-mini/miniprogram/pages apps/wechat-mini/miniprogram/runtime
git status --short
git diff --cached --name-only
git ls-files project.config.json project.private.config.json apps/wechat-mini/project.private.config.json
```

Expected: analytics payload builders contain none of the forbidden fields; no
local config is staged or tracked; status retains only the three pre-existing
Developer Tools config paths before evidence files are staged.

- [ ] **Step 3: Run the complete simulator matrix**

In WeChat Developer Tools, record:

- 327, 346, 375, and 430 CSS-pixel phone widths and iPad;
- all six top titles and all pushed-page back controls;
- capsule clearance, ellipsis, and no vertical jump;
- three tab selected states, repeated selected-tab tap, and bottom safe area;
- Home, both config pages, training dynamic states, statistics states, and
  Settings normal/busy/update states;
- a release-like Settings fixture without storage and a develop/trial fixture
  with storage;
- package compile with the real TypeScript and WXSS compiler.

Write text evidence to
`.superpowers/sdd/wechat-release-navigation-analytics-review.md`. Store images
only in `/private/tmp/goldear-wechat-ui-review/`.

Status: PARTIAL. Five device sizes, all six page titles/back states, all three
tab selected states, real WXML/WXSS compilation, and develop Settings passed.
The Developer Tools automation API could not override the app-start
`getAccountInfoSync` value: a claimed-success mock left the cached develop UI,
and a subsequent mock returned `wx.getAccountInfoSync not exists`. The API was
restored. Release hiding remains covered by behavioral tests, while a valid
release-mode simulator screenshot stays pending and is not reported as PASS.

- [x] **Step 4: Record We分析 setup without mutating the external console**

Add this exact registration checklist to `README.md` and the verification ledger:

```text
app_active(scene, env_version)
training_module_select(exercise_kind)
training_start(exercise_kind, question_count)
training_answer(exercise_kind, question_index, correct, replayed)
training_complete(exercise_kind, question_count, correct_count, duration_ms)
training_exit(exercise_kind, answered_count, question_count)
statistics_view(exercise_kind, has_points)
statistics_reset()
runtime_failure(stage, error_code)
```

Mark We分析 console creation, data-test acceptance, and first-release dashboard
observation `PENDING` because those are external mutations not authorized by this
implementation plan.

**2026-12-17 addendum:** the user separately authorized console setup and
acceptance (“你帮我配置好，并验证验收”). The nine events and thirteen
properties were created in the We分析 console for the real AppID, and all nine
events showed “上报正常” in develop-simulator test collection through a
default-off local acceptance gate (`goldear_analytics_acceptance_v1`). Console
schema and develop data-test acceptance are now DONE with evidence in
`docs/verification/wechat-mini-program.md`; trial/real-device acceptance and
first-release DAU/funnel observation remain external PENDING gates.

- [x] **Step 5: Perform a read-only final review and close findings locally**

Review `8ba180c..HEAD` against
`docs/superpowers/specs/2026-12-17-wechat-release-navigation-analytics-design.md`.
Classify Critical, Important, and Minor findings. Fix Critical and Important with
new RED/GREEN tests. Record Minor findings and fix those that affect the approved
contract. Re-run the affected focused gate after each fix and the complete gate
after the last fix.

- [x] **Step 6: Update plan state and verification evidence**

Mark completed checkboxes only for commands and simulator checks actually run.
Record exact test counts, package bytes, component states, remaining external
We分析 gates, remaining iPhone/listening/licensing gates, and the unchanged local
config status in `docs/verification/wechat-mini-program.md`.

- [x] **Step 7: Commit documentation-only evidence with explicit paths**

```bash
git add README.md docs/verification/wechat-mini-program.md docs/superpowers/specs/2026-12-17-wechat-release-navigation-analytics-design.md docs/superpowers/plans/2026-12-17-wechat-release-navigation-analytics.md
git add -f .superpowers/sdd/wechat-release-navigation-analytics-review.md
git diff --cached --name-only
git diff --cached --check
git commit -m "docs: record WeChat release analytics verification"
```

Expected staged paths are exactly the five paths above. They never include a
Developer Tools config, screenshot, WAV, generated shared module, or `resource/`.

---

## Final Acceptance Boundary

Implementation is locally complete only when Tasks 1–6 code, tests, real
compiler checks, privacy scan, and package audit pass from the final HEAD.

The following remain external and must not be claimed complete without their
own evidence:

- We分析 event/property creation and published configuration;
- We分析 data-test acceptance and first-release DAU/funnel observation;
- iPhone WeChat ten-item physical-device acceptance;
- iPhone PWA/WeChat independent frequency recording;
- four-way headphones/speaker subjective listening;
- sample redistribution licensing;
- merge, push, upload, deployment, and public release.
