# WeChat Release Navigation and Analytics Review

**Date:** 2026-12-17

**Design baseline:** `8ba180c`

**Implementation review head:** `dae034a`

**Review-fix head:** `f867c0d`

## Scope

- first-party custom top navigation and official custom tab bar;
- release-only hiding of technical storage diagnostics;
- typed, privacy-bounded, release-only We分析 events;
- durable training/statistics event timing and duplicate prevention;
- no PWA behavior change, dependency addition, upload, publish, or We分析
  console mutation.

## Independent Review

The read-only reviewer found no Critical issues, six Important issues, and two
Minor issues. `f867c0d` closes all eight with RED/GREEN tests:

1. `training_complete.duration_ms` now uses the exact successfully committed
   `endedAt`, not a later clock sample;
2. navigation/back/tab targets combine `88rpx` sizing with a true `44px` floor;
3. `page` owns `100vh`; the content shell no longer guarantees blank overscroll;
4. `question_index` is bounded to `1..50`;
5. product-event helpers have behavioral tests for module selection, accepted
   versus stale statistics results, update blocking, closed failure mapping,
   and reporter exception containment;
6. durable completion failure is reported as
   `session_finish/session_finish_failed`;
7. analytics API lookup, validation, and dispatch share one exception boundary;
8. throwing navigation measurement APIs use deterministic fallback geometry.

## Fresh Automated Evidence

- `npm run check`: PASS.
  - shared core: `16` files / `114` tests;
  - React PWA: `17` files / `236` tests;
  - native WeChat: `19` files / `86` tests;
  - cross-platform parity: `11` files / `23` tests;
  - total: `63` files / `459` tests.
- PWA TypeScript/Vite/PWA build: PASS; `14 entries (297.37 KiB)`.
- `npm run e2e`: `13 passed`, `1` approved WebKit offline-reload skip.
- workspace/resource boundary: PASS.
- WeChat package: `1127342` bytes, limit `1250000`; seven WAV files,
  `926408` WAV bytes.
- `git diff --check 8ba180c..f867c0d`: PASS.

## Real WeChat Compiler Evidence

Environment: WeChat Developer Tools `2.02.2612010`, wechatide skill `0.3.16`,
version relation `equal`, login valid.

All eight changed WXML entries returned `success: true` from `compile_wxml`:

- `components/app-navigation/app-navigation.wxml`;
- `custom-tab-bar/index.wxml`;
- `pages/home/home.wxml`;
- `pages/scale-degree-config/scale-degree-config.wxml`;
- `pages/interval-config/interval-config.wxml`;
- `pages/training/training.wxml`;
- `pages/statistics/statistics.wxml`;
- `pages/settings/settings.wxml`.

All three relevant WXSS entries returned `success: true` from `compile_wxss`:

- `app.wxss`;
- `components/app-navigation/app-navigation.wxss`;
- `custom-tab-bar/index.wxss`.

The simulator console filter for `error|fail|exception` returned no matches.

## Simulator Evidence

Home was recompiled and inspected at:

- `327 × 327` (`HUAWEI Pura X外`);
- `346 × 781` (`HUAWEI Mate X6外`);
- `375 × 812` (`iPhone 12/13 mini`);
- `430 × 932` (`iPhone 14/15 Pro Max`);
- `744 × 1133` (`iPad mini 6/7`).

The title clears the capsule on all five devices. Tab labels remain readable,
the selected tab is visibly heavier, the narrow/square screen retains the tab
bar, and iPad content retains its `560px` cap. Statistics and Settings were
also captured at 375px with the correct selected tab.

Screenshots are local-only under `/private/tmp/goldear-wechat-ui-review/`:

- `release-nav-home-327.jpg`;
- `release-nav-home-346.jpg`;
- `release-nav-home-375.jpg`;
- `release-nav-home-430.jpg`;
- `release-nav-home-ipad-mini.jpg`;
- `release-nav-statistics-375.jpg`;
- `release-nav-settings-375.jpg`;
- `release-nav-scale-config-375.jpg`;
- `release-nav-interval-config-375.jpg`;
- `release-nav-training-init-375.jpg`.

The three pushed-page captures verify the new back target and the remaining
page titles (`配置调内音级`, `配置音程`, and `训练`) clear the capsule. Together
with Home, Statistics, and Settings, all six top-title states were inspected.

The simulator's `automation_wx_api` cannot override the app-start
`getAccountInfoSync` path reliably: one mock invocation reported success but
the refreshed page retained the cached develop environment, and a subsequent
mock returned `wx.getAccountInfoSync not exists`. The API was restored. Release
storage hiding therefore has automated behavioral evidence (`release` and
`unknown` do not call storage) but no valid release-mode simulator screenshot;
the failed screenshot is not PASS evidence.

## Privacy and Repository Boundaries

- Analytics schemas allow only exact properties, closed enums, binary flags,
  and bounded safe integers.
- No event includes account/device identifiers, raw answers, MIDI/pitch,
  session ID, fingerprint, storage data, free text, exception message, stack,
  URL, or client timestamp.
- `resource/`, screenshots, generated shared files, private config, and real
  AppID remain outside Git and the package.
- Existing Developer Tools local dirt remains intentionally unstaged:
  `apps/wechat-mini/project.config.json`, root `project.config.json`, and root
  `project.private.config.json`.

## External Gates

- We分析 event/property creation: `PENDING`;
- We分析 data-test acceptance: `PENDING`;
- first release DAU/retention/funnel observation: `PENDING`;
- release-mode Settings screenshot on a real release build: `PENDING`;
- iPhone WeChat physical-device, frequency recording, subjective listening,
  sample licensing, merge, push, upload, deployment, and release: unchanged and
  `PENDING`.
