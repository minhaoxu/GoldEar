# GoldEar workspace agent guide

## Project and release baseline

This branch contains the implemented React PWA and native WeChat Mini Program
for 金耳朵 / Golden Ear. They share music rules, question generation, training
state, records, fingerprints, and statistics, with separate platform adapters.
The user confirmed on 2026-12-30 that WeChat version `0.1.0` has been publicly
released. Treat it as an existing released product when making changes.
Earlier trial-upload and pre-release notes remain historical evidence.

The branch is `worktree-wechat-mini-parity`; its local checkout is
`/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`. The separate
`master` checkout still has the standalone PWA layout. Inspect the branch and
status before working and keep other worktrees and user changes intact.

## Read before changing behavior

- [Workspace README](README.md) and [Mini Program README](apps/wechat-mini/README.md).
- [WeChat design](docs/superpowers/specs/2026-12-14-wechat-mini-program-parity-design.md):
  shared core, platform ports, workspace structure, and existing PWA behavior.
- [Bundled audio design](docs/superpowers/specs/2026-12-14-bundled-audio-v2-design.md):
  canonical assets, deterministic generation, and package limits. This
  supersedes the initial remote-download strategy.
- [Release navigation and analytics](docs/superpowers/specs/2026-12-17-wechat-release-navigation-analytics-design.md):
  custom chrome, release Settings, and WeAnalysis event contracts.
- [WeChat verification](docs/verification/wechat-mini-program.md):
  implementation history, InnerAudio decision, device evidence, and release
  status updates. The later InnerAudio implementation supersedes the original
  raw `wx.createWebAudioContext` production driver.
- [Interval and recent-trends design](docs/superpowers/specs/2026-11-14-interval-training-recent-trends-design.md):
  current fixed training lengths, complete-session trends, and reset behavior.
- [MVP design](docs/superpowers/specs/2026-11-02-golden-ear-mvp-design.md) and
  [sample baseline](docs/assets/sample-baseline.md): music/data contracts and
  recorded asset provenance and quality requirements.
- [Gate 1 device matrix](docs/verification/gate-1-device-matrix.md),
  [Gate 2](docs/verification/gate-2.md), and
  [CloudBase runbook](docs/deployment/cloudbase-human-gate.md) for PWA work.

Read the matching plan in `docs/superpowers/plans/`. Current user instructions
and later approved changes supersede older restrictions. Historical counts,
device results, and uploaded candidates are evidence for their recorded build;
do not reuse them as fresh verification or infer unrecorded release details.

## Code boundaries

| Path | Responsibility |
| --- | --- |
| `packages/core/src/` | Pure TypeScript music, exercises, AudioPlans, controller/reducer, ports, records, and statistics |
| `packages/parity-tests/` | Fixed vectors and dual-platform contracts |
| `apps/pwa/` | React/Vite PWA, Web Audio, IndexedDB, localStorage, Service Worker, and browser E2E |
| `apps/wechat-mini/miniprogram/` | Native WXML/WXSS/TypeScript pages, components, and platform adapters |
| `apps/wechat-mini/tests/` | Native runtime, page, audio, storage, navigation, and analytics tests |
| `packages/audio-assets/piano-demo-v2/` | Canonical bundled WAVs, generated into both apps |
| `scripts/` | Reproducible core/audio generation, layout verification, and package audit |

Keep shared core independent of React, DOM, IndexedDB, and `wx`. Fix shared
behavior in `packages/core/src/`; keep platform behavior in its adapter.
Do not edit `apps/wechat-mini/miniprogram/shared-generated/` directly.
Build it from source with `npm run build:wechat`.

## Commands

Run from this worktree root, using Node `>=22.12.0` and the locked dependencies.

| Command | Purpose |
| --- | --- |
| `npm ci --cache /private/tmp/goldear-npm-cache` | Install locked workspace dependencies when needed |
| `npm run dev` | Start the PWA development server |
| `npm run build:pwa` | Build the PWA into `apps/pwa/dist/` |
| `npm run build:wechat` | Prepare bundled audio, generate shared core, and typecheck WeChat |
| `npm run check:core` | Shared core lint, typecheck, and tests |
| `npm run check:pwa` | PWA lint, tests, and production/PWA build |
| `npm run check:wechat` | WeChat build, lint, tests, typecheck, and package audit |
| `npm run test:parity` | Build WeChat and run cross-platform contract tests |
| `npm run check` | All core, PWA, WeChat, and parity gates |
| `npm run e2e` | PWA Chromium/WebKit tests through the compatibility wrapper |
| `node scripts/verify-workspace-layout.mjs` | Check workspace and protected-resource boundaries |
| `node scripts/audit-wechat-package.mjs` | Verify the main-package size and exact seven-WAV set |

