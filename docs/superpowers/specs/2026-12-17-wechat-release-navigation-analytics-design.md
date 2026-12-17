# GoldEar WeChat Release Navigation and Analytics Design

**Date:** 2026-12-17

**Status:** User-approved design; implementation not started

## 1. Goal

Improve the native WeChat Mini Program release experience in three bounded areas:

1. replace the small, light native top title and bottom tab text with accessible,
   product-controlled typography;
2. remove the technical “微信本地存储” module from the release Settings page
   while retaining useful audio-offline diagnostics;
3. measure active use and the core training funnel through We分析 without adding a
   new analytics backend or collecting personal data.

The React PWA, shared training semantics, persistence contracts, audio assets,
statistics calculations, and current external device/licensing gates remain
unchanged.

## 2. Current State

- `apps/wechat-mini/miniprogram/app.json` uses the native WeChat navigation bar
  and native `tabBar`. Their text size and weight are not product-configurable.
- The three tab roots are 首页/训练, 统计, and 设置. Configuration and training
  pages are pushed pages that return to the previous page.
- Settings always renders a “微信本地存储” card containing storage capacity,
  bundled-audio cache status, and a storage explanation.
- The application has no analytics boundary and does not call `wx.reportEvent`.
- The WeChat package is already close to its project budget, so this work must
  add no third-party UI or analytics dependency.

## 3. Approaches Considered

### 3.1 Official custom navigation and custom tab bar — selected

Use `navigationStyle: "custom"` and the official custom-tab-bar mechanism. Build
small first-party components with the existing WXML/WXSS/TypeScript toolchain.

This is the only approach that directly controls both requested font treatments
while preserving normal `switchTab`, pushed-page, and lifecycle semantics.

### 3.2 Keep native chrome and add larger titles inside pages — rejected

This has the smallest implementation cost, but it leaves the reported native
top title and native tab text unchanged. It does not satisfy the request.

### 3.3 Add a third-party Mini Program UI/navigation library — rejected

This can accelerate generic component work, but adds package bytes, a new style
system, dependency maintenance, and another WeChat-version compatibility layer.
The required components are too small and product-specific to justify it.

## 4. Navigation Architecture

### 4.1 Shared custom navigation component

Every page renders one shared custom navigation component. Its public contract
contains:

- `title`: the page title;
- `showBack`: whether a back affordance is visible;
- an optional back event so a page can retain an exceptional return path;
- internally calculated status-bar, capsule, and navigation-row dimensions.

Tab roots use `showBack = false`. Scale-degree configuration, interval
configuration, and training use `showBack = true`. Default back behavior calls
`wx.navigateBack()`. Existing explicit training completion navigation remains
owned by the training page and is not replaced by the component.

The component uses current window information and
`wx.getMenuButtonBoundingClientRect()` to avoid the status bar and right-side
capsule. If a measurement API is unavailable or returns invalid geometry, it
uses a deterministic conservative fallback rather than rendering content under
the capsule.

Typography and color contract:

- dark `#282b37` background, matching the current native bar;
- white title text;
- title size `38rpx`, weight `700`, single line with ellipsis;
- navigation content row at least `88rpx` high, with a measured `44px` row
  floor on narrow devices;
- back target `88rpx × 88rpx`, with `44px × 44px` minimum dimensions;
- symmetric title-safe padding derived from the capsule width so the visual
  title remains centered without overlap.

Page content receives the measured navigation height through component layout,
not page-specific magic offsets. The component must work at 327, 346, 375, and
430 CSS-pixel phone widths and at the existing iPad content cap.

### 4.2 Official custom tab bar

`app.json` retains the complete three-item tab declaration and adds
`"custom": true`. A first-party `custom-tab-bar` component performs navigation
with `wx.switchTab()` and keeps its selected state synchronized from each tab
page’s `onShow` lifecycle.

Tab contract:

- labels remain `训练`, `统计`, and `设置`;
- text-only presentation remains intentional; this scope does not introduce
  new icon assets;
- normal text is `28rpx` at weight `600`;
- selected text is weight `700` and uses existing selected color `#a47a29`;
- inactive text retains `#696b70`;
- the bar retains the current light background and top border;
- every item uses `88rpx` responsive height with an accessible `44px` minimum;
- the bar includes `env(safe-area-inset-bottom)` and page content reserves the
  same final occupied height so actions are not covered.

