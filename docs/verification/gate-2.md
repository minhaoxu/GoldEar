# Gate 2 Verification (Scaffold + Local Browser Evidence)

This file remains a **scaffold** for Human Gate 2 production verification.
Task 6 adds **local browser-only** interval acceptance evidence and does **not** authorize CloudBase deployment, iPhone claims, native claims, or any public distribution.

## Asset baseline (Task 1)

- Candidate audit: `docs/assets/sample-candidates.md`
- Approved baseline (after explicit user approval): `docs/assets/sample-baseline.md`

## Planned automated checks (later tasks)

- Sample manifest coverage: every playable MIDI note within 3 semitones of a root.
- SHA-256: every sample matches manifest.
- Decode: every sample can be decoded by Web Audio.
- Render + analyze:
  - pitch error <= 5 cents (stable segment)
  - peak <= -1 dBFS
  - within-instrument integrated loudness delta <= 3 LU target

## Planned human checks (later tasks)

- iPhone Safari + PWA: user-gesture AudioContext unlock.
- iPhone external speaker + headphones: piano pitch/interval discernibility.

## Gate 2 licensing (required for any public/production distribution)

- Verify piano license evidence clearly allows application redistribution (or switch to an alternative). Public/production distribution and CloudBase deployment are prohibited until this passes.

## Task 6 local browser evidence

- Added browser acceptance: `e2e/interval-training.spec.ts`
- Bridge support used: `src/app/e2e-bridge.ts`
- Bridge coverage retained: `src/app/e2e-bridge.test.ts`
- Deterministic interval run:
  - E2E bridge sets per-test/per-browser `dbName`.
  - E2E bridge sets `randomValues = Array(15).fill(0.99)`.
  - With candidates `[P1, m3]` and one `melodicAscending` form, each two-question bag preserves `[P1, m3]`, so the correct-answer sequence is:
    `P1, m3, P1, m3, P1, m3, P1, m3, P1, m3`
- Browser proof:
  - While status says `正在播放，请仔细听`, interval answer buttons remain unavailable before `completeNext`.
  - After `completeNext`, both configured interval answer buttons become visible.
  - The test completes controlled playback before every answer, answers 10 questions through the public UI, reaches the saved completion screen, and reads raw IndexedDB to verify one completed interval session plus 10 included saved interval attempts.
  - The browser test uses a unique `dbName` per test/project and deletes that database after closing the training context.

## Command evidence

- Prior Task 6 RED:
  - `npm run e2e -- e2e/interval-training.spec.ts`
  - Result: `2 failed`
  - Key failure: `NotFoundError: Failed to execute 'transaction' on 'IDBDatabase': One of the specified object stores was not found.`
- Prior Task 6 GREEN bridge support:
  - `npm test -- src/app/e2e-bridge.test.ts`
  - Result: `Test Files  1 passed (1)` and `Tests  4 passed (4)`
- Follow-up coverage hardening:
  - `npm run e2e -- e2e/interval-training.spec.ts`
  - Result: `2 passed (6.7s)` across `chromium` and `webkit`
  - Note: the new pre-playback hidden-answer assertions passed immediately, so this hardens acceptance coverage rather than documenting a product bug.
- Full local gate:
  - `npm run check`
  - Result: `Test Files  30 passed (30)`, `Tests  289 passed (289)`, `precache  14 entries (283.52 KiB)`
  - `npm run e2e`
  - Result: `11 passed (13.5s)`, `1 skipped`
  - Existing known skip remains the WebKit offline reload scenario in `e2e/gate-1.spec.ts`.

## Task 4 recent-trends evidence

- Added browser acceptance: `e2e/recent-training-trends.spec.ts`
- App integration moved from exact-fingerprint minimum stats to raw session/attempt recent-trend loading:
  - `src/app/App.tsx`
  - `src/ui/StatisticsScreen.tsx`
- Old exact-fingerprint minimum-summary UI/model removed:
  - `src/ui/MinimumStats.tsx`
  - `src/statistics/minimum-summary.ts`
- Bridge raw seeding support is now available only when `window.__goldenEarE2E` is configured:
  - `src/app/e2e-bridge.ts`
  - `src/app/e2e-bridge.test.ts`

### Automated evidence

