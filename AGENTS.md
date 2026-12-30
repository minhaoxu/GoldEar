# GoldEar agent guide

## Project and scope

GoldEar (金耳朵 / Golden Ear) maintains an iPhone-first PWA and a native
WeChat Mini Program for relative-pitch practice. Both support major
scale-degree and interval-name training, piano playback, local training
records, and recent completed-session trends. UI labels are primarily Chinese.
The user confirmed on 2026-12-30 that WeChat version `0.1.0` is publicly
released; earlier trial-upload records describe an earlier stage.

The stack is React, strict TypeScript, Vite, native Web Audio, IndexedDB via
`idb`, and `vite-plugin-pwa`. Use `package.json` and `package-lock.json` for the
actual toolchain; the Node requirement is `>=22.12.0`. Keep the architecture
small: internal view state, one training reducer, and SVG statistics charts.
Accounts, cloud sync, microphones, automatic difficulty, additional instruments,
and native mobile app packaging are outside the current PWA scope unless requested.

## Existing WeChat implementation and branch selection

The current `master` checkout contains the standalone PWA layout described
below. The complete native WeChat implementation and the reorganized PWA are
on [worktree-wechat-mini-parity](https://github.com/minhaoxu/GoldEar/tree/worktree-wechat-mini-parity),
in the local worktree `.trae/worktrees/wechat-mini-parity/`. Use that checkout
for WeChat work; do not scaffold a second Mini Program or assume `master`
contains the workspace code. Keep the branch and worktree available.

The WeChat branch has its own root `AGENTS.md` and npm workspace layout:

| Path on the WeChat branch | Responsibility |
| --- | --- |
| `apps/pwa/` | React PWA, browser adapters, and Playwright |
| `apps/wechat-mini/` | Native WXML/WXSS/TypeScript Mini Program |
| `packages/core/` | Shared music, generation, training controller, records, and statistics |
| `packages/parity-tests/` | Shared contracts, fixed vectors, and platform parity |
| `scripts/` | Core/audio generation, workspace checks, and package audit |

Read that branch's `README.md`, `apps/wechat-mini/README.md`, and
`docs/verification/wechat-mini-program.md`, plus the relevant designs:
`docs/superpowers/specs/2026-12-14-wechat-mini-program-parity-design.md`,
`docs/superpowers/specs/2026-12-14-bundled-audio-v2-design.md`, and
`docs/superpowers/specs/2026-12-17-wechat-release-navigation-analytics-design.md`.
Later bundled-audio and InnerAudio decisions supersede the initial remote
download and raw WebAudio design. Treat public `0.1.0` as the existing release
baseline, while keeping historical device and quality evidence tied to its
recorded builds.

Run commands from the WeChat worktree root: `npm run check` checks core, PWA,
WeChat, and parity; `npm run check:wechat` builds/typechecks the Mini Program
and audits its package; `npm run e2e` checks PWA browser behavior.
`npm run build:wechat` generates shared core and bundled audio before importing
`apps/wechat-mini/` in WeChat DevTools. PWA output there is `apps/pwa/dist/`.

Preserve WeChat InnerAudio playback, generation-based storage, App hide/show
recovery, custom navigation/TabBar, UpdateManager coordination, and typed
WeAnalysis through `wx.reportEvent`. Release hides local-storage/audio-trace
diagnostic cards while retaining the Audio card. Seven `piano-demo-v2` WAVs
are generated into the main package; the package audit enforces a size below
`1,250,000` bytes. Real AppID and upload credentials remain local/private;
do not stage DevTools-generated private configuration.

## Read the relevant docs first

- [MVP design](docs/superpowers/specs/2026-11-02-golden-ear-mvp-design.md):
  music rules, audio lifecycle, persistence, versioned records, and PWA contracts.
- [Interval training and recent trends](docs/superpowers/specs/2026-11-14-interval-training-recent-trends-design.md):
  current session lengths, interval behavior, trend eligibility, and reset rules.
  This approved design supersedes the original unlimited-session and
  exact-configuration trend requirements for the current recent-trends view.
- [Scale-degree reference feedback](docs/superpowers/specs/2026-11-04-scale-degree-reference-feedback-fix-design.md):
  preserve the ascending tonic-to-degree relationship when choosing octaves.
- [iOS audio session design](docs/superpowers/specs/2026-11-12-ios-audio-session-playback-design.md):
  initialize the optional playback audio session before constructing a context.
- [Demo sample baseline](docs/assets/sample-baseline.md) and
  [sample candidates](docs/assets/sample-candidates.md): asset identity,
  provenance, hashes, quality thresholds, and licensing boundaries.
- [CloudBase deployment runbook](docs/deployment/cloudbase-human-gate.md):
  existing environment, guarded upload, remote verification, and rollback.

Task plans are in `docs/superpowers/plans/`; read the plan matching the task
before implementing it. Planned file maps can contain unimplemented paths, so
check the actual tree. Use exact file paths in new plans and evidence records.

Verification records are [Gate 1](docs/verification/gate-1.md),
[the device matrix](docs/verification/gate-1-device-matrix.md), and
[Gate 2](docs/verification/gate-2.md). Read later updates before relying on
earlier statements. Test counts, deployed commits, and device PASS results are
historical evidence for their recorded candidates. The device matrix records
the revised Gate 1 scope; its excluded iOS 17 rows are not tested PASS results.
Current user instructions and later approved changes take precedence over
older plan restrictions.

## Repository map on master

| Path | Responsibility |
| --- | --- |
| `src/domain/` | Pure MIDI, music rules, and seeded shuffle bags |
| `src/features/scale-degree/`, `src/features/interval/` | Configuration validation, question generation, and audio/feedback plans |
| `src/audio/` | Sample loading and Web Audio scheduling, cancellation, and completion |
| `src/session/` | Shared reducer, exercise adapters, timing, and training lifecycle |
| `src/storage/` | IndexedDB sessions/attempts and localStorage preferences |
| `src/statistics/` | Configuration fingerprints and pure recent-training aggregation |
| `src/app/`, `src/ui/` | Browser runtime, PWA updates, navigation, screens, and styles |
| `src/test/` | Test setup, fixtures, and shared regression coverage |
| `e2e/` | Chromium and desktop WebKit integration tests |
| `public/`, `scripts/` | Bundled assets, icon/sample generators, and Playwright compatibility wrapper |

Business modules generate versioned `AudioPlanV1` values; they do not create
audio nodes. `src/app/browser-runtime.ts` is the browser audio construction
boundary. Keep music and statistics functions pure and randomness injectable.
Follow existing types and colocated `*.test.ts` / `*.test.tsx` conventions.

## PWA commands and verification on master

Run commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm ci --cache /private/tmp/goldear-npm-cache` | Install locked dependencies when needed |
| `npm run dev` | Start the development server |
| `npm test -- src/session/reducer.test.ts` | Example focused regression suite; substitute the affected test files |
| `npm run check` | ESLint, all Vitest tests, TypeScript, and production/PWA build |
| `npm run e2e` | Browser integration tests through the project wrapper |
| `npm run e2e -- e2e/recent-training-trends.spec.ts` | Example focused browser suite |
| `npm run build` | Generate the static PWA in `dist/` |
| `npm run preview` | Serve an existing build at `http://127.0.0.1:4173/` |
| `git diff --check` | Check tracked patch whitespace |

For production behavior changes, observe a meaningful failing regression test,
implement the smallest fix, and verify GREEN before refactoring. Run focused
checks while working, then `npm run check` and the relevant browser coverage
before claiming completion. Documentation-only edits need path, command, and
diff validation rather than a full app test run.

`playwright.config.ts` builds and serves its own production preview on port
4173 with `reuseExistingServer: false`. Keep that port free for browser tests.
Use `npm run e2e` rather than bypassing `scripts/run-playwright.mjs`; it loads
the existing WebKit compatibility setup. If browser binaries are missing, use
`node scripts/run-playwright.mjs install chromium webkit`.

Report fresh command results and any failures or skips explicitly. Existing
records describe a WebKit offline-reload skip; inspect the current result
rather than assuming it remains unchanged. Desktop WebKit cannot establish
iPhone audibility or installed-PWA acceptance. Audio changes require the
applicable real-device steps and literal tester confirmation.

## Behavior to preserve

- Use MIDI integers and twelve-tone equal temperament, with A4 = MIDI 69 =
  440 Hz. Interval training supports exactly the 13 classes from pure unison
  through pure octave, with ascending, descending, and harmonic forms and no
  tonal cue. Harmonic unison uses one audio event.
- Validate that every selected candidate/form has a legal pitch in range.
  Preserve seeded shuffle-bag coverage and avoidance of adjacent bag repeats.
- Training lengths are `10 | 20 | 50`. Reveal answers only after genuine audio
  completion. Measure response time from prompt completion to the first
  answer; replay does not reset it.
- Commit an attempt before reporting it saved or advancing. Persistence
  failures block progression and support retry. Interrupted questions produce
  excluded attempts; explicit audio recovery generates a new question.
- Preserve cancellation on replay, next question, exit, and interruption.
  Stale asynchronous work must not start old audio or overwrite newer state.
  Do not synthesize playback completion to work around a timeout.
- Set the optional `navigator.audioSession.type` to `playback` before the first
  `AudioContext` construction. Missing API or a throwing setter must still
  allow normal audio construction. Unlock/resume audio from user gestures.
- Recent trends use the last 10 eligible complete sessions per exercise type,
  ordered for display from oldest to newest. Require a valid completion time
  and exactly the target count of valid included attempts. Different lengths
  and configurations can share the same type series. Retain configuration
  fingerprints and versioned raw records; legacy sessions without a fixed
  question count do not enter these trends.
- Reset `sessions` and `attempts` atomically after the UI confirmation. Keep
  recent configurations, settings, and cached audio. Show read/write failures
  rather than reporting success or fabricating empty statistics.
- Defer PWA update prompts while a session is active. Offline acceptance starts
  after an online load and successful sample use, and includes playback,
  saving, restart, and reading committed records.

## Workspace, Git, and deployment

- Inspect branch, worktrees, status, and remote before Git operations. Work in
  the current checkout; the established PWA default is direct work on `master`
  unless the user requests isolation. Preserve other worktrees and their changes.
- `resource/` is user-owned local scratch. Keep it untracked and outside builds
  and uploads. Do not enumerate, read, edit, rename, or delete its contents as
  part of routine tasks. Asset-generation work must follow its explicitly
  authorized baseline and leave source files unchanged.
- `.trae/worktrees/` contains separate working checkouts; never stage the
  directory into this repository. Use explicit file lists for commits, not
  `git add .`, `git add -A`, or wildcard staging that could capture local assets.
- Keep generated `dist/`, coverage, browser reports, local credentials, and
  screenshot evidence out of commits. Record useful text evidence in the
  relevant verification document. Keep unrelated user changes intact.
- Demo sample approval and historical technical deployments do not establish
  public/production redistribution licensing or audio-quality acceptance.
  Follow the asset baseline and applicable Human Gate requirements for the
  requested release scope.
- For an authorized CloudBase deployment, follow the runbook with a fresh
  verified build, the existing environment `goldear-training-d8elsk5186b9767`,
  and `--verify --safe --entry index.html`. Do not use `--prune`. Verify remote
  bytes and browser behavior, including the default-domain warning flow and
  response headers; successful upload alone does not prove device usability.
  Record the exact candidate and evidence without promoting prior device
  results to the new build.