Repeated taps on the already selected tab are no-ops. Failed tab switches do
not change selected state.

## 5. Release Settings Behavior

A small environment boundary reads
`wx.getAccountInfoSync().miniProgram.envVersion` and exposes the normalized
value `develop`, `trial`, or `release`.

If the API is unavailable, throws, or returns an unsupported value, the boundary
fails closed as release-like for UI diagnostics: technical storage information
is hidden.

Settings behavior:

- all versions keep the `音频` card, current audio state, diagnostic playback,
  bundled asset version, cached-root count, and cached bytes;
- `release` does not render the “微信本地存储” card and does not call
  `wx.getStorageInfoSync()` merely to populate hidden UI;
- `develop` and `trial` retain the storage-capacity and training-record copy for
  local diagnosis;
- audio-cache lookup and update-manager behavior remain unchanged;
- an environment-detection failure must not prevent Settings from opening or
  audio diagnostics from working.

This intentionally updates the physical-device checklist: release acceptance
checks the audio card for `piano-demo-v2`, `7 / 7`, and approximately `905 KiB`;
it no longer expects a visible storage module.

## 6. We分析 Architecture

### 6.1 Boundary and availability

Business pages do not call `wx.reportEvent` directly. A typed analytics boundary
owns event names, property schemas, environment gating, value normalization,
and error isolation.

The production reporter sends only when `envVersion === "release"` and
`wx.reportEvent` is available. `develop`, `trial`, unknown environments, and API
failures use a no-op reporter. Tests inject a recording fake. This keeps preview
traffic out of release metrics and lets tests verify exact event sequences.

Reporting is best-effort and non-blocking. An analytics error must never reject,
delay, or change audio playback, durable session creation, attempt persistence,
completion, reset, updates, or navigation.

### 6.2 Event contract

All event identifiers and properties must first be registered in the We分析
console. Boolean values are encoded as integer `0 | 1`. Counts and durations are
finite, non-negative integers. Enum values are closed lists.

| Event ID | Emission point | Properties |
| --- | --- | --- |
| `app_active` | Every successful application `onShow`; foreground returns intentionally count as activity occurrences while We分析 supplies unique-user aggregation | `scene`, `env_version` |
| `training_module_select` | User selects a training module on Home | `exercise_kind` |
| `training_start` | Durable session creation and first-question preparation both succeed | `exercise_kind`, `question_count` |
| `training_answer` | One included attempt has been durably saved | `exercise_kind`, `question_index`, `correct`, `replayed` |
| `training_complete` | Fixed-length session completion has been durably finalized | `exercise_kind`, `question_count`, `correct_count`, `duration_ms` |
| `training_exit` | User-confirmed incomplete exit finishes its existing persistence reconciliation | `exercise_kind`, `answered_count`, `question_count` |
| `statistics_view` | Statistics load succeeds for the selected exercise kind | `exercise_kind`, `has_points` |
| `statistics_reset` | Statistics reset succeeds | none |
| `runtime_failure` | A final user-visible core operation failure is published | `stage`, `error_code` |

Closed enums:

- `exercise_kind`: `scale_degree | interval`;
- `runtime_failure.stage`: `session_create | session_finish | audio_prepare |
  audio_play | attempt_save | statistics_load | statistics_reset |
  update_apply`;
- `runtime_failure.error_code`: the matching `<stage>_failed` closed value,
  never a thrown message or platform-provided free text.

`question_index` is one-based and bounded to `1..50`. `replayed` is `1` when the committed attempt had
one or more user replay actions. `duration_ms` is derived from the durable
session start and the exact `endedAt` accepted by `finishSession`. Transient failures recovered inside an
operation are not reported as `runtime_failure`; only the final failure exposed
to the user is reported.

### 6.3 Privacy and cardinality rules

The analytics layer must not report:

- OpenID, UnionID, AppID, account data, device identifiers, or locally generated
  stable user identifiers;
- raw selected/correct answers, MIDI values, pitch classes, question snapshots,
  config fingerprints, or session IDs;
- storage keys, storage contents, free text, exception messages, stack traces,
  or URLs;
- precise client timestamps, because We分析 already timestamps the event.

The selected fields are limited to product enums, bounded counts, duration, and
binary outcome values. This supports DAU, retention, start-to-complete funnels,
completion rate, early exit, correctness, replay correlation, statistics usage,
and reliability without creating a parallel behavioral database.

