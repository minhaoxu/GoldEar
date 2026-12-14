# Bundled Audio V2 Final Review

**Date:** 2026-12-14

**Worktree:** `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`

**Branch:** `worktree-wechat-mini-parity`

**Review base:** `62dfa0e55297de80dd21b72ebd653997f8283e33`

**Reviewed implementation head:** `d64866a`

## Outcome

The automated `piano-demo-v2` implementation and package constraints pass. The implementation remains isolated; no merge, push, deployment, Mini Program upload, or `resource/` mutation occurred.

This is not a claim that subjective audio quality or device behavior is complete. WeChat DevTools, real AppID, public redistribution licensing, iPhone device-loopback pitch measurement, and the four PWA/WeChat × headphones/speaker listening combinations remain `PENDING`.

## Independent Review Disposition

A read-only reviewer checked `62dfa0e..276f2b4` against the bundled-audio design and reported no Critical findings, two Important findings, and three Minor findings.

1. **Important — full-file clipping:** initial normalization measured only the stable window. `tone-58.wav` contained 52 saturated samples and `tone-64.wav` contained 3,323. Commit `d64866a` added a deterministic 5 ms look-ahead / 50 ms linear-release limiter, regenerated the affected canonical assets from the approved v1 Git bytes, and added RED/GREEN tests for full-file peak and zero saturation.
2. **Important — stale evidence:** the previous ledger still reported the pre-bundle package and precache. `docs/verification/wechat-mini-program.md` now records the fresh v2 counts, bytes, hashes, review disposition, and complete listening matrix.
3. **Minor — bundle-only semantics:** bundled mode now reads only the package path for `load()` and `status()`; the optional remote adapter remains isolated.
4. **Minor — stale Mini Program README:** it now describes seven package assets and no production download dependency.
5. **Minor — size unit mismatch:** Settings now reports `905 KiB` rather than labeling a binary division result as decimal KB.

The same reviewer then checked the refreshed current evidence worktree and reported no remaining findings. The automated implementation is ready for integration after this evidence commit; the external gates remain PENDING.

## Pitch and DSP Evidence

- Seven roots remain MIDI `48, 54, 60, 66, 72, 78, 84`; nearest-root selection covers every MIDI 48–84 with at most ±3 semitones.
- Raw root offsets are `+2.306047` to `+7.735026` cents.
- Both engines use `2 ** ((shift * 100 - tuningCents) / 1200)` from the shared core.
- The all-MIDI matrix test covers all 37 targets and has algebraic residual ≤ `0.0001 cents`.
- Stable-window RMS is `-20 dBFS` within rounding for all seven assets.
- Full-file peak is ≤ `-1 dBFS`; all seven files contain zero `-32768`/`32767` saturated samples.
- Canonical, PWA generated, and WeChat generated copies are byte-identical.

The asset `tuningCents` and actual-asset acceptance use the same deterministic YIN/CMND estimator. That proves pipeline consistency, not independent acoustic ground truth. Independent tool/device-loopback measurement and subjective listening remain explicit external gates.

## Fresh Verification

- `npm ci --cache /private/tmp/goldear-npm-cache` — PASS with the locked dependency graph.
- `npm run check` — PASS:
  - core: 16 files / 114 tests;
  - PWA: 17 files / 236 tests;
  - WeChat: 12 files / 37 tests;
  - parity: 11 files / 23 tests;
  - total: 56 files / 410 tests.
- `npm run e2e` — first sandboxed browser launch aborted before executing assertions; the same command outside the browser sandbox passed with `13 passed / 1` approved WebKit offline skip.
- PWA `generateSW` — 14 precache entries / `297.37 KiB`.
- WeChat package audit — `1,098,213 < 1,250,000` bytes; exactly seven WAVs / `926,408` WAV bytes.
- `node scripts/verify-workspace-layout.mjs` — PASS.
- `npm audit --omit=dev --json` — zero production vulnerabilities.
- Full `npm audit --json` — 24 development-tool reports (`13 moderate + 11 critical`); the branch adds workspace links and does not upgrade or add third-party versions.

## Repository Boundaries

- Only `packages/audio-assets/piano-demo-v2/*.wav` is tracked; the PWA and WeChat generated copies are ignored.
- No tracked v1 WAV or active `piano-demo-v1` path remains.
- No tracked `resource/`, real `project.private.config.json`, private key, or credential-shaped value was found.
- `resource/` was not read by normal builds, modified, committed, or uploaded.
- The branch stays in its linked worktree. `master` is untouched.

## Remaining External Gates

- WeChat DevTools import/build/preview.
- Real AppID through ignored `project.private.config.json`.
- Public redistribution authorization for the sample source.
- Independent iPhone PWA and WeChat device-loopback pitch measurement for MIDI 48–84.
- iPhone PWA and WeChat listening on both headphones and speaker, covering seven attacks, one-second tails, ±3-semitone tails, melodic/harmonic intervals, mono artifacts, limiter pumping, and relative loudness.

Code-review blockers are closed. Public production readiness and the overall user goal remain pending the external gates above.
