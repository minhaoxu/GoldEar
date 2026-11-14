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

## Remaining pending Gate 2 surfaces

- Automated sample-manifest/SHA/decode/render analysis remains pending.
- Human iPhone Safari/PWA and external-audio acceptance remains pending.
- Piano licensing verification remains pending.
- CloudBase deployment evidence remains absent.
- Native packaging acceptance remains absent.