## 7. Data Flow and Duplicate Prevention

The event is emitted only after the business transition it describes succeeds:

```text
user action
  -> existing business operation
  -> durable success / published final failure
  -> typed analytics event
  -> release reporter
  -> wx.reportEvent (best effort)
```

The runtime owns per-session guards for `training_start`, `training_complete`,
and `training_exit`. Attempt reporting is coupled to the successful durable
attempt result, not to button taps, so persistence retry does not double-count.
Statistics reporting occurs after the request-token stale-result guard accepts
the result. Reset reports only after generation switching succeeds.

`app_active` is different: every `App.onShow` occurrence is intentional. We分析
uses distinct-user metrics for DAU and event counts for foreground frequency.

## 8. Testing and Verification

### 8.1 Automated RED/GREEN coverage

Add focused tests for:

- custom-navigation title typography, capsule-safe geometry, fallback geometry,
  back target, and tab-root/pushed-page contracts;
- custom-tab-bar typography, selected state, safe-area contract, no-op repeated
  tap, successful switch, and failed-switch state retention;
- Settings behavior in `release`, `trial`, `develop`, unknown, and throwing
  environment cases;
- release Settings avoiding the hidden storage-info read while retaining audio
  cache and diagnostic behavior;
- every analytics event’s exact normalized payload and emission point;
- release-only reporting, missing-API behavior, reporter exceptions, and
  injection of the recording fake;
- retries, repeated `onShow`, stale statistics loads, persistence recovery, and
  repeated completion callbacks not duplicating non-activity events;
- privacy guards rejecting unknown properties, free-text error payloads, and
  unsupported enum values.

Existing native-page artifact and layout-contract tests remain the source-level
backstop. Shared core and PWA code receive no analytics dependency.

### 8.2 Complete local gates

Fresh verification must include:

```text
npm run check:wechat
npm run test:parity
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check
```

The package must remain at or below `1,250,000` bytes and continue to contain
exactly the seven approved bundled WAV files. No private config, WeChat account
identifier, screenshot, or analytics credential may enter Git or the package.

### 8.3 WeChat Developer Tools and We分析 gates

Simulator coverage includes 327, 346, 375, and 430 CSS-pixel phones plus iPad:

- all six page titles, with and without back navigation as appropriate;
- capsule clearance and long-title ellipsis;
- all three selected tab states;
- bottom safe area and last actionable control visibility;
- release Settings without the storage card;
- develop/trial Settings with the storage card;
- training playing, answer, feedback, persistence-retry, and completion states.

We分析 validation requires an administrator to create the approved event IDs and
properties, publish the configuration, and use its data-test workflow to confirm
payload acceptance. The first release observation then confirms active unique
users, event counts, and the start-to-complete funnel. Automated fake-reporter
tests do not substitute for this console-side gate.

## 9. Documentation Updates

Implementation completion updates:

- `docs/verification/wechat-mini-program.md` with exact command counts, package
  bytes, simulator matrix, release Settings evidence, and We分析 external status;
- `.superpowers/sdd/wechat-ui-layout-review.md` or a new focused review ledger
  with screenshot-derived navigation findings;
- the iPhone checklist so bundled-audio status is expected under `音频`, not a
  release-visible storage module;
- `README.md` with We分析 event-registration and release verification steps.

Screenshots remain under `/private/tmp/goldear-wechat-ui-review/` and are never
committed. Developer Tools generated config remains local and uncommitted.

## 10. Non-Goals

- No analytics backend, CloudBase collection, third-party SDK, identity graph,
  raw event export, or remote feature flag.
- No PWA analytics in this scope.
- No navigation icons, animation redesign, page information-architecture change,
  or content rewrite outside the release storage-card move.
- No change to training generation, scoring, persistence, statistics semantics,
  audio DSP/assets, update coordination, or public-distribution licensing.
- No merge, push, deployment, upload, or Mini Program release as part of the
  implementation plan unless separately authorized.

## 11. Rollback

Navigation, Settings visibility, and analytics remain separable commits. If a
custom-chrome regression is found, restore native `navigationStyle` and native
`tabBar` while leaving the independently tested release Settings and analytics
boundaries intact. If We分析 configuration is unavailable, the reporter stays a
no-op; product behavior does not need rollback. If package budget is exceeded,
remove implementation complexity rather than assets or verification guards.
