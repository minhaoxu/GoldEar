# Gate 2 Verification

## Scope

Task 6 adds **local browser-only** acceptance evidence for interval training.
This file does **not** authorize CloudBase deployment, iPhone/native claims, or any public distribution.

## Asset baseline

- Candidate audit: `docs/assets/sample-candidates.md`
- Approved baseline (after explicit user approval): `docs/assets/sample-baseline.md`

## Task 6 local browser evidence

- Added browser acceptance: `e2e/interval-training.spec.ts`
- Bridge support: `src/app/e2e-bridge.ts`
- Bridge coverage: `src/app/e2e-bridge.test.ts`
- Deterministic interval run:
  - E2E bridge sets `dbName = "golden-ear-interval-task-6"`.
  - E2E bridge sets `randomValues = Array(15).fill(0.99)`.
  - With candidates `[P1, m3]` and one `melodicAscending` form, each two-question bag preserves `[P1, m3]`, so the correct-answer sequence is:
    `P1, m3, P1, m3, P1, m3, P1, m3, P1, m3`
- Browser proof:
  - Completes controlled playback before every answer.
  - Answers 10 questions through the public UI.
  - Reaches the saved completion screen.
  - Reads raw IndexedDB and verifies exactly one interval session with numeric `endedAt` plus 10 included interval attempts.

## Command evidence

- RED:
  - `npm run e2e -- e2e/interval-training.spec.ts`
  - Result: `2 failed`
  - Key failure: `NotFoundError: Failed to execute 'transaction' on 'IDBDatabase': One of the specified object stores was not found.`
- GREEN focused:
  - `npm test -- src/app/e2e-bridge.test.ts`
  - Result: `Test Files  1 passed (1)` and `Tests  4 passed (4)`
- GREEN interval browser proof:
  - `npm run e2e -- e2e/interval-training.spec.ts`
  - Result: `2 passed (5.7s)` across `chromium` and `webkit`
- GREEN full local gate:
  - `npm run check`
  - Result: `Test Files  30 passed (30)`, `Tests  289 passed (289)`, `precache  14 entries (283.52 KiB)`
  - `npm run e2e`
  - Result: `11 passed (13.5s)`, `1 skipped`
  - Skip detail: WebKit offline reload remains skipped by the existing known runtime issue; scale-degree coverage and the fixed failed-create regression remain present.

## Pending non-local gate items

- Piano licensing still must be verified before any public/production distribution.
- CloudBase deployment evidence is still absent.
- iPhone Safari/PWA and native packaging acceptance are still absent.