For focused tests, use workspace scripts, for example
`npm run test --workspace @goldear/wechat-mini -- tests/inner-audio-engine.test.ts`
or `npm run test --workspace @goldear/core -- src/session/reducer.test.ts`.
Confirm filenames before running them. PWA browser tests build and start their
own preview on port 4173; keep it free and retain the Playwright wrapper.

Production behavior changes require an observed meaningful RED regression,
minimal GREEN implementation, then relevant integration checks. Run fresh
`npm run check`, applicable browser tests, and the layout/package audits before
claiming cross-platform completion. For documentation-only changes, validate
paths, commands, and whitespace. Record failures and skips accurately.
Desktop WebKit, DSP tests, and DevTools simulator results do not substitute for
actual iPhone WeChat/Safari/PWA playback and installation checks.

## WeChat implementation to preserve

- Import `apps/wechat-mini/` in WeChat DevTools after `npm run build:wechat`.
  Tracked config uses `touristappid`; put the registered AppID in the ignored
  `project.private.config.json`, using the example as a template. Keep generated
  DevTools config changes local unless intentionally part of the task.
- Production playback uses `wx.createInnerAudioContext` with
  `useWebAudioImplement: true`, managed by
  `platform/audio/inner-audio-engine.ts`. Preserve scheduling, cancellation,
  cleanup, and genuine completion. Do not restore the obsolete raw WebAudio
  driver or synthesize completion to hide playback failures.
- Seven hash-checked `piano-demo-v2` WAVs are bundled in the main package;
  playback does not require a remote download domain. Generate the copies from
  canonical assets. The audit requires total package size below `1,250,000`
  bytes, exactly seven WAVs, and total WAV size below `950,000` bytes.
- Keep native custom navigation and custom TabBar, including capsule clearance,
  safe areas, readable text, and selected state changing only after successful
  `wx.switchTab`.
- WeChat persistence uses generation-based `wx` storage with separate preference
  keys. Reset training records by generation switching and preserve preferences.
  App hide/show and UpdateManager must coordinate with active training/writes.
- Release Settings hides technical local-storage and audio-trace cards while
  retaining the Audio card, asset version/cache status, and diagnostic playback.
- Use the typed WeAnalysis boundary and `wx.reportEvent`, with release reporting
  enabled by environment. Develop/trial test reporting needs the exact boolean
  local flag `goldear_analytics_acceptance_v1 = true`; release ignores that flag.
  Preserve the nine registered events, closed enums, and bounded values.
  Do not report identities, raw answers, MIDI, session IDs, fingerprints,
  storage contents, exception text, or URLs. Analytics failures must not affect
  training, audio, durable writes, or navigation.

## Shared behavior and workspace hygiene

- Preserve both training types, the 13 interval classes and three forms,
  seeded shuffle bags, legal pitch ranges, and fixed lengths `10 | 20 | 50`.
- Reveal answers only after playback completes; persist before advancing.
  Replays do not reset response timing. Interruptions exclude the current
  question and require explicit recovery with a new question.
- Trends contain the last 10 eligible complete sessions per exercise type.
  Require exactly the target count of valid included attempts, preserve raw
  records/fingerprints, and exclude incomplete/legacy sessions from the series.
- Keep `resource/` untracked, unchanged, and outside builds/uploads. Routine
  work must not enumerate or read it. Use canonical tracked assets.
- Stage explicit files. Keep generated core/audio copies, `dist/`, private
  configs, AppSecret/upload keys, caches, reports, and screenshots out of Git.
  Store screenshot evidence under `/private/tmp/goldear-wechat-ui-review/` and
  useful text evidence in the verification docs.
- Preserve the existing PWA behavior and deployed CloudBase version. A Git push
  does not redeploy PWA or upload a new Mini Program version. When deployment
  is requested, use the corresponding runbook and current authorization.
