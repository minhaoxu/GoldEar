# Interval Task 4 Report

## Status

- Task 4 implemented on top of `e8864c5`.
- `resource/` remained untouched throughout the task.

## Files

- `src/ui/IntervalConfig.tsx`
- `src/ui/IntervalConfig.test.tsx`
- `src/storage/preferences.ts`
- `src/storage/preferences.test.ts`
- `src/statistics/fingerprint.ts`
- `src/statistics/fingerprint.test.ts`

## RED Output

Command:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Output:

```text
> goldear@0.0.0 test
> vitest run src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/ui/IntervalConfig.test.tsx (0 test)
 ❯ src/statistics/fingerprint.test.ts (7 tests | 2 failed) 12ms
   ❯ fingerprintConfig (5)
     × normalizes interval candidate and form order before hashing 2ms
   ❯ normalizeFingerprintPayload (2)
     × makes every interval field explicit in the normalized payload 0ms
 ❯ src/storage/preferences.test.ts (16 tests | 2 failed) 7ms
   × round-trips the last valid interval config 3ms
   × does not overwrite a saved interval config when a later save is invalid 1ms

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/ui/IntervalConfig.test.tsx [ src/ui/IntervalConfig.test.tsx ]
Error: Failed to resolve import "./IntervalConfig" from "src/ui/IntervalConfig.test.tsx". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/ui/IntervalConfig.test.tsx:5:56
  2  |  import { cleanup, render, screen } from "@testing-library/react";
  3  |  import userEvent from "@testing-library/user-event";
  4  |  import { IntervalConfig, DEFAULT_INTERVAL_CONFIG } from "./IntervalConfig";
     |                                                           ^
  5  |  import { INTERVAL_IDS } from "../features/interval/model";
  6  |  var _jsxFileName = "/Users/simon/playground/GoldEar/src/ui/IntervalConfig.test.tsx";
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/statistics/fingerprint.test.ts > fingerprintConfig > normalizes interval candidate and form order before hashing
Error: unsupported-exercise-kind: interval
 ❯ assertScaleDegreeSource src/statistics/fingerprint.ts:43:11
     41| function assertScaleDegreeSource(source: { exerciseKind: unknown }): a…
     42|   if (source.exerciseKind !== "scale-degree") {
     43|     throw new Error(`unsupported-exercise-kind: ${String(source.exerci…
       |           ^
     44|   }
     45| }
 ❯ normalizeFingerprintPayload src/statistics/fingerprint.ts:50:3
 ❯ fingerprintConfig src/statistics/fingerprint.ts:96:19
 ❯ src/statistics/fingerprint.test.ts:99:25

 FAIL  src/statistics/fingerprint.test.ts > normalizeFingerprintPayload > makes every interval field explicit in the normalized payload