- Focused RED before implementation:
  - `npm test -- src/app/App.test.tsx src/app/e2e-bridge.test.ts`
  - Result: `Test Files  2 failed (2)`, `Tests  3 failed | 20 passed (23)`
  - Key failures:
    - `App.test.tsx`: could not find `7/10 · 70%` because the app still rendered the old exact-fingerprint minimum stats screen.
    - `e2e-bridge.test.ts`: `seedTrainingData` was `undefined`.
  - `npm run e2e -- e2e/recent-training-trends.spec.ts`
  - Initial result: web server could not start because TypeScript failed before the bridge seeding method existed.
- Focused GREEN after implementation:
  - `npm test -- src/app/App.test.tsx src/app/e2e-bridge.test.ts src/ui/StatisticsScreen.test.tsx`
  - Result: `Test Files  3 passed (3)`, `Tests  36 passed (36)`
  - `npm run e2e -- e2e/recent-training-trends.spec.ts`
  - Result: `2 passed (3.9s)` across `chromium` and `webkit`
  - Coverage proved:
    - scale-degree trends include only complete 10- and 20-question sessions in chronological order,
    - incomplete and legacy sessions do not add trend points,
    - interval trends remain isolated under `音程`,
    - reset clears both trend views while preserving last-config localStorage values.
- Full automated gates:
  - `npm run check`
  - Result: `Test Files  30 passed (30)`, `Tests  311 passed (311)`, `precache  14 entries (290.36 KiB)`
  - `npm run e2e`
  - Result: `13 passed`, `1 skipped`
  - Remaining known skip is still the WebKit offline reload scenario in `e2e/gate-1.spec.ts`.
  - `git diff --check`
  - Result: clean

### Local browser setup for user acceptance

- Prepared local desktop-browser workflow:
  - Command: `npm run dev -- --host 127.0.0.1 --port 4173 --strictPort`
  - Verified startup output: `Local: http://127.0.0.1:4173/`
- User-pending acceptance steps:
  1. Complete one 10-question `调内音级` session and confirm one trend point appears.
  2. Start another 10-question `调内音级` session, answer 3 questions, then exit and confirm no new point appears.
  3. Complete one 20-question `调内音级` session and confirm both complete runs share the same trend.
  4. Complete one 10-question `音程` session and confirm it appears only under `音程`.
  5. Reset statistics and confirm both trend views clear while the last scale-degree and interval configurations remain selected.
- Human Gate status:
  - Local desktop-browser acceptance remains pending for the user.
  - No CloudBase deployment, native packaging, iPhone, or other Human Gate claims are made here.

## Remaining pending Gate 2 surfaces

- Automated sample-manifest/SHA/decode/render analysis remains pending.
- Human iPhone Safari/PWA and external-audio acceptance remains pending.
- Piano licensing verification remains pending.
- CloudBase deployment evidence remains absent.
- Native packaging acceptance remains absent.

## Historical final-head review-fix snapshot (2026-11-14)

All command evidence above this section is historical. This section records the final review-fix head after the interval-training and recent-trends corrections.

- Focused suites:
  - Command: `npm test -- src/app/App.test.tsx src/ui/StatisticsScreen.test.tsx src/statistics/recent-training.test.ts src/app/e2e-bridge.test.ts src/features/interval/feedback.test.ts src/storage/preferences.test.ts`
  - Result: `Test Files 6 passed (6)`, `Tests 92 passed (92)`.
- Recent-trends browser coverage:
  - Command: `npm run e2e -- e2e/recent-training-trends.spec.ts`
  - Result: `2 passed`, one test in Chromium and one in WebKit.
  - The initial restricted-sandbox launch aborted both browser processes before test execution (`SIGABRT`/`EPERM`); the identical command passed with browser-launch permission.
- Full application gate:
  - Command: `npm run check`
  - Result: lint passed; `Test Files 30 passed (30)`, `Tests 341 passed (341)`; TypeScript and Vite production build passed; PWA precache contains `14 entries (291.61 KiB)`.
- Full browser gate:
  - Command: `npm run e2e`
  - Result: `13 passed`, `1 skipped`.
  - The existing known skip remains the WebKit offline reload scenario in `e2e/gate-1.spec.ts`.
- Diff gate:
  - Command: `git diff --check`
  - Result: clean.

