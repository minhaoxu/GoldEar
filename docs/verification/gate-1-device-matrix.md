# Gate 1 Device Matrix

Gate 1 status: **PASSED**. On `2026-11-13`, the user explicitly revised current
MVP Gate 1 scope to require only the latest-GA Simon Air Safari and
installed-PWA rows. The former iOS 17.x rows are preserved below for audit as
scope-excluded `N/A`; they were not tested and are not PASS evidence.

## Required Device Rows

| Device model | Exact iOS version | Mode | Result | Evidence |
|---|---:|---|---|---|
| TBD by tester | iOS 17.x exact version required | Safari | N/A | 2026-11-13 scope decision by user: current MVP Gate 1 no longer requires iOS 17.x. This row is retained for audit only, was not tested, and is not PASS evidence. |
| TBD by tester | iOS 17.x exact version required | Installed PWA | N/A | 2026-11-13 scope decision by user: current MVP Gate 1 no longer requires iOS 17.x. This row is retained for audit only, was not tested, and is not PASS evidence. |
| Simon Air | 26.6.2 | Safari | PASS | 2026-11-13, tester Simon, exact origin `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`, candidate `f7236617ee5881f040c165e8df07a88e37524d9f`: the user literally confirmed execution and PASS for all nine latest-GA Safari items. `播放诊断音` was audible and completed genuinely; one full scale-degree question was audible through `答案已保存`; interruption excluded the active question; explicit tap-to-resume generated a new question; restart preserved committed stats; offline restart reopened the app and allowed cached sample-backed training, save, and stats reopen; rapid replay did not overlap or queue; feedback audio stopped on the next question. |
| Simon Air | 26.6.2 | Installed PWA | PASS | 2026-11-13, tester Simon, exact origin `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`, candidate `f7236617ee5881f040c165e8df07a88e37524d9f`: the user literally confirmed execution and PASS for all nine latest-GA installed-PWA items. `播放诊断音` was audible and completed genuinely; one full scale-degree question was audible through `答案已保存`; interruption excluded the active question; explicit tap-to-resume generated a new question; restart preserved committed stats; offline restart reopened the app and allowed cached sample-backed training, save, and stats reopen; rapid replay did not overlap or queue; feedback audio stopped on the next question. |

Do not substitute desktop WebKit for the scoped latest-GA iPhone rows. The iOS
17.x rows above are `N/A` because scope was removed by explicit user decision,
not because those rows passed.

## Acceptance Items

Record PASS, FAIL, or `N/A` for each item in the current scoped rows; here,
`N/A` means scope exclusion rather than test success.

| # | Item | Safari iOS 17 | PWA iOS 17 | Safari latest GA | PWA latest GA |
|---:|---|---|---|---|---|
| 1 | User-gesture audio unlock succeeds on first training start. | N/A | N/A | PASS | PASS |
| 2 | One full major scale-degree question: configure, start, listen, answer after audio completes, save, and show feedback. | N/A | N/A | PASS | PASS |
| 3 | Background and lock-screen interruption excludes the active question rather than saving a false included answer. | N/A | N/A | PASS | PASS |
| 4 | Explicit tap-to-resume is required after interruption and generates a new question. | N/A | N/A | PASS | PASS |
| 5 | Committed attempt is visible after restart/reopen in same exact-fingerprint stats. | N/A | N/A | PASS | PASS |
| 6 | Offline restart after one online load opens the app and allows training. | N/A | N/A | PASS | PASS |
| 7 | WebKit offline transfer item: after online warm, Safari and home-screen PWA offline restart can train from cached exact piano-demo sample-backed audio. | N/A | N/A | PASS | PASS |
| 8 | Rapid replay taps do not overlap audio or queue multiple playbacks. | N/A | N/A | PASS | PASS |
| 9 | Feedback audio stops immediately after advancing; the next question has no old feedback audio. | N/A | N/A | PASS | PASS |

## Preview Workflow

Use the approved deployed candidate:

- HTTPS origin:
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Deployed candidate commit:
  `f7236617ee5881f040c165e8df07a88e37524d9f`
- Deployment timestamp:
  `2026-11-12 10:07:58 CST (+0800)`

Use a clean tracked build from the committed branch when reproducing locally:

```bash
npm run build
npm run preview
```

Fixed desktop preview URL:

```text
http://127.0.0.1:4173/
```

For this iOS audio-session fix acceptance, use exactly
`https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com` serving
the deployed candidate `f7236617ee5881f040c165e8df07a88e37524d9f`. Record that
exact URL in the Evidence cell. Local preview, `127.0.0.1`, or any alternate
HTTPS origin does not satisfy these real-device Safari or installed-PWA rows.

Before evaluating a device row, if the default-domain warning page appears,
confirm it once with `确定访问` and continue the row on the resulting GoldEar
page. This warning page is an expected CloudBase temporary-domain boundary, not
an app failure.

Activate any in-app update prompt before evaluation. If an old Service Worker
still controls this origin, clear that origin's Safari website data and
reinstall the home-screen PWA before retesting rather than weakening cache
assertions.

Current scope note:

- By explicit user decision on `2026-11-13`, current MVP Gate 1 requires only
  the two latest-GA Simon Air rows above.
- Previously observed desktop WebKit audio evidence remains contextual only and
  cannot satisfy or be promoted into the scoped iPhone Safari or installed-PWA
  rows.

## Safari Steps

1. Online: open the recorded HTTPS URL in iPhone Safari.
2. Start a scale-degree session from the real UI. Confirm the first tap unlocks
   audio and training reaches the listening state.
3. Complete one question only after audio ends. Record the feedback state and
   saved included count.
4. Open stats and record included count, correct count, and accuracy for the
   same exact fingerprint.
5. Restart Safari or close/reopen the tab. Confirm the committed attempt remains
   visible.
6. Online warm for WebKit transfer: start training once and confirm a
   `/audio/piano-demo/tone-*.wav` sample-backed request has completed.
7. Disconnect network. Fully restart Safari, open the same URL, start cached
   piano-demo training, answer, save, and reopen stats.
8. Restore network and record final evidence.

## Installed-PWA Steps

1. Online in Safari, open the recorded HTTPS URL and choose Add to Home Screen.
2. Launch GoldEar from the home-screen icon.
3. Repeat the same training, stats, restart, interruption, replay, feedback, and
   offline restart checks from the Safari steps.
4. For the WebKit offline transfer item, warm online in the installed PWA,
   disconnect network, force-close and relaunch the home-screen PWA, then verify
   cached exact piano-demo sample-backed training can play, save, and reopen.

## Evidence Rules

- Record device model exactly as shown by iOS.
- Record exact iOS version, not only "iOS 17" or "latest".
- Attach screenshots or screen recordings for the saved attempt, stats after
  restart, offline restart, and installed-PWA launch.
- Note any audio interruption source used for item 3, such as lock screen,
  backgrounding, or audio route change.
- Keep failures as FAIL with notes. Do not convert a failed row into PASS by
  retesting a different device or mode without adding a new evidence row.