Error: unsupported-exercise-kind: interval
 ❯ assertScaleDegreeSource src/statistics/fingerprint.ts:43:11
     41| function assertScaleDegreeSource(source: { exerciseKind: unknown }): a…
     42|   if (source.exerciseKind !== "scale-degree") {
     43|     throw new Error(`unsupported-exercise-kind: ${String(source.exerci…
       |           ^
     44|   }
     45| }
 ❯ normalizeFingerprintPayload src/statistics/fingerprint.ts:50:3
 ❯ src/statistics/fingerprint.test.ts:128:12

 FAIL  src/storage/preferences.test.ts > round-trips the last valid interval config
AssertionError: expected null to deeply equal { …(6) }

 FAIL  src/storage/preferences.test.ts > does not overwrite a saved interval config when a later save is invalid
AssertionError: expected null to deeply equal { …(6) }

 Test Files  3 failed (3)
      Tests  4 failed | 19 passed (23)
   Start at  12:08:35
   Duration  839ms (environment 78%, setup 15%, transform 5%, tests 1%)
```

## GREEN Output

Command:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Output:

```text
> goldear@0.0.0 test
> vitest run src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  3 passed (3)
      Tests  27 passed (27)
   Start at  12:09:49
   Duration  747ms (environment 67%, setup 12%, tests 12%, transform 5%, import 4%)
```

## Full Check Output

Command:

```bash
npm run check
```

Output:

```text
> goldear@0.0.0 check
> npm run lint && npm run test && npm run build


> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  30 passed (30)
      Tests  279 passed (279)
   Start at  12:09:57
   Duration  3.07s (environment 66%, tests 17%, setup 13%, import 2%, transform 1%)

Environment  jsdom was created 30 times · 18.67s total, 66% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments


> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 44 modules transformed.
rendering chunks...
computing gzip size...
dist/manifest.webmanifest                          0.34 kB
dist/index.html                                    0.58 kB │ gzip:  0.37 kB
dist/assets/index-DQN4oEq0.css                     4.02 kB │ gzip:  1.51 kB
dist/assets/workbox-window.prod.es5-Bd17z0YL.js    5.65 kB │ gzip:  2.20 kB
dist/assets/index-BMARZaXt.js                    271.25 kB │ gzip: 84.72 kB

✓ built in 97ms

PWA v2.0.0
mode      generateSW
precache  14 entries (274.92 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

## Self-Review

- Confirmed scale-degree preference storage still uses the same schema shape and key.
- Confirmed interval fingerprint normalization ignores `questionCount`, sorts by domain order, and pins generator/scoring versions to the task brief values.
- Confirmed invalid interval saves short-circuit before `setItem`, preserving the last valid stored config.

## Concerns

- Task 5 still needs to wire `IntervalConfig` into app routing/startup and call `saveLastConfig(..., "interval", ...)` only after successful session creation.

## Review Fix Follow-Up

### Scope

- Important finding 1: render interval candidate checkbox labels from `INTERVAL_LABELS`, not raw IDs.
- Important finding 2: cover reversed question range and fully outside-playable question range with exact Chinese messages.
- Preference malformed-field follow-up was intentionally left untouched for this pass.

### Review-Fix RED Attempt 1

Command:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Output:

```text
> goldear@0.0.0 test
> vitest run src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/ui/IntervalConfig.test.tsx (6 tests | 2 failed) 236ms
   × shows the interval controls and submits the default interval setup 114ms
   × rejects a question range outside the playable bounds with the concrete message 46ms

 FAIL  src/ui/IntervalConfig.test.tsx > shows the interval controls and submits the default interval setup
TestingLibraryElementError: Unable to find an accessible element with the role "checkbox" and name "Perfect Unison"

Result note:
- The label finding was a real RED.
- The new outside-playable test was targeting the wrong edge path with `47..84`, which still overlaps the playable range and therefore does not trigger `question-range-outside-playable-range`.
```

### Review-Fix RED Attempt 2

Command:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Output:

```text
> goldear@0.0.0 test
> vitest run src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/ui/IntervalConfig.test.tsx (6 tests | 1 failed) 207ms
   × shows the interval controls and submits the default interval setup 114ms

 FAIL  src/ui/IntervalConfig.test.tsx > shows the interval controls and submits the default interval setup
TestingLibraryElementError: Unable to find an accessible element with the role "checkbox" and name "Perfect Unison"

Result note:
- After correcting the outside-playable case to `36..47`, both concrete range-message tests passed without production changes.
- The only remaining RED was the raw-ID label rendering bug.
```

### Review-Fix GREEN

Command:

```bash
npm test -- src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts
```

Output:

```text
> goldear@0.0.0 test
> vitest run src/ui/IntervalConfig.test.tsx src/storage/preferences.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  3 passed (3)
      Tests  29 passed (29)
   Start at  12:16:22
   Duration  766ms (environment 67%, tests 15%, setup 12%, import 3%, transform 2%)
```

### Review-Fix Full Check

Command:

```bash
npm run check
```

Output:

```text
> goldear@0.0.0 check
> npm run lint && npm run test && npm run build


> goldear@0.0.0 lint
> eslint .


> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  30 passed (30)
      Tests  281 passed (281)
   Start at  12:16:35
   Duration  3.08s (environment 67%, tests 15%, setup 14%, import 2%, transform 1%)

Environment  jsdom was created 30 times · 19.78s total, 67% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments


> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 44 modules transformed.
rendering chunks...
computing gzip size...
dist/manifest.webmanifest                          0.34 kB
dist/index.html                                    0.58 kB │ gzip:  0.37 kB
dist/assets/index-DQN4oEq0.css                     4.02 kB │ gzip:  1.51 kB
dist/assets/workbox-window.prod.es5-Bd17z0YL.js    5.65 kB │ gzip:  2.20 kB
dist/assets/index-BMARZaXt.js                    271.25 kB │ gzip: 84.72 kB

✓ built in 95ms

PWA v2.0.0
mode      generateSW
precache  14 entries (274.92 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

### Review-Fix Result

- Candidate checkbox labels now render from `INTERVAL_LABELS`.
- Raw interval IDs remain the config values and React keys only.
- Reversed-range and fully outside-playable message coverage is now explicit in `src/ui/IntervalConfig.test.tsx`.