Local desktop-browser acceptance remains pending for the user. This snapshot does not claim CloudBase deployment, iPhone/native acceptance, public distribution, or Human Gate completion.

## Final-head integration follow-up snapshot (2026-11-14)

The preceding snapshots are historical. This snapshot covers the final whole-branch integration fixes for application-wide modal isolation and renderable completion timestamps.

- Focused suites:
  - Command: `npm test -- src/app/App.test.tsx src/ui/StatisticsScreen.test.tsx src/statistics/recent-training.test.ts src/app/e2e-bridge.test.ts src/features/interval/feedback.test.ts src/storage/preferences.test.ts`
  - Result: `Test Files 6 passed (6)`, `Tests 95 passed (95)`.
  - The directly affected App and StatisticsScreen suites passed 40/40; recent-training aggregation passed 12/12.
- Recent-trends browser coverage:
  - Command: `npm run e2e -- e2e/recent-training-trends.spec.ts`
  - Result: `2 passed`, one in Chromium and one in WebKit.
- Full application gate:
  - Command: `npm run check`
  - Result: lint passed; `Test Files 30 passed (30)`, `Tests 344 passed (344)`; TypeScript and Vite production build passed; PWA precache contains `14 entries (291.90 KiB)`.
- Full browser gate:
  - Command: `npm run e2e`
  - Result: `13 passed`, `1 skipped`.
  - The unchanged skip is the WebKit offline-reload scenario in `e2e/gate-1.spec.ts`.
- Diff/status gates:
  - Commands: `git diff --check` and `git status --short`.
  - Result before commit: diff check clean; status contained only the intended tracked product/test/Gate 2 changes plus untouched `?? resource/`. The ignored local report did not appear and is not committed.

Local desktop-browser acceptance remains pending for the user. This snapshot does not claim CloudBase deployment, iPhone/native acceptance, public distribution, or Human Gate completion.

## CloudBase demo deployment snapshot (2026-11-14)

This snapshot supersedes the earlier statements that CloudBase deployment
evidence was absent. The user authorized a demo deployment for iPhone
acceptance; it does not approve piano-sample redistribution licensing or public
production distribution.

- Candidate: `262a7fd5c9d06dd3432fe0c4353cd67598384fb0`
- Environment: `goldear-training-d8elsk5186b9767`
- Origin:
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Deployment time: `2026-11-14 18:29:32 CST (+0800)`
- CloudBase CLI: `@cloudbase/cli@3.9.2`
- Guarded upload: `./dist`, explicit environment ID, `--verify --safe --entry
  index.html`, and no `--prune`
- Result: `17/17` files uploaded; backup recorded at
  `.cloudbase-backup/1794651693187/`
- Remote-byte gate: PASS. All `17` deployed files byte-match local `dist/`, and
  `/` returns the exact local `dist/index.html` over HTTPS.
- Remote Chromium PWA smoke: PASS after the expected CloudBase default-domain
  `风险提醒` confirmation flow. Manifest, Service Worker, exact seven-WAV set,
  real audio completion, answer availability, and answer persistence passed;
  the sampled asset was `/audio/piano-demo/tone-40.wav`.
- `resource/` remained untracked, outside `dist/`, and was not uploaded.

### iPhone acceptance pending

Verify this exact origin in both iPhone Safari and the installed PWA:

1. If the first visit shows `风险提醒`, tap `确定访问` and wait for the app home
   screen.
2. Complete one `10`-question interval session with audible playback, answer
   reveal, replay, feedback audio, and successful completion.
3. Open recent-training trends, select `音程`, and confirm that completed run
   appears as one trend point.
4. Start a second interval session, answer only three questions, exit, and
   confirm that no extra trend point appears.
5. Complete one `10`-question scale-degree session and confirm it appears only
   under `调内音级`; switching training type must not mix the two series.
6. Reset statistics after confirming the warning dialog. Both trend views must
   clear while the last scale-degree and interval configurations remain
   selected.
7. Repeat the critical playback and trend-open checks from the installed PWA.

Human iPhone Safari/PWA acceptance remains pending. Native packaging, public
production approval, sample licensing, and the broader external-speaker versus
headphone quality matrix remain outside this demo acceptance snapshot.

