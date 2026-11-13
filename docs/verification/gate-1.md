# Gate 1 — Task 1 Verification

## Task 5 RED

_Command:_ `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

_Result:_ failed as expected: both new suites could not resolve the missing `./reducer` and `./use-training-session` modules (2 failed suites, 0 tests).

## Task 5 GREEN

_Commands:_

- `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx src/audio/audio-engine.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Result:_ focused suites passed (3 files, 18 tests). Full-suite and final command results are recorded with the Task 5 commit report.

## Task 5 lifecycle regression RED/GREEN

_RED command:_ `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

_RED result:_ 2 hook tests failed: `start()` never called `db.createSession`, and the old playback/timing lifecycle did not satisfy the new integration assertions.

_GREEN commands:_

- `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`
- `npm test -- src/audio/audio-engine.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

## Task 5 required-matrix follow-up

_Focused commands:_ `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx` (2 files, 10 tests) and `npm test -- src/audio/audio-engine.test.ts` (1 file, 12 tests).

_Final commands:_ `npm test` (12 files, 75 tests), `npm run lint`, `npm run build`, and `git diff --check`; all passed.

## Task 5 Batch A interruption recovery

_RED:_ `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx` initially failed the new excluded-retry identity assertion: React produced an equivalent immutable attempt snapshot rather than preserving object identity across the dispatched error state.

_GREEN:_ reducer/hook focused suite passed 2 files/13 tests; AudioEngine focused suite passed 1 file/12 tests; full suite passed 12 files/78 tests. `npm run lint`, `npm run build`, and `git diff --check` passed.

## Task 5 Batch B replay and session boundaries

_RED:_ `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx` failed the non-running replay regression because replay cancelled audio and then interruption cancelled it again (2 calls instead of 1).

_GREEN:_ reducer/hook focused suite passed 2 files/20 tests; AudioEngine focused suite passed 1 file/12 tests; full suite passed 12 files/85 tests. `npm run lint`, `npm run build`, and `git diff --check` passed.

## Task 1 RED

_Command:_ `npm test -- src/domain/music.test.ts`

_Output:_

```
> goldear@0.0.0 test
> vitest run src/domain/music.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/domain/music.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/domain/music.test.ts [ src/domain/music.test.ts ]
Error: Failed to resolve import "./music" from "src/domain/music.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/domain/music.test.ts:7:7
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { majorDegreeOffset, midiForDegreeInRange, midiToFrequency, pitchClassOf } from "./music";
     |                                                                                          ^
  3  |  describe("music primitives", () => {
  4  |  	it("maps A4 to 440 Hz", () => {

 Test Files  1 failed (1)
      Tests  no tests
   Start at  16:46:23
   Duration  412ms (environment 97%, transform 2%, setup 1%, worker 1%)
```

## Task 1 GREEN

_Commands:_

- `npm test -- src/domain/music.test.ts`
- `npm run lint`
- `npm run build`

_Output:_

```
> goldear@0.0.0 test
> vitest run src/domain/music.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  16:46:37
   Duration  432ms (environment 93%, transform 4%, import 1%, tests 1%, setup 1%, worker 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 64ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

---

# Gate 1 — Task 3 Verification

## Task 3 RED (loader)

_Command:_ `npm test -- src/audio/sample-loader.test.ts`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/sample-loader.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/audio/sample-loader.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/audio/sample-loader.test.ts [ src/audio/sample-loader.test.ts ]
Error: Failed to resolve import "./sample-loader" from "src/audio/sample-loader.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/audio/sample-loader.test.ts:3:35
  1  |  import { describe, expect, it, vi } from "vitest";
  2  |  import { createSampleLoader } from "./sample-loader";
     |                                      ^
  3  |  function responseWithArrayBuffer(bytes) {
  4  |  	return { arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  no tests
   Start at  18:30:37
   Duration  439ms (environment 85%, setup 13%, transform 1%, worker 1%)
```

## Task 3 GREEN (loader)

_Command:_ `npm test -- src/audio/sample-loader.test.ts`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/sample-loader.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  18:35:08
   Duration  1.10s (environment 82%, setup 14%, transform 3%, import 1%)
```

## Task 3 RED (engine)

_Command:_ `npm test -- src/audio/audio-engine.test.ts`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/audio/audio-engine.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/audio/audio-engine.test.ts [ src/audio/audio-engine.test.ts ]
Error: Failed to resolve import "./audio-engine" from "src/audio/audio-engine.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/audio/audio-engine.test.ts:4:28
  1  |  import { describe, expect, it, vi } from "vitest";
  2  |  import { AudioEngine } from "./audio-engine";
     |                               ^
  3  |  import { createSampleLoader } from "./sample-loader";
  4  |  function oneNotePlan(midi, options = {}) {
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  no tests
   Start at  18:31:44
   Duration  442ms (environment 86%, setup 12%, transform 1%, worker 1%)
```

## Task 3 GREEN (engine and full verification)

_Commands:_

- `npm test -- src/audio/audio-engine.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  18:35:08
   Duration  1.39s (environment 63%, tests 24%, setup 10%, transform 2%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  7 passed (7)
      Tests  42 passed (42)
   Start at  18:35:08
   Duration  1.41s (environment 78%, setup 14%, tests 5%, transform 2%, import 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 155ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## Task 3 Fix Review RED (lifecycle teardown)

_Command:_ `npm test -- src/audio/audio-engine.test.ts`

_Expected failure reason:_ a mid-schedule `audio-context-blocked` rejection should also tear down the already-started first source/gain pair, but the current engine only leaves the timed release stop in place and does not perform explicit teardown on the error path.

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/audio/audio-engine.test.ts (9 tests | 1 failed) 329ms
   ❯ AudioEngine (9)
     × tears down already-started nodes when scheduling fails mid-playback 8ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/audio/audio-engine.test.ts > AudioEngine > tears down already-started nodes when scheduling fails mid-playback
AssertionError: expected [ [ 10.94 ] ] to deep equally contain []

- Expected
+ Received

- []
+ [
+   [
+     10.94,
+   ],
+ ]

 ❯ src/audio/audio-engine.test.ts:219:49
    217|     await expect(engine.play(plan)).rejects.toThrow("audio-context-blo…
    218|     expect(context.sources).toHaveLength(1);
    219|     expect(context.sources[0]?.stop.mock.calls).toContainEqual([]);
       |                                                 ^
    220|     expect(context.sources[0]?.disconnect).toHaveBeenCalledOnce();
    221|     expect(context.gains).toHaveLength(1);

 Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
   Start at  18:41:44
   Duration  777ms (tests 47%, environment 43%, setup 7%, transform 3%)
```

## Task 3 Fix Review GREEN

_Commands:_

- `npm test -- src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  16 passed (16)
   Start at  18:43:21
   Duration  1.44s (environment 68%, tests 16%, setup 15%, transform 1%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  7 passed (7)
      Tests  48 passed (48)
   Start at  18:43:21
   Duration  1.43s (environment 76%, setup 17%, tests 5%, transform 1%, import 1%, worker 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 89ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## Task 3 Final Fix Round RED (late `onended`)

_Command:_ `npm test -- src/audio/audio-engine.test.ts`

_Expected failure reason:_ a previously queued `onended` callback still runs after cancellation or error teardown and attempts a second disconnect before any obsolescence guard, so the callback throws instead of becoming a harmless no-op.

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/audio/audio-engine.test.ts (11 tests | 2 failed) 376ms
   ❯ AudioEngine (11)
     × ignores a queued late onended callback after cancellation without tearing down twice 56ms
     × ignores a queued late onended callback after error teardown without changing the original rejection 1ms

 FAIL  src/audio/audio-engine.test.ts > AudioEngine > ignores a queued late onended callback after cancellation without tearing down twice
AssertionError: expected [Function] to not throw an error but 'Error: source-double-disconnect' was thrown

 FAIL  src/audio/audio-engine.test.ts > AudioEngine > ignores a queued late onended callback after error teardown without changing the original rejection
AssertionError: expected [Function] to not throw an error but 'Error: source-double-disconnect' was thrown

 Test Files  1 failed (1)
      Tests  2 failed | 9 passed (11)
   Start at  18:47:38
   Duration  828ms (tests 50%, environment 41%, setup 6%, transform 3%, import 1%)
```

## Task 3 Final Fix Round GREEN

_Commands:_

- `npm test -- src/audio/audio-engine.test.ts`
- `npm test -- src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  18:49:03
   Duration  1.34s (environment 50%, tests 35%, setup 12%, transform 2%, import 1%)

> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  18 passed (18)
   Start at  18:49:03
   Duration  1.35s (environment 61%, tests 21%, setup 14%, transform 2%, import 1%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  7 passed (7)
      Tests  50 passed (50)
   Start at  18:49:03
   Duration  1.29s (environment 81%, setup 10%, tests 8%, transform 1%, import 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 255ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

---

## Task 1 Toolchain Alignment Fix (2026-11-02)

### Human Resolution

The initial locked set pinned `typescript@7.0.2`, but `typescript-eslint@8.72.1` declares a peer range requiring `typescript < 6.1.0`, which forces `npm install` into a peer-conflict unless `--legacy-peer-deps` is used. The approved resolution is to pin TypeScript to `6.0.3` and keep `typescript-eslint@8.72.1`, restoring strict installs and enabling real TypeScript linting.

### Strict Install Proof (`npm ci`, no legacy flags)

_Command:_ `npm_config_cache=/private/tmp/goldear-npm-cache npm ci`

_Output:_

```
npm warn deprecated glob@11.1.0: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me

added 511 packages, and audited 512 packages in 4s

145 packages are looking for funding
  run `npm fund` for details

20 vulnerabilities (2 low, 18 moderate)
```

### ESLint TS Config Proof

_Command:_ `npm exec -- eslint --print-config src/domain/music.ts`

_Assertion:_ printed config includes `parser: "typescript-eslint/parser@8.72.1"` and `@typescript-eslint/*` rules, proving TypeScript parsing/linting is active for `.ts`.

_Output excerpt:_

```
"@typescript-eslint:@typescript-eslint/eslint-plugin@8.72.1"
"parser": "typescript-eslint/parser@8.72.1"
```

### Verification Commands

_Commands:_

- `npm run lint`
- `npm test -- src/domain/music.test.ts`
- `npm run build`
- `npm audit --omit=dev`
- `git diff --check`

_Output:_

```
> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 test
> vitest run src/domain/music.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  10 passed (10)

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
✓ built in 61ms

found 0 vulnerabilities
```

---

## Task 1 Testing Library Peer Transitive Fix (2026-11-02)

### Resolution

`@testing-library/dom` is a peer dependency of `@testing-library/jest-dom@7.0.1` and `@testing-library/user-event@14.6.8`. We removed `@testing-library/dom` from the project’s direct dependencies and let npm 10 resolve it from peers; the resolved version is pinned in `package-lock.json`.

### Strict Install + Resolution Proof

_Commands:_

- `npm_config_cache=/private/tmp/goldear-npm-cache npm ci`
- `npm ls @testing-library/dom`

_Output:_

```
added 511 packages, and audited 512 packages in 5s

goldear@0.0.0 /Users/simon/playground/GoldEar
├─┬ @testing-library/jest-dom@7.0.1
│ └── @testing-library/dom@10.4.2
├─┬ @testing-library/react@16.3.3
│ └── @testing-library/dom@10.4.2 deduped
└─┬ @testing-library/user-event@14.6.8
  └── @testing-library/dom@10.4.2 deduped
```

### Verification

_Commands:_

- `npm run lint`
- `npm test -- src/domain/music.test.ts`
- `npm run build`
- `npm audit --omit=dev`
- `git diff --check`

_Output (summary):_

```
lint ✅
test ✅ (10 tests)
build ✅
audit --omit=dev ✅ (found 0 vulnerabilities)
diff --check ✅
```

---

# Gate 1 — Task 2 Verification

## Task 2 RED

_Command:_ `npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts`

_Output:_

```
> goldear@0.0.0 test
> vitest run src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/domain/shuffle-bag.test.ts (0 test)
 ❯ src/features/scale-degree/model.test.ts (0 test)
 ❯ src/features/scale-degree/hints.test.ts (0 test)
 ❯ src/features/scale-degree/feedback.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 4 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/domain/shuffle-bag.test.ts [ src/domain/shuffle-bag.test.ts ]
Error: Failed to resolve import "./shuffle-bag" from "src/domain/shuffle-bag.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/domain/shuffle-bag.test.ts:3:27
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { ShuffleBag } from "./shuffle-bag";
     |                              ^
  3  |  function rngSequence(values) {
  4  |  	let idx = 0;

 FAIL  src/features/scale-degree/feedback.test.ts [ src/features/scale-degree/feedback.test.ts ]
Error: Failed to resolve import "./feedback" from "src/features/scale-degree/feedback.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/features/scale-degree/feedback.test.ts:5:41
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { buildScaleDegreeFeedback } from "./feedback";
     |                                            ^

 FAIL  src/features/scale-degree/hints.test.ts [ src/features/scale-degree/hints.test.ts ]
Error: Failed to resolve import "./hints" from "src/features/scale-degree/hints.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/features/scale-degree/hints.test.ts:5:45
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { buildHintPlan, findCueAnchor } from "./hints";
     |                                                ^

 FAIL  src/features/scale-degree/model.test.ts [ src/features/scale-degree/model.test.ts ]
Error: Failed to resolve import "./model" from "src/features/scale-degree/model.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/features/scale-degree/model.test.ts:6:88
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { midiForDegreeInRange } from "../../domain/music";
  3  |  import { ScaleDegreeGenerator, validateScaleDegreeConfig } from "./model";
     |                                                                   ^


 Test Files  4 failed (4)
      Tests  no tests
   Start at  18:03:01
   Duration  878ms (environment 85%, setup 14%, transform 1%)
```

## Task 2 GREEN

_Commands:_

- `npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`

_Output:_

```
> goldear@0.0.0 test
> vitest run src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  4 passed (4)
     Tests  20 passed (20)
   Start at  18:09:09
   Duration  567ms (environment 81%, setup 13%, transform 3%, tests 1%, import 1%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  5 passed (5)
     Tests  30 passed (30)
   Start at  18:09:17
   Duration  598ms (environment 83%, setup 14%, transform 1%, tests 1%, import 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 54ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## Task 2 Fix/Regression Verification (Approved `PIANO_RANGE` 48..84)

_Commands:_

- `npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```
> goldear@0.0.0 test
> vitest run src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts

 RUN  v5.0.5 /Users/simon/playground/GoldEar

 Test Files  4 passed (4)
      Tests  22 passed (22)
   Start at  18:19:23
   Duration  568ms (environment 80%, setup 13%, transform 5%, tests 1%, import 1%)

> goldear@0.0.0 test
> vitest run

 RUN  v5.0.5 /Users/simon/playground/GoldEar

 Test Files  5 passed (5)
      Tests  32 passed (32)
   Start at  18:19:41
   Duration  620ms (environment 82%, setup 13%, transform 2%, import 1%, tests 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 53ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## Task 4 RED

_Command:_ `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/statistics/minimum-summary.test.ts (0 test)
 ❯ src/storage/db.test.ts (0 test)
 ❯ src/statistics/fingerprint.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 3 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/statistics/fingerprint.test.ts [ src/statistics/fingerprint.test.ts ]
Error: Failed to resolve import "./fingerprint" from "src/statistics/fingerprint.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/statistics/fingerprint.test.ts:5:63
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { fingerprintConfig, normalizeFingerprintPayload } from "./fingerprint";
     |                                                                  ^
  3  |  function scaleDegreePayload(candidateSet) {
  4  |   return {
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯

 FAIL  src/statistics/minimum-summary.test.ts [ src/statistics/minimum-summary.test.ts ]
Error: Failed to resolve import "./minimum-summary" from "src/statistics/minimum-summary.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/statistics/minimum-summary.test.ts:5:37
  1  |  import { describe, expect, it } from "vitest";
  2  |  import { summarizeFingerprint } from "./minimum-summary";
     |                                        ^
  3  |  function baseAttempt(overrides = {}) {
  4  |   return {
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯

 FAIL  src/storage/db.test.ts [ src/storage/db.test.ts ]
Error: Failed to resolve import "./db" from "src/storage/db.test.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: /Users/simon/playground/GoldEar/src/storage/db.test.ts:5:50
  1  |  import { afterEach, describe, expect, it } from "vitest";
  2  |  import { PersistenceError, openGoldenEarDb } from "./db";
     |                                                     ^
  3  |  const NORMALIZED_CONFIG = {
  4  |   version: 1,
 ❯ TransformPluginContext._formatLog node_modules/vite/dist/node/chunks/node.js:8803:39
 ❯ TransformPluginContext.error node_modules/vite/dist/node/chunks/node.js:8800:14
 ❯ resolveId node_modules/vite/dist/node/chunks/node.js:26594:18
 ❯ node_modules/vite/dist/node/chunks/node.js:26693:23
 ❯ TransformPluginContext.transform node_modules/vite/dist/node/chunks/node.js:26666:4
 ❯ EnvironmentPluginContainer.transform node_modules/vite/dist/node/chunks/node.js:8582:14
 ❯ loadAndTransform node_modules/vite/dist/node/chunks/node.js:20155:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯


 Test Files  3 failed (3)
      Tests  no tests
   Start at  18:55:06
   Duration  615ms (environment 82%, setup 15%, transform 2%)
```

## Task 4 GREEN

_Commands:_

- `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  3 passed (3)
      Tests  11 passed (11)
   Start at  18:56:12
   Duration  551ms (environment 81%, setup 14%, transform 2%, tests 1%, import 1%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  10 passed (10)
      Tests  61 passed (61)
   Start at  18:57:06
   Duration  1.58s (environment 73%, setup 19%, tests 4%, transform 2%, worker 1%, import 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 82ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

## Task 4 Review Fix RED

_Command:_ `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts`

_Notes:_

- This run included the new native commit-abort regression for `saveAttempt`.
- Before any production change, that commit-abort regression already passed, which verified the existing `tx.done` wait behavior honestly.
- The only product REDs in this run were the missing `SessionNotFoundError` distinction and the unsupported interval fingerprint guard.

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/storage/db.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/statistics/fingerprint.test.ts (5 tests | 1 failed) 13ms
   ❯ fingerprintConfig (4)
     × rejects unsupported exercise kinds at runtime 4ms
 ❯ src/storage/db.test.ts (6 tests | 1 failed) 14ms
   ❯ openGoldenEarDb (6)
     × rejects finishSession for a missing session with SessionNotFoundError instead of PersistenceError 5ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/statistics/fingerprint.test.ts > fingerprintConfig > rejects unsupported exercise kinds at runtime
AssertionError: promise resolved "{ payload: { version: 1, …(10) }, …(1) }" instead of rejecting

- Expected
+ Received

- Error {
-   "message": "rejected promise",
+ {
+   "hash": "cca54393abad3d30902d8a27190a699f995bd3c975ea0ab9eb7f3aeeb3ce1b8a",
+   "payload": {
+     "assetVersion": "piano-demo-v1",
+     "candidateSet": [
+       "M3",
+       "P5",
+     ],
+     "exerciseKind": "interval",
+     "generatorVersion": "interval-generator-v1",
+     "hintKind": null,
+     "instrumentId": "piano",
+     "intervalForms": [
+       "melodicAscending",
+     ],
+     "questionRange": {
+       "maxMidi": 72,
+       "minMidi": 48,
+     },
+     "scoringVersion": "interval-scoring-v1",
+     "tonicPitchClass": null,
+     "version": 1,
+   },
  }

 ❯ src/statistics/fingerprint.test.ts:93:6
     91|         scoringVersion: "interval-scoring-v1",
     92|       } as never),
     93|     ).rejects.toThrow("unsupported-exercise-kind: interval");
       |      ^
     94|   });
     95| });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  src/storage/db.test.ts > openGoldenEarDb > rejects finishSession for a missing session with SessionNotFoundError instead of PersistenceError
AssertionError: expected PersistenceError: Persistence failed duri… { …(2) } to match object { name: 'SessionNotFoundError', …(2) }
(3 matching properties omitted from actual)

- Expected
+ Received

- {
-   "message": "Session missing-session not found",
-   "name": "SessionNotFoundError",
-   "sessionId": "missing-session",
+ PersistenceError {
+   "name": "PersistenceError",
  }

 ❯ src/storage/db.test.ts:172:30
    170|       const rejection = db.finishSession("missing-session", 1_762_054_…
    171|
    172|       await expect(rejection).rejects.toMatchObject({
       |                              ^
    173|         name: "SessionNotFoundError",
    174|         sessionId: "missing-session",

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


 Test Files  2 failed (2)
      Tests  2 failed | 9 passed (11)
   Start at  19:03:51
   Duration  496ms (environment 78%, setup 14%, tests 3%, transform 3%, import 1%)
```

## Task 4 Review Fix GREEN

_Commands:_

- `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts`
- `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts`
- `npm test`
- `npm run lint`
- `npm run build`
- `git diff --check`

_Output:_

```text
> goldear@0.0.0 test
> vitest run src/storage/db.test.ts src/statistics/fingerprint.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  19:04:33
   Duration  1.33s (environment 91%, setup 6%, tests 1%, transform 1%)

> goldear@0.0.0 test
> vitest run src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  3 passed (3)
      Tests  14 passed (14)
   Start at  19:04:32
   Duration  1.44s (environment 84%, setup 12%, tests 2%, transform 1%)

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  10 passed (10)
      Tests  64 passed (64)
   Start at  19:04:32
   Duration  1.92s (environment 82%, setup 12%, tests 4%, import 1%, transform 1%)

> goldear@0.0.0 lint
> eslint .

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 147ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```


## Task 5 Batch C1a — retired questions and async lifecycle guards

Base: `aeec9219c1faade606f9a540d0c0cdecb45b3e40`. Scope: retire committed
excluded questions; reserve start/recovery synchronously; invalidate playback and
lifecycle continuations on interruption/unmount. Included feedback behavior and
the exact phase union are preserved. No AudioEngine production changes required.

Regression-first RED (exit 1), before production changes:

`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

```text

> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/reducer.test.ts (6 tests | 1 failed) 6ms
   ❯ trainingReducer (6)
     × retires a committed excluded question while preserving included feedback 5ms
 ❯ src/session/use-training-session.test.tsx (28 tests | 11 failed) 217ms
   ❯ useTrainingSession (28)
     × does not re-save a retired excluded question after a later interruption 10ms
     × reserves concurrent start before deferred resume 1ms
     × reserves concurrent start before deferred createSession 1ms
     × abandons start when phase changes during deferred resume 2ms
     × reserves recovery before a deferred resume and rejects duplicate recovery 1ms
     × invalidates deferred start-resume work on unmount 1ms
     × invalidates deferred createSession work on unmount 1ms
     × invalidates deferred recovery-resume work on unmount 1ms
     × invalidates deferred play work on unmount 54ms
     × invalidates deferred save work on unmount 1ms
     × ignores an interrupted playback completion after fresh recovery starts 54ms



 Test Files  2 failed (2)
      Tests  12 failed | 22 passed (34)
   Start at  19:24:22
   Duration  743ms (environment 63%, tests 20%, setup 11%, transform 3%, import 2%)

```

Failures observed: excluded questions remained active and attempted a duplicate
ID write; deferred resume/createSession accepted concurrent starts; start issued
a session write after exit during resume; deferred recovery called resume twice;
unmount allowed late generator/play or reducer calls; an interrupted playback
prevented fresh recovery. The phase-change tests for deferred createSession and
recovery already passed on the base; they remain regression coverage.

A further regression was added before extending playback guards to replay. A
retired replay rejection interrupted the fresh recovery question, issuing a second
excluded save. RED (exit 1):

```text

> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/use-training-session.test.tsx (29 tests | 1 failed) 269ms
   ❯ useTrainingSession (29)
     × ignores a retired replay rejection after fresh recovery starts 57ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > ignores a retired replay rejection after fresh recovery starts
AssertionError: expected "vi.fn()" to be called once, but got 2 times
 ❯ src/session/use-training-session.test.tsx:176:30
    174|     await waitFor(() => expect(f.audio.play).toHaveBeenCalledTimes(3));
    175|     await act(async () => { replay.reject(new Error("obsolete-playback…
    176|     expect(f.db.saveAttempt).toHaveBeenCalledOnce();
       |                              ^
    177|     expect(result.current.state).toMatchObject({ phase: "playing", que…
    178|     await act(async () => { fresh.resolve("completed"); await recovery…

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 34 passed (35)
   Start at  19:25:12
   Duration  763ms (environment 58%, tests 24%, setup 11%, transform 5%, import 2%)

```

Final GREEN (all commands exit 0):

`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  35 passed (35)
   Start at  19:25:27
   Duration  1.64s (environment 69%, setup 14%, tests 10%, transform 3%, import 2%, worker 1%)
```

`npm test -- src/audio/audio-engine.test.ts`

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:25:27
   Duration  1.73s (environment 60%, tests 26%, setup 11%, transform 3%, import 1%)
```

`npm test`

```text
> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  12 passed (12)
      Tests  100 passed (100)
   Start at  19:25:27
   Duration  1.69s (environment 79%, setup 11%, tests 6%, transform 2%, import 1%)
```

`npm run lint`

```text
> goldear@0.0.0 lint
> eslint .
```

`npm run build`

```text
> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 87ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

`git diff --check` — exit 0, no output (checked again after this evidence update).

Full suite: 12 files / 100 tests; all 85 prior tests remain passing, with 15 added
regressions. Reducer calls are explicitly spied on after unmount, so the cleanup
checks do not rely on React warnings or the last rendered state. Already-issued
DB writes can settle without dispatch. Next/retry/exit concurrency and broader
interruption/error classification remain outside this batch.


## Task 5 Batch C1b — retry, completion, and exit reservations

Base: `0047fd8541be6a3ef1f6ee8ec3efe026af2df857`. Scope: reserve retries and
finalization synchronously; cancel/invalidate playback before next or exit;
block new work during exit; preserve unfinished DB sessions when exiting with a
blocked pending attempt. The public API, pure reducer, exact phase union, and
C1a lifecycle guards are preserved. No AudioEngine or resource changes.

Regression-first RED (exit 1), before production edits:

`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/use-training-session.test.tsx (48 tests | 16 failed) 293ms
   ❯ useTrainingSession (48)
     × reserves a deferred included retry, preserves identity, and releases a failed reservation 11ms
     × reserves a deferred excluded retry, preserves identity, and releases a failed reservation 2ms
     × reserves fixed-final completion synchronously on success 2ms
     × reserves fixed-final completion synchronously on failure 1ms
     × reserves unlimited exit synchronously on success and allows retry after failure 2ms
     × reserves unlimited exit synchronously on failure and allows retry after failure 1ms
     × blocks new work during deferred exit from preparing 1ms
     × blocks new work during deferred exit from feedback 1ms
     × blocks new work during deferred exit from audio-blocked 2ms
     × exits a blocked included attempt without finishing the unlimited DB session 1ms
     × exits a blocked excluded attempt without finishing the unlimited DB session 1ms
     × rejects answers during replay, then cancels before exactly one non-final advance 1ms
     × cancels audio before fixed-final next advances 1ms
     × cancels audio before non-final next advances 1ms
     × invalidates deferred retry success after exit 2ms
     × invalidates deferred retry failure after exit 1ms

 Test Files  1 failed | 1 passed (2)
      Tests  16 failed | 38 passed (54)
     Errors  1 error
   Start at  19:28:39
   Duration  819ms (environment 58%, tests 25%, setup 10%, transform 4%, import 2%)
```

The 16 failures demonstrate duplicate included/excluded retry writes, duplicate
fixed-final completion, unreserved unlimited exit and new work during exit,
unlimited blocked-attempt finalization, answers accepted during replay, missing
cancel-before-next ordering, and retry reducer dispatches after exit. Three new
unmount continuation cases already passed because C1a mounted guards protected
retry, final-next, and exit. All 35 prior focused tests stayed passing.

The first implementation run passed 53/54 tests but exposed test instrumentation
issues: an unused queued generator mock prevented the order probe, and persistent
cancel assertions were also invoked by later visibility cleanup. The test probes
were corrected; no product behavior was changed for those issues. Four additional
checks then passed on the implementation: successful concurrent included/excluded
retry routing, sharing the completion reservation between next/exit, and old replay
ownership after failed exit. These four are supplementary coverage, not claimed REDs.

Build verification initially caught TS2367 on a redundant completed-phase check
narrowed by the exit entry guard. The shared completion reservation and lifecycle
guard already ensure one exit dispatch; removing the redundant comparison fixed
the type check. Focused/full tests, lint, and build were rerun after this change.

Final GREEN (all commands exit 0):

`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  58 passed (58)
   Start at  19:30:55
   Duration  1.63s (environment 70%, tests 14%, setup 13%, transform 2%, import 2%)
```

`npm test -- src/audio/audio-engine.test.ts`

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:30:41
   Duration  1.68s (environment 57%, tests 27%, setup 14%, transform 1%, worker 1%)
```

`npm test`

```text
> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  12 passed (12)
      Tests  123 passed (123)
   Start at  19:30:55
   Duration  1.61s (environment 78%, setup 12%, tests 7%, transform 2%, import 1%)
```

`npm run lint`

```text
> goldear@0.0.0 lint
> eslint .
```

`npm run build`

```text
> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 90ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

`git diff --check` — exit 0, no output (checked after this evidence update).

Final counts: focused 2 files / 58 tests; AudioEngine 1 file / 12 tests; full
12 files / 123 tests. All 100 prior tests preserved, with 23 added hook cases.
Duplicate retry uses `persistence-in-progress`; duplicate finalization uses
`completion-in-progress`. Exit rejects competing operations with their existing
not-allowed errors; start remains a no-op. Failed retry/finalization releases its
reservation, and failed exit keeps the uncompleted state available for another
operation or exit. Included/excluded blocked exits cancel audio and complete the
local route without calling `finishSession`.

Already-issued DB operations may settle after exit/unmount, but their old lifecycle
continuations do not dispatch. Broader cross-phase interruption and playback-error
classification remain deferred by the Batch C1b scope.


## Task 5 Batch C2a — interruption across preparation, persistence, and feedback

Base: `87d5057f4ce6a46ea51ee12ce8d71f4b464ce4c2`. Scope: cross-phase audio
interruption only. The pure reducer now owns `audioRecoveryRequired`; it survives
included write failure/retry without changing the exact phase union or attempt
schema. Interruption cancels and invalidates current audio/preparation immediately;
issued attempt writes retain their lifecycle so they can settle exactly once.

Preparing without a question blocks without an attempt. Deferred start and recovery
share a session-creation promise, and a retired preparation continuation cannot
play. Playing/awaiting-answer still save one excluded attempt. Interrupted included
writes keep their identity/inclusion, count on commit, retire the question, and skip
feedback. Persistence-blocked requires retry before recovery. Committed feedback
retires without another write or count change. Explicit recovery either begins one
new question or awaits fixed-quota `finishSession`, preserving C1 reservations.
The recovery marker clears only on question start or successful recovery completion.

Regression-first RED — `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`
failed before production edits (Vitest exit 1):

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/reducer.test.ts (10 tests | 4 failed) 9ms
   ❯ trainingReducer (10)
     × blocks interrupted preparation without inventing an attempt 4ms
     × preserves an included write interrupted during persisting through failure and commit 1ms
     × preserves an included write interrupted during persistence-blocked through failure and commit 1ms
     × retires committed feedback on interruption without changing inclusion 1ms
 ❯ src/session/use-training-session.test.tsx (61 tests | 9 failed) 297ms
   ❯ useTrainingSession (61)
     × interrupts idle preparation and recovers exactly one question 9ms
     × interrupts resume preparation and recovers exactly one question 1ms
     × interrupts createSession preparation and recovers exactly one question 1ms
     × interrupts an in-flight included write on success without replacing it 2ms
     × interrupts an in-flight included write on failure without replacing it 2ms
     × keeps storage retry first after interrupting a blocked included attempt 1ms
     × keeps storage retry first after interrupting a blocked excluded attempt 4ms
     × skips interrupted non-final feedback and recovers without another write 1ms
     × skips interrupted fixed-final feedback and recovers without another write 1ms

Test Files  2 failed (2)
      Tests  13 failed | 58 passed (71)
   Start at  19:34:31
   Duration  835ms (environment 55%, tests 25%, setup 10%, transform 7%, import 2%)
```

All 58 prior focused tests passed. The 13 failures reproduce missing cancellation
and state transitions in idle/deferred preparation, in-flight included persistence,
included/excluded blocked persistence, and committed feedback. They also pin exact
attempt identity, pending recovery rejection, and recovery routing.

First GREEN — the same focused command exited 0: 2 files / 71 tests at 19:35:01.
Two further cases were added after that GREEN as supplementary coverage, not
claimed RED: shared deferred creation with repeated interruption during recovery,
and fixed-quota recovery after included commit with resume/finish failures.
Final focused GREEN (exit 0):

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx

 RUN  v5.0.5 /Users/simon/playground/GoldEar

 Test Files  2 passed (2)
      Tests  73 passed (73)
   Start at  19:35:44
   Duration  888ms (environment 54%, tests 29%, setup 10%, transform 4%, import 2%)
```
`npm test -- src/audio/audio-engine.test.ts` — exit 0

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:36:05
   Duration  1.47s (environment 61%, tests 31%, setup 6%, transform 1%)
```

`npm test` — exit 0

```text
> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  12 passed (12)
      Tests  138 passed (138)
   Start at  19:36:05
   Duration  1.58s (environment 76%, setup 14%, tests 8%, transform 1%, import 1%)
```

`npm run lint` — exit 0

```text
> goldear@0.0.0 lint
> eslint .
```

`npm run build` — exit 0

```text
> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 89ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
npm notice
npm notice New major version of npm available! 10.9.8 -> 12.2.1
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.1
npm notice To update run: npm install -g npm@12.2.1
npm notice
```

`git diff --check` — exit 0, no output (checked after this evidence update).

Final counts: focused 2 files / 73 tests, AudioEngine 1 file / 12 tests, full
12 files / 138 tests. All 123 prior tests remain passing; 15 cases added.
No C2a blocker found. Already-issued DB operations can settle after audio
interruption; exit/unmount still invalidate their continuations. Playback error
classification outside AudioContext interruption remains deferred. No AudioEngine,
UI, PWA, dependency, schema, interval, or resource changes in this batch.


## Task 5 Batch C2b — truthful playback failure classification

Base: `d68bd00c6706c716dede95a8425b059696c14f9c`. Final C2b scope only.
Catch classification uses current document visibility and AudioEngine state,
without inspecting the error message. Visible/running question playback failures
reject with the original error and dispatch the pure, data-free `PLAYBACK_FAILED`
transition: retire the unplayed question in existing `audio-blocked`, with no
pending attempt or save. Explicit recovery calls `resumeFromUserGesture` even
when context is running, reserves recovery, and generates/plays one fresh question.
The failed question cannot be scored, and early fixed-count exit remains available.

Visible/running cue/prompt rejection preserves awaiting-answer and its timing
origin, propagates the original error, and creates no attempt or implicit resume.
Replay counts now increment only for current, completed playback. Hidden or
non-running rejection continues through C2a's verified interruption/save route.
Lifecycle/playback generation checks precede classification and counter updates,
so retired playback cannot dispatch, save, cancel newer playback, or release its
ownership. The exact phase union and public API are preserved.

Strict pre-production RED: 2 failed files, 8 failed / 81 passed tests (89 total).
The first test run also found four test-probe failures from reference comparison
between React's rendered pending attempt and the synchronously reduced DB payload.
Those probes were corrected to immutable data equality before the definitive RED
below; they are not product failures. All 73 prior focused tests passed. Four
control tests each exercise hidden/running, suspended, interrupted, and closed
observations without emitting listeners, proving catch classification directly.
Four stale sample rejection tests cover cancelled exit, start/replay unmount,
and a retired replay rejected after fresh recovery/answer/next. Those controls
already passed at RED and are not claimed as regression failures.

Definitive RED — before production changes, exit 1:

`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

```text

> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/reducer.test.ts (11 tests | 1 failed) 7ms
   ❯ trainingReducer (11)
     × retires an unplayed failed question without creating an attempt 4ms
 ❯ src/session/use-training-session.test.tsx (78 tests | 7 failed) 807ms
   ❯ useTrainingSession (78)
     × propagates start sample failure and explicitly recovers to one fresh question 11ms
     × propagates next sample failure and explicitly recovers to one fresh question 3ms
     × allows exit after a running-context scheduling failure without scoring the failed question 1ms
     × propagates replayCue sample-decode-failed without counting it or resetting response timing 2ms
     × propagates replayPrompt sample-decode-failed without counting it or resetting response timing 1ms
     × propagates replayCue schedule-failed without counting it or resetting response timing 1ms
     × propagates replayPrompt schedule-failed without counting it or resetting response timing 1ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 8 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/session/reducer.test.ts > trainingReducer > retires an unplayed failed question without creating an attempt
AssertionError: expected undefined to match object { phase: 'audio-blocked', …(5) }

- Expected:
{
  "audioRecoveryRequired": true,
  "includedCount": 0,
  "pendingAttempt": null,
  "phase": "audio-blocked",
  "question": null,
  "responseStartedAt": null,
}

+ Received:
undefined

 ❯ src/session/reducer.test.ts:14:20
     12|     const playing = trainingReducer(createTrainingState(session, 10), …
     13|     const failed = trainingReducer(playing, { type: "PLAYBACK_FAILED" …
     14|     expect(failed).toMatchObject({ phase: "audio-blocked", audioRecove…
       |                    ^
     15|     expect(playing).toMatchObject({ phase: "playing", question, pendin…
     16|     expect(trainingReducer(failed, { type: "AUDIO_INTERRUPTED" })).toB…

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/8]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates start sample failure and explicitly recovers to one fresh question
AssertionError: promise resolved "undefined" instead of rejecting

- Expected:
Error {
  "message": "rejected promise",
}

+ Received:
undefined

 ❯ src/session/use-training-session.test.tsx:35:70

 ❯ node_modules/@testing-library/react/dist/act-compat.js:47:24
 ❯ process.env.NODE_ENV.exports.act node_modules/react/cjs/react.development.js:890:22
 ❯ node_modules/@testing-library/react/dist/act-compat.js:46:25
 ❯ src/session/use-training-session.test.tsx:35:11

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/8]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates next sample failure and explicitly recovers to one fresh question
AssertionError: promise resolved "undefined" instead of rejecting

- Expected:
Error {
  "message": "rejected promise",
}

+ Received:
undefined

 ❯ src/session/use-training-session.test.tsx:35:70

 ❯ node_modules/@testing-library/react/dist/act-compat.js:47:24
 ❯ process.env.NODE_ENV.exports.act node_modules/react/cjs/react.development.js:890:22
 ❯ node_modules/@testing-library/react/dist/act-compat.js:46:25
 ❯ src/session/use-training-session.test.tsx:35:11

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/8]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > allows exit after a running-context scheduling failure without scoring the failed question
AssertionError: promise resolved "undefined" instead of rejecting

- Expected:
Error {
  "message": "rejected promise",
}

+ Received:
undefined

 ❯ src/session/use-training-session.test.tsx:62:65
     60|     f.audio.play.mockRejectedValueOnce(error);
     61|     const { result } = renderHook(() => useTrainingSession(f.deps));
     62|     await act(async () => { await expect(result.current.start()).rejec…
       |                                                                 ^
     63|     expect(result.current.state).toMatchObject({ phase: "audio-blocked…
     64|     await act(() => result.current.exit());
 ❯ node_modules/@testing-library/react/dist/act-compat.js:47:24
 ❯ process.env.NODE_ENV.exports.act node_modules/react/cjs/react.development.js:890:22
 ❯ node_modules/@testing-library/react/dist/act-compat.js:46:25
 ❯ src/session/use-training-session.test.tsx:62:11

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/8]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates replayCue sample-decode-failed without counting it or resetting response timing
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates replayPrompt sample-decode-failed without counting it or resetting response timing
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates replayCue schedule-failed without counting it or resetting response timing
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > propagates replayPrompt schedule-failed without counting it or resetting response timing
AssertionError: promise resolved "undefined" instead of rejecting

- Expected:
Error {
  "message": "rejected promise",
}

+ Received:
undefined

 ❯ src/session/use-training-session.test.tsx:80:70
     78|     const awaiting = result.current.state;
     79|     f.advance(200); f.audio.play.mockRejectedValueOnce(error);
     80|     await act(async () => { await expect(result.current[operation]()).…
       |                                                                      ^
     81|     expect(result.current.state).toBe(awaiting);
     82|     expect(f.audio.currentState()).toBe("running");
 ❯ node_modules/@testing-library/react/dist/act-compat.js:47:24
 ❯ process.env.NODE_ENV.exports.act node_modules/react/cjs/react.development.js:890:22
 ❯ node_modules/@testing-library/react/dist/act-compat.js:46:25
 ❯ src/session/use-training-session.test.tsx:80:11

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/8]⎯


 Test Files  2 failed (2)
      Tests  8 failed | 81 passed (89)
   Start at  19:39:24
   Duration  1.36s (tests 47%, environment 41%, setup 8%, transform 3%, import 2%)
```

Final GREEN — `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`, exit 0:

```text

> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  89 passed (89)
   Start at  19:39:55
   Duration  1.31s (tests 48%, environment 41%, setup 7%, transform 2%, import 2%)
```

Final GREEN — `npm test -- src/audio/audio-engine.test.ts`, exit 0:

```text

> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:40:23
   Duration  1.53s (environment 62%, tests 30%, setup 6%, transform 1%)
```

Final GREEN — `npm test`, exit 0:

```text

> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  12 passed (12)
      Tests  154 passed (154)
   Start at  19:40:23
   Duration  1.83s (environment 72%, setup 12%, tests 11%, transform 2%, import 2%)

npm notice
npm notice New major version of npm available! 10.9.8 -> 12.2.1
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.1
npm notice To update run: npm install -g npm@12.2.1
npm notice
```

Final GREEN — `npm run lint`, exit 0:

```text

> goldear@0.0.0 lint
> eslint .
```

Final GREEN — `npm run build`, exit 0:

```text

> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 91ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
npm notice
npm notice New major version of npm available! 10.9.8 -> 12.2.1
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.1
npm notice To update run: npm install -g npm@12.2.1
npm notice
```

`git diff --check` — exit 0, no output; checked again after recording evidence.

Final counts: focused 2 files / 89 tests; AudioEngine 1 file / 12 tests; full
12 files / 154 tests. All 138 prior tests preserved; 16 added cases. Lint and
build exit 0. No C2b blocker found. Already-issued DB writes can still settle
after interruption; the existing exit/unmount continuation guards remain intact.
No AudioEngine, sample-loader, UI, dependency, schema, PWA, or resource edits.


## Task 5 final review fix — reconcile persistence before exit finalization

Base: `5550c0e596c8476736bea2829a577b81ac428ad0`. Scope: exit begun during an
initial included/excluded write must account for that already-issued operation
before deciding whether to finish the session. The prior exit generation bump
discarded its outcome and could strand local persistence after finish failure.

Six parameterized cases were added before production edits: included/excluded
save success followed by finish failure and a successful second exit; included/
excluded save failure without DB finalization; included/excluded unmount while
exit waits for persistence.

Genuine pre-production RED —
`npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`,
exit 1:

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar

 ❯ src/session/use-training-session.test.tsx (84 tests | 6 failed) 779ms
   ❯ useTrainingSession (84)
     × reconciles the existing included write before unlimited exit and retains accounted state after finish failure 14ms
     × reconciles the existing excluded write before unlimited exit and retains accounted state after finish failure 4ms
     × reconciles failed included write before local exit without finishing the DB session 2ms
     × reconciles failed excluded write before local exit without finishing the DB session 1ms
     × unmount invalidates persistence and exit while waiting for a included write 2ms
     × unmount invalidates persistence and exit while waiting for a excluded write 1ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > reconciles the existing included write before unlimited exit and retains accounted state after finish failure
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > reconciles the existing excluded write before unlimited exit and retains accounted state after finish failure
AssertionError: expected 1 to be +0 // Object.is equality

- Expected
+ Received

- 0
+ 1

 ❯ src/session/use-training-session.test.tsx:52:37
     50|     const accountedState = result.current.state;
     51|     await act(async () => { finish.reject(new Error("finish-failed"));…
     52|     expect(finishCallsBeforeCommit).toBe(0); expect(await exited).toBe…
       |                                     ^
     53|     expect(accountedState).toMatchObject({ phase: accountedPhase, incl…
     54|     expect(result.current.state).toEqual(accountedState);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > reconciles failed included write before local exit without finishing the DB session
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > reconciles failed excluded write before local exit without finishing the DB session
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ src/session/use-training-session.test.tsx:76:32
     74|     const settledBeforeWrite = settled;
     75|     await act(async () => { write.reject(new Error("write-failed")); a…
     76|     expect(settledBeforeWrite).toBe(false); expect(f.db.finishSession)…
       |                                ^
     77|     expect(reduce.mock.calls.filter(([, action]) => action.type === "P…
     78|     const exitStates = reduce.mock.calls.filter(([, action]) => action…

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > unmount invalidates persistence and exit while waiting for a included write
 FAIL  src/session/use-training-session.test.tsx > useTrainingSession > unmount invalidates persistence and exit while waiting for a excluded write
AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times

Received:

  1st vi.fn() call:

    Array [
      "session-1",
      1000,
    ]


Number of calls: 1

 ❯ src/session/use-training-session.test.tsx:95:75
     93|     unmount(); const reduce = vi.spyOn(reducerModule, "trainingReducer…
     94|     await act(async () => { write.resolve(); await answered; await exi…
     95|     expect(reduce).not.toHaveBeenCalled(); expect(f.db.finishSession).…
       |                                                                           ^
     96|   });
     97|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯


 Test Files  1 failed | 1 passed (2)
      Tests  6 failed | 89 passed (95)
   Start at  19:45:08
   Duration  1.55s (environment 48%, tests 36%, setup 10%, transform 4%, import 1%)
```

All six failures were expected: finish was issued before save committed, local
exit settled before a failed write, and finish was issued even when unmounted
while persistence was outstanding. All 89 prior focused tests passed. The first
implementation still failed these six cases because React's pure reducer creates
equivalent pending snapshots with different object references. The operation ref
now matches the pending logical attempt ID while retaining the exact issued
attempt and its Promise. Initial-submit assertions compare immutable attempt data;
existing retry reference-identity assertions remain intact.

The hook tracks the issued write until its persistence transition settles. Exit
reserves and cancels/invalidate audio immediately, but retains that initial write's
lifecycle until reconciliation. The exit then advances lifecycle and reads the
accounted state before deciding to finish. On successful save and failed finish,
included state remains accounted feedback (includedCount 1), while excluded state
remains audio-blocked with its question/pending attempt retired. Another exit can
finish without another save. Save failure transitions through persistence-blocked
and then completes local exit without finishSession; the DB session remains
unfinished. This preserves the existing local-exit policy for blocked writes.

While exit waits, start is a no-op and answer/replay/next/retry/resume reject with
their existing not-allowed errors. Duplicate exit rejects completion-in-progress.
Unmount invalidates both the write and exit continuations. A retry already in
flight from persistence-blocked retains the existing behavior: local exit leaves
the session unfinished and ignores the late retry continuation.

Final GREEN — `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`, exit 0:

```text
> goldear@0.0.0 test
> vitest run src/session/reducer.test.ts src/session/use-training-session.test.tsx


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  2 passed (2)
      Tests  95 passed (95)
   Start at  19:45:42
   Duration  1.39s (tests 49%, environment 38%, setup 7%, transform 4%, import 2%)
```

Final GREEN — `npm test -- src/audio/audio-engine.test.ts`, exit 0:

```text
> goldear@0.0.0 test
> vitest run src/audio/audio-engine.test.ts


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:46:00
   Duration  1.65s (environment 59%, tests 27%, setup 12%, transform 1%)
```

Final GREEN — `npm test`, exit 0:

```text
> goldear@0.0.0 test
> vitest run


 RUN  v5.0.5 /Users/simon/playground/GoldEar


 Test Files  12 passed (12)
      Tests  160 passed (160)
   Start at  19:46:00
   Duration  2.01s (environment 74%, setup 15%, tests 9%, transform 1%, import 1%, worker 1%)
```

Final GREEN — `npm run lint`, exit 0:

```text
> goldear@0.0.0 lint
> eslint .
```

Final GREEN — `npm run build`, exit 0:

```text
> goldear@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 15 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js               0.13 kB
dist/manifest.webmanifest        0.16 kB
dist/index.html                  0.44 kB │ gzip:  0.30 kB
dist/assets/index-DtFALtXJ.js  220.05 kB │ gzip: 68.86 kB

✓ built in 178ms

PWA v2.0.0
mode      generateSW
precache  4 entries (215.47 KiB)
files generated
  dist/sw.js
  dist/workbox-9c191d2f.js
```

`git diff --check` — exit 0, no output; checked after recording this evidence.

Final counts: focused 2 files / 95 tests; AudioEngine 1 file / 12 tests; full
12 files / 160 tests. All 154 prior tests preserved; 6 new cases. Lint/build pass.
Public API, reducer purity, phase union, and C1/C2 behavior are preserved. No
AudioEngine, UI, dependency, schema, or resource changes. No blocker found.
Already-issued writes still cannot be aborted on unmount; their outcomes do not
dispatch after unmount. This fix does not expand retry-from-blocked exit semantics.


## Task 6 — approved A layout, production runtime, preferences and PWA

Base: `2807a6a`. Scope is local Web/PWA only. The approved iPhone-first A layout
uses `#f7f5ef`, `#282b37`, a restrained gold ear mark, one responsive column,
44px minimum controls, visible focus, safe-area padding and `viewport-fit=cover`.
The two home modules, all scale-degree configuration fields, eight session phases,
exact-fingerprint saved statistics, audio diagnostic and storage capability UI are
implemented with semantic headings, labels, buttons, status and alert roles.
No native package/project, router, dependency, CloudBase deployment or resource
mutation is part of Task 6.

### Task 6 RED — tests before production UI/preferences

`npm test -- src/ui src/storage/preferences.test.ts`, exit 1, 19:51:05:

```text
❯ src/storage/preferences.test.ts (0 test)
❯ src/ui/ScaleDegreeConfig.test.tsx (0 test)
❯ src/ui/MinimumStats.test.tsx (0 test)
❯ src/ui/TrainingScreen.test.tsx (0 test)
❯ src/ui/HomeScreen.test.tsx (0 test)
❯ src/ui/SettingsScreen.test.tsx (0 test)
Test Files  6 failed (6)
     Tests  no tests
```

All six failed because their production modules did not exist, matching the
brief's prescribed initial RED. After preferences existed, before replacing the
placeholder App, `npm test -- src/app/App.test.tsx`, exit 1, 19:52:04:

```text
❯ src/app/App.test.tsx (4 tests | 4 failed)
× imports and navigates without constructing browser audio
× resumes inside Start before opening DB and starts a real controller once
× does not remember config if session creation fails
× diagnostic resumes before playing and tolerates persist false
Test Files  1 failed (1)
     Tests  4 failed (4)
```

Failures were missing role/name buttons in the placeholder `<h1>金耳朵</h1>`.
The earlier App import attempt failed on absent preferences and is not counted as
behavioral App RED.

### Task 6 icons — RED, deterministic generation, GREEN

Before either PNG existed, `npm test -- src/test/generated-icons.test.ts`, exit 1,
19:51:07:

```text
❯ src/test/generated-icons.test.ts (2 tests | 2 failed)
× has a valid PNG signature and exact 192 IHDR size
× has a valid PNG signature and exact 512 IHDR size
Error: ENOENT: no such file or directory, open '.../public/icons/icon-192.png'
Error: ENOENT: no such file or directory, open '.../public/icons/icon-512.png'
Test Files  1 failed (1)
     Tests  2 failed (2)
```

`node scripts/generate-icons.mjs` generated both PNGs using only Node fs and zlib,
a deterministic cubic ear geometry matching `public/icons/source.svg`, RGBA
scanlines, PNG chunks and internal CRC-32. The test reads the PNG signature, IHDR,
width/height, 8-bit depth and RGBA color type.

`npm test -- src/test/generated-icons.test.ts`, exit 0, 19:53:54:

```text
Test Files  1 passed (1)
     Tests  2 passed (2)
```

A second generator run at 19:56 produced byte-identical files (`cmp` exit 0).
SHA-256 before and after:

```text
8d750b4412f5272aaed72457971ca9983e11693b4dc875e953f1ab8471b76653  public/icons/icon-192.png
a2ba33a536b2ad2f1a7429c683ee5b676b6e131e8f1a0c07dce5d207f1d9b583  public/icons/icon-512.png
```

### Runtime decisions and additional regression RED

The production App uses internal view state and lazily creates one native
AudioContext only inside a Start/diagnostic handler. `resumeFromUserGesture()` is
the first awaited audio operation, before DB/fingerprint/session creation. The
same context decodes samples and schedules AudioEngine playback through the real
seven-root `PIANO_DEMO_MANIFEST` and `/audio/piano-demo/tone-*.wav` provider. No
oscillator/fake path exists in production. Native objects and DB opening can be
injected in tests; production defaults remain real.

A mounted child uses the existing `useTrainingSession`. StrictMode was removed
from the entrypoint to avoid development effect-remount cancellation/start hazards.
Successful IndexedDB `createSession` is the preference-save boundary; invalid
config, failed audio startup and failed session creation leave preferences alone.
Malformed/schema-mismatched stored configs return null. Feedback renders only in
committed `feedback` state and plays the saved attempt's `feedbackPlans` through
the same engine. Next/exit use the hook lifecycle to cancel it. Stats query only
DB-saved attempts by exact config fingerprint. `persist()` false/non-support only
reports risk and does not block training.

Before cancellation support, `npm test -- src/ui/TrainingScreen.test.tsx`, exit 1,
19:54:58:

```text
❯ src/ui/TrainingScreen.test.tsx (11 tests | 2 failed)
× allows 下一题 while saved feedback audio is still playing
× allows 退出训练 while saved feedback audio is still playing
AssertionError: expected "vi.fn()" to be called once, but got 0 times
Test Files  1 failed (1)
     Tests  2 failed | 9 passed (11)
```

The UI playback lock now allows these cancellation actions through the hook API.
Before the preparation gesture guard, `npm test -- src/app/App.test.tsx`, exit 1,
19:55:36:

```text
❯ src/app/App.test.tsx (5 tests | 1 failed)
× requires a fresh gesture if audio suspends during session preparation
AssertionError: expected "vi.fn()" to be called once, but got 2 times
Test Files  1 failed (1)
     Tests  1 failed | 4 passed (5)
```

The mount effect now calls start only while context is running; suspension during
DB/fingerprint preparation requires a direct retry click. No normal-flow extra
step was introduced. A subsequent probe queried the retry button before its mount
effect rendered; changing that query to `findByRole` fixed the test timing without
production changes. One extra default-runtime control test passes with native
objects injected: no context before Start, exactly one after Start, real tone-40
fetch, decoding on that context, and reuse for diagnostic. This control is
additional GREEN coverage rather than a claimed new behavioral RED.

### Task 6 final GREEN and accessibility evidence

`npm test -- src/ui src/storage/preferences.test.ts src/test/generated-icons.test.ts src/app/App.test.tsx`,
exit 0, 19:56:07:

```text
Test Files  8 passed (8)
     Tests  34 passed (34)
```

Breakdown: UI 5 files / 19 tests; preferences 1 / 7; icons 1 / 2; App 1 / 6.
Role/name interaction queries include disabled `音程 … 闸门1后开放`, `主音`,
`最低音`, `最高音`, all seven candidate checkboxes, hint/count radios,
`开始训练`, `1级`, `重播提示`, `交替播放`, `下一题`, `退出训练`,
`点按恢复音频`, `重试保存`, `重试开始`, navigation `训练 / 统计 / 设置`,
`播放诊断音` and `请求持久存储`. Errors use alert and status text uses aria-live.

`npm run check`, exit 0, 19:56:28:

```text
> goldear@0.0.0 lint
> eslint .
Test Files  20 passed (20)
     Tests  194 passed (194)
> goldear@0.0.0 build
> tsc -b && vite build
✓ 36 modules transformed.
dist/registerSW.js                0.13 kB
dist/manifest.webmanifest         0.34 kB
dist/index.html                   0.65 kB │ gzip:  0.39 kB
dist/assets/index-BbmNeVyN.css    3.94 kB │ gzip:  1.49 kB
dist/assets/index-DxL_bVsX.js   263.15 kB │ gzip: 82.14 kB
✓ built in 84ms
PWA v2.0.0
mode      generateSW
precache  14 entries (261.61 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

All 160 prior tests remain passing; 34 Task 6 tests were added. Lint and build
exit 0. The built Chinese name/description, standalone display, `/` start URL,
colors and 192/512 PNG icon entries match the brief. `registerType` is prompt,
includeAssets contains both PNGs and `audio/piano-demo/*.wav`, and navigation
fallback is `/index.html`. Build inspection confirms the two PNGs, seven existing
tracked WAVs, manifest, register script and SW. SW precaches shell/icons/WAVs;
`skipWaiting()` is only inside the explicit SKIP_WAITING message listener and
is not an unconditional update activation. No browser/native/offline/pitch quality
acceptance is claimed by Task 6; those remain subsequent gates.

Self-review: all eight phase bodies have independent rendering; only awaiting-answer
has answer controls; unsaved pending attempts never render saved feedback; retry
and recovery call public hook methods; next/exit remain operable during feedback;
summary inputs originate in the saved DB query; browser imports construct no audio;
preference writes follow createSession commit; no dependency/schema/resource/native
changes. `git diff --check` exit 0, no output, checked again after this evidence.


## Task 6 review repairs — strict preferences, operation owners, update prompt

Repair base: `94fbd223b5b43a2ee7966856bcc95b6b796a4981`; original task base `2807a6a`.
Scope remains Task 6 Web/PWA, preserving the Task 5 hook and untracked resource/.

Each Important was tested before implementation:

- Preferences RED: `npm test -- src/storage/preferences.test.ts`, exit 1,
  1 failed / 8 passed (9). hintKind ["tonic"] was returned as valid after String
  coercion; object case is an already-passing malformed-data control. Require a
  primitive string before enum membership. GREEN: 1 file / 9 tests, exit 0.
- Operation ownership RED: `npm test -- src/ui/TrainingScreen.test.tsx`, exit 1,
  4 failed / 11 passed (15). Deferred feedback finally enabled buttons while
  deferred final Next/Exit was pending; late rejected feedback rendered errors
  after completion. Unique owner tokens now gate catch/finally; feedback is
  retired on completion/phase/question changes/unmount. GREEN: 1 / 15, exit 0.
- PWA RED: `npm test -- src/app/App.test.tsx`, exit 1, 5 failed / 6 passed (11),
  absent registration callback/update button. The narrow adapter test failed on
  its missing module before implementation. GREEN:
  `npm test -- src/app/App.test.tsx src/app/pwa-updates.test.ts`, 2 / 12, exit 0.
- Self-review regression RED: training screen command, exit 1,
  1 failed / 15 passed (16): nonfinal Next playback must still permit Exit.
  Advance is now a separate owner from final completion, keeping both playback
  cancellation and finalization locking. GREEN: 1 / 16, exit 0.

The typed, injectable registerPwaUpdates boundary calls the existing
virtual:pwa-register registerSW API and returns its updater unchanged. App registers
explicitly; injectRegister=false prevents a second injected registration script.
registerType stays prompt and manifest/assets/fallback are unchanged. Pending
updates display only without an active session. Real hook/DB integration tests
hold fixed-final and unlimited-exit finishSession promises and verify the update
stays hidden/uninvoked until completion. The refresh button calls updateSW(true),
then keeps new training blocked through the plugin's asynchronous reload flow;
a failed request reports an alert and supports direct retry.

Final focused command, exit 0, 20:07:40:

```text
npm test -- src/ui src/storage/preferences.test.ts src/test/generated-icons.test.ts src/app/App.test.tsx src/app/pwa-updates.test.ts
Test Files  9 passed (9)
     Tests  47 passed (47)
```

Final `npm run check`, exit 0, 20:07:43:

```text
> eslint .
Test Files  21 passed (21)
     Tests  207 passed (207)
> tsc -b && vite build
✓ 40 modules transformed.
dist/manifest.webmanifest                          0.34 kB
dist/index.html                                    0.58 kB │ gzip:  0.36 kB
dist/assets/index-DQN4oEq0.css                     4.02 kB │ gzip:  1.51 kB
dist/assets/workbox-window.prod.es5-Bd17z0YL.js    5.65 kB │ gzip:  2.20 kB
dist/assets/index-NplpFw0b.js                    267.12 kB │ gzip: 83.60 kB
✓ built in 94ms
PWA v2.0.0
mode      generateSW
precache  14 entries (270.88 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

All 194 previous tests preserved; 13 added. UI 24, preferences 9, icons 2, App 11,
adapter 1. Artifact assertions pass for manifest/colors/icons, exact PNG sizes,
14 precache entries, seven existing WAVs, navigation fallback, absence of duplicate
injected registration, and bundled plugin skipWaiting/reload flow. Icons regenerated
with byte-identical checksums (cmp exit 0), unchanged from original Task 6 hashes.
`git diff --check` exit 0 after evidence. Self-review confirms token ownership,
nonfinal cancellation, saved-only data, no hook/schema/dependency/resource/native
changes, and no blocker. Detailed actual RED/GREEN outputs and final commit/status
proof are appended to ignored .superpowers/sdd/task-6-report.md.

## Task 7 — browser sample-path evidence and approved WebKit offline transfer

Base: `d8de4c316a6d0c78fa3ae4a37ee723ee73e346be`. Scope is Task 7 only:
Playwright browser evidence against production `npm run build` +
`vite preview --host 127.0.0.1 --port 4173 --strictPort`, with no app runtime,
PWA source, dependency, schema, or `resource/` changes.

### Task 7 RED — real browser setup and WebKit protocol mismatch

Initial Playwright RED was missing browser binaries:

```text
npx playwright test e2e/gate-1.spec.ts --project=chromium --grep 'production piano demo sample requests'
browserType.launch: Executable doesn't exist ...
Please run: npx playwright install
```

After installing Chromium/WebKit, bare WebKit page creation still failed before
any app code ran:

```text
browserContext.newPage: Protocol error (Page.overrideSetting): Unknown setting: PushAPIEnabled
```

This is not a GoldEar failure. The same error reproduces on a bare
`webkit.launch() -> newContext() -> newPage()` path and comes from Playwright
1.64.1 sending a `PushAPIEnabled` override that the official macOS 14 WebKit 2251
protocol does not support.

Task 7 keeps one approved compat layer only for this page-creation mismatch:

- [`playwright.config.ts`](/Users/simon/playground/GoldEar/playwright.config.ts)
- [`scripts/playwright-webkit-compat.mjs`](/Users/simon/playground/GoldEar/scripts/playwright-webkit-compat.mjs)
- [`scripts/playwright-webkit-preload.mjs`](/Users/simon/playground/GoldEar/scripts/playwright-webkit-preload.mjs)
- [`scripts/run-playwright.mjs`](/Users/simon/playground/GoldEar/scripts/run-playwright.mjs)
- [`src/test/playwright-webkit-compat.test.ts`](/Users/simon/playground/GoldEar/src/test/playwright-webkit-compat.test.ts)

The preload is memory-only, gated to `darwin` + `os.release().startsWith("23.")`
+ `playwright-core === 1.64.1`, strips exactly one in-memory
`PushAPIEnabled` override statement, and fails closed if the unique match is not
present. It does not modify disk dependencies, app logic, SW logic, or network
behavior.

Focused compat GREEN:

```text
npm test -- src/test/playwright-webkit-compat.test.ts
Test Files  1 passed (1)
     Tests  6 passed (6)
```

Bare WebKit page-creation GREEN through the wrapper:

```text
node scripts/run-playwright.mjs bare-webkit-check
Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15
```

### Offline investigation facts

The first offline attempt went offline too early. Before the timing fix, the
page had a ready registration but no controller:

```text
{"ready":"http://127.0.0.1:4173/sw.js","controller":null}
```

After correcting the test to require `navigator.serviceWorker.ready` and a
non-null `navigator.serviceWorker.controller`, WebKit offline `page.reload()`
still failed with:

```text
page.reload: WebKit encountered an internal error
```

Controller isolation then reproduced the same offline reload error on a static
page with **no** service worker at all, showing that this is a Playwright 1.64.1
+ macOS 14 WebKit offline navigation runtime defect rather than a GoldEar or SW
cache failure. A separate reopen experiment (`page.close() -> context.newPage()`)
also failed under this runtime. Per explicit user approval, Task 7 does not add
further WebKit offline workarounds.

### Task 7 GREEN — final approved browser evidence

Final browser suite:

```text
npm run e2e
Running 4 tests using 2 workers
✓ [chromium] starts training with production piano demo sample requests
✓ [webkit] starts training with production piano demo sample requests
✓ [chromium] restarts training offline after an online warm reload
- [webkit] restarts training offline after an online warm reload

1 skipped
3 passed
```

The WebKit offline skip is explicit and approval-backed:

```text
Playwright 1.64.1 + macOS 14 WebKit offline navigation runtime failure; real Safari/iPhone acceptance moved to Task 8 by user approval
```

Therefore Task 7 proves:

- Chromium uses real production requests from the exact committed 7-WAV subset:
  `tone-28`, `tone-34`, `tone-40`, `tone-46`, `tone-52`, `tone-58`, `tone-64`.
- Chromium, after online SW warm and controlled-page precondition, reloads
  offline, and the offline reloaded page remains SW-controlled before UI
  interaction resumes.
- Chromium then starts training again through real UI and the offline request
  still belongs to that same exact committed 7-WAV subset.
- WebKit, through the approved page-creation compat preload, uses real
  production requests from the same exact committed 7-WAV subset during
  training.

Task 7 does **not** prove WebKit offline restart. That acceptance is explicitly
deferred to Task 8 real-device Safari / installed-PWA validation.

Fresh final verification:

```text
npm run check
> eslint .
> vitest run
Test Files  22 passed (22)
     Tests  213 passed (213)
> tsc -b && vite build
✓ 40 modules transformed.
PWA v2.0.0
mode      generateSW
precache  14 entries (270.88 KiB)
```

`git diff --check` exit 0, no output.

Build artifact inspection confirms:

- generated SW still precaches 14 entries
- the seven tracked WAVs remain in precache:
  `tone-28`, `tone-34`, `tone-40`, `tone-46`, `tone-52`, `tone-58`, `tone-64`
- navigation fallback remains `/index.html`
- no `clientsClaim()` was introduced

Task 8 handoff requirement: `docs/verification/gate-1-device-matrix.md` must
explicitly carry Safari + installed PWA offline restart and cached sample checks
on real iPhone hardware. Do not treat Task 7 as WebKit offline acceptance.

## Task 8 — automated browser slice and Human Gate 1 preparation

Base: `7dbb6eac30f8e078cbec02a112069984da8b06f9`. Scope is Task 8 only:
deterministic browser evidence for one major scale-degree attempt, one
browser-level `saveAttempt` failure/retry path, local preview workflow, and
Human Gate 1 device-matrix preparation. No production dependency, schema,
music-rule, sample-asset, or service-worker source changes were made.

Gate 1 is **not passed** by this task. Real iOS 17 and latest generally
available iOS validation in both Safari and installed PWA remains pending in
`docs/verification/gate-1-device-matrix.md`.

### Task 8 RED — deterministic browser hooks missing

Initial sandboxed `npm run e2e` failed before app code because the local
sandbox could not keep Playwright browser processes alive (`SIGABRT` /
`kill EPERM`). The same command was rerun outside the sandbox for useful
browser evidence.

Real Task 8 RED:

```text
npm run e2e
Running 8 tests using 2 workers
✓ [webkit] starts training with production piano demo sample requests
✓ [chromium] starts training with production piano demo sample requests
✘ [webkit] saves one scale-degree attempt and reloads exact-fingerprint stats
✘ [chromium] saves one scale-degree attempt and reloads exact-fingerprint stats
✘ [webkit] blocks progression on one failed save and retries without double counting
- [webkit] restarts training offline after an online warm reload
✘ [chromium] blocks progression on one failed save and retries without double counting
✓ [chromium] restarts training offline after an online warm reload
```

The new Task 8 failures timed out waiting for
`window.__goldenEarE2E.audio.completeNext`, proving the production app had no
deterministic browser bridge for controlled audio completion yet. The existing
Task 7 production sample-path and Chromium offline tests still passed in the
same RED run.

### Task 8 GREEN — deterministic vertical slice

Implemented the narrow browser-only dependency bridge:

- `src/main.tsx` reads optional pre-navigation `window.__goldenEarE2E`.
- `src/app/e2e-bridge.ts` converts that bridge into `App` dependencies.
- `src/app/App.tsx` now accepts injected `random`, `now`, and `randomUUID`
  alongside existing `createAudio` and `openDb` props.
- The bridge can expose controlled audio completion and a one-shot
  `saveAttempt` failure at the existing app/session DB boundary.
- When the bridge is absent, production defaults remain `createBrowserAudio`,
  `openGoldenEarDb`, `Math.random`, `Date.now`, and `crypto.randomUUID`.

Focused GREEN:

```text
npm run e2e -- --grep "saves one scale-degree|blocks progression"
Running 4 tests using 2 workers
✓ [webkit] saves one scale-degree attempt and reloads exact-fingerprint stats
✓ [chromium] saves one scale-degree attempt and reloads exact-fingerprint stats
✓ [webkit] blocks progression on one failed save and retries without double counting
✓ [chromium] blocks progression on one failed save and retries without double counting

4 passed
```

Final browser suite:

```text
npm run e2e
Running 8 tests using 2 workers
✓ [webkit] starts training with production piano demo sample requests
✓ [chromium] starts training with production piano demo sample requests
✓ [webkit] saves one scale-degree attempt and reloads exact-fingerprint stats
✓ [chromium] saves one scale-degree attempt and reloads exact-fingerprint stats
✓ [webkit] blocks progression on one failed save and retries without double counting
- [webkit] restarts training offline after an online warm reload
✓ [chromium] blocks progression on one failed save and retries without double counting
✓ [chromium] restarts training offline after an online warm reload

1 skipped
7 passed
```

The single skip remains the approved WebKit offline transfer:

```text
Playwright 1.64.1 + macOS 14 WebKit offline navigation runtime failure; real Safari/iPhone acceptance moved to Task 8 by user approval
```

### Full Task 8 verification

Fresh command results:

```text
npm run lint
exit 0

npm test
Test Files  22 passed (22)
Tests       213 passed (213)

npm run test:coverage
Test Files  22 passed (22)
Tests       213 passed (213)
Statements 92.32%, Branches 88.79%, Functions 92.57%, Lines 95.72%

npm run build
✓ 41 modules transformed.
PWA v2.0.0
mode      generateSW
precache  14 entries (271.68 KiB)

npm run e2e
1 skipped
7 passed

git diff --check
exit 0, no output
```

Build artifact inspection confirms:

- generated SW still precaches 14 entries;
- the exact seven WAVs remain in precache:
  `tone-28`, `tone-34`, `tone-40`, `tone-46`, `tone-52`, `tone-58`, `tone-64`;
- navigation fallback remains present;
- no `clientsClaim()` was introduced.

### Human Gate 1 preparation

Created `docs/verification/gate-1-device-matrix.md` with pending rows for:

- iOS 17 Safari;
- iOS 17 installed PWA;
- latest generally available iOS Safari;
- latest generally available iOS installed PWA.

The matrix lists all 9 Task 8 acceptance items and explicitly carries the
WebKit offline transfer item: after online warm, Safari and home-screen PWA must
offline restart and train from cached exact piano-demo sample-backed audio.

Added `npm run preview` as the deterministic local preview command:

```text
npm run preview
vite preview --host 127.0.0.1 --port 4173 --strictPort
```

The matrix records that real iPhone Safari/PWA validation requires an HTTPS
origin reachable by the device; desktop `127.0.0.1` preview alone does not pass
the real-device rows.

### Task 8 reviewer Important fix — e2e fake audio cancellation parity

Reviewer issue: `src/app/e2e-bridge.ts` fake audio cleared
`controls.completeNext` on `cancel()` but did not settle the active `play()`
promise as `"cancelled"`. Real `AudioEngine.cancel()` resolves the active
playback as `"cancelled"`, and real `play()` cancels prior playback before
starting the next one.

Focused RED:

```text
npm test -- src/app/e2e-bridge.test.ts
Test Files  1 failed (1)
Tests       2 failed (2)

expected undefined to be 'cancelled'
```

The RED covered:

- `play(plan)` followed by `cancel()` must settle the original promise as
  `"cancelled"` and clear `completeNext`;
- second `play(plan2)` must settle the first promise as `"cancelled"`, keep the
  second pending until the current `completeNext`, and prevent the stale resolver
  from completing the new playback.

Fix: `createControlledAudio` now owns one active resolver. Both explicit
`cancel()` and replacement `play()` call the same cancel path, which clears
active ownership and `controls.completeNext` exactly once before resolving
`"cancelled"`. The installed completion closure checks ownership before
resolving `"completed"`, so stale closures cannot affect later playback.

Focused GREEN:

```text
npm test -- src/app/e2e-bridge.test.ts
Test Files  1 passed (1)
Tests       2 passed (2)

npm run e2e -- --grep "saves one scale-degree|blocks progression"
4 passed
```

Final reviewer-fix verification:

```text
npm run check
Test Files  23 passed (23)
Tests       215 passed (215)
PWA v2.0.0
precache  14 entries (271.78 KiB)

npm run e2e
1 skipped
7 passed

git diff --check
exit 0, no output
```

Self-review: this fix changes only the optional e2e bridge fake-audio behavior.
The production default path still uses `createBrowserAudio` and real
`AudioEngine`. The reviewer Minor about retry-after-reload stats remains a final
review input and was intentionally not implemented in this focused fix.

## Final whole-branch Important fix — exit before session creation

Base: `9034f169f667e375d9ede9d55d80a17dd75ae921`. This wave fixes the
single Important from final review: unlimited exit attempted `finishSession`
when session creation had failed or had not committed, leaving the hook in
preparing and App navigation locked by active training.

Persistence success now records `created.current` independently of whether the
UI continuation is current. Exit synchronously reserves completion, retires the
old playback/lifecycle and cancels audio, then reconciles the captured exact
creation promise. Successful unlimited creation is finished once; failed or
absent creation completes local EXIT without finish. The start caller still
receives the original creation failure. Fixed early exit retains unfinished
created records, and failed finish remains retryable without duplicate creation.

Regression-first RED, before hook changes:

```text
npm test -- src/session/use-training-session.test.tsx -t 'locally exits unlimited preparation|reconciles exact in-flight|before creation without'
8 failed
create transaction abort / pre-create exit: SessionNotFoundError instead of local completion
in-flight success/failure: finish called before creation settled
fixed in-flight: exit completed before creation reconciliation

npm test -- src/app/App.test.tsx -t 'unlocks App navigation'
1 failed: training-end heading absent; preparing and disabled navigation remain

npm test -- src/app/e2e-bridge.test.ts
1 failed / 2 passed: one-shot creation failure wrapper missing

npm run e2e -- --grep 'unlocks navigation' --project chromium
1 failed: after creation failure and exit, training-end heading remains absent
```

The browser RED required execution outside the filesystem sandbox because the
sandbox browser launch failed with SIGABRT / kill EPERM before reaching app
code. Final hook tests use unique `openGoldenEarDb` databases with fake-indexeddb,
including a real add-success-then-abort creation transaction. Deferred success
commits a real session and asserts endedAt; deferred failure preserves the start
error and leaves no record. Preparing, audio-blocked, deferred resume, fixed
early exit, finish retry, fresh start after create failure, and unmount are
covered. App integration uses real finish semantics; the browser bridge only
injects one create failure and leaves actual finishSession unchanged.

Final focused GREEN:

```text
npm test -- src/session/use-training-session.test.tsx src/app/App.test.tsx src/app/e2e-bridge.test.ts
3 files / 109 tests passed; no React act warnings

npm run check
23 files / 227 tests passed
lint and TypeScript/build exit 0
PWA precache 14 entries (272.08 KiB)
```

Final full browser command was run and **did not pass**:

```text
npm run e2e
6 passed / 3 failed / 1 approved WebKit offline skip (38.3s)
```

Both Chromium and WebKit passed the new failed-unlimited-create/local-exit
scenario, including completed heading, all three bottom-navigation buttons
available, opening stats, and returning home. Both deterministic saved-attempt
and failed-save/retry scenarios also passed. Existing real-audio scenarios
failed waiting for the answer button while status stayed playing: production
sample requests in Chromium and WebKit, plus Chromium offline scenario during
its online warm phase. An isolated unchanged export of baseline `9034f16` in
`/private/tmp/golden-ear-gate1-baseline-9034f16` reproduced the same Chromium
production sample failure (15.7s). This is an existing verification concern;
the precise current runtime/audio cause is unconfirmed, and this wave makes no
claim of 9 browser passes or offline acceptance.

The first full verification accidentally overlapped check/build and the e2e
webServer build, producing a temporary 10-entry/0-KiB SW glob warning. It was
superseded by sequential check and e2e runs; the sequential build had 14 entries
and no SW glob warning. Browser runs retain the existing NO_COLOR/FORCE_COLOR
warning. Generated SW inspection confirms the same exact seven WAVs
(tone-28/34/40/46/52/58/64), `/index.html` fallback, and no clientsClaim.

`git diff --check` for this fix is clean. The separately executed
`git diff --check 772d962..HEAD` exits 2 with 19 pre-existing EOF blank-line
warnings; a clean working diff is not whole-Gate whitespace acceptance.

Carried final-review Minors, intentionally unmodified in this wave:

- replayPrompt retains original plan startMs and 1.2/4.85/2.8s leading silence;
- persistence retry e2e does not reload and verify stats;
- run-playwright wrapper does not forward parent signals;
- hook metadata casts and dense long JSX;
- the 19 EOF blank-line warnings across the full Gate diff.

Human Gate 1 remains pending the real iPhone Safari/installed-PWA matrix.

## Final runner fix — restore Chromium native audio render-clock progress

Base: `9761bd0210df66de323bd12f837f1390ae14921c`. The prior three real-audio
browser failures were investigated before changing configuration. This follow-up
changes only Chromium's project-level `launchOptions.args` in
`playwright.config.ts` to add `--disable-audio-output`; existing device/channel,
production AudioEngine, samples, tests and skips remain intact. WebKit does not
inherit this Chromium argument.

### Root-cause evidence, systematic-debugging Phase 1–3

Observational probes ran in an isolated export of the base commit, with
Playwright `addInitScript` native method wrappers and temporary logging at
provider/cache, engine settlement and hook transitions. Native methods retained
original return values/errors. No diagnostic code is part of this commit.

A single Chromium/headless production sample scenario reproduced the failure:

- provider loads reached the loader (two cache misses);
- fetch body completed for both actual WAVs: 1,587,644 bytes, RIFF/WAVE headers;
- native decode resolved in roughly 12ms: stereo, 432,000 frames, 9s, 48kHz;
- BufferSource and Gain creation, source→gain→destination connection, start at
  0/1.2s and stop at 0.84/2.14s all returned without exceptions;
- the context reported running, but currentTime froze at 0.005333333s across
  30 timer samples over 15s; document remained visible/focused;
- no native ended, engine onended/finish/promise settlement or hook
  PLAYBACK_COMPLETED occurred. QUESTION_READY reached playing normally.

A bare ordinary page, direct user click, new native AudioContext/resume, same
committed tone-40 WAV/decode, BufferSource connected to destination and
start/stop at +0.2s reproduced the frozen clock and no ended for 8s. A headed
Chromium control reproduced both app and bare failures. The bare context blocked
service workers, ruling out SW/cache and tab visibility as explanations.
External host inventory confirmed default speakers/microphone at 48kHz; browser
verbose logs did not identify a precise underlying CoreAudio error.

The single hypothesis is a failure in this host's native hardware-output render
clock, rather than fetch/decode/scheduling/hook logic. With only
`--disable-audio-output` changed, the bare native source ended at currentTime
0.224s (repeat 0.234667s). The full app produced real native ended at 0.88s and
2.181333s, engine completed once, play promise resolved completed, and hook
PLAYBACK_COMPLETED at about 2.525s made the actual answer button visible.
Chromium null output removes the hardware-output dependency while retaining the
real AudioContext, decoded PCM, native scheduling and onended test boundary.

### WebKit comparison and bounded unsuccessful backend probes

Locked WebKit2251 with the existing macOS compat preload also completed bodies,
decode and native source scheduling successfully. Its app clock stayed exactly
0 while running for 15s; bare direct-click/native decode/destination/start/stop
stayed at 0 with no ended for 8s. Two independent backend probes failed:

1. `--disable-audio-output` appeared in WebKit launch argv, but clock/onended
   behavior did not change. The argument was removed.
2. `AudioContext({sinkId:{type:"none"}})` silently ignored the unsupported
   dictionary member. The instance had no sinkId property and setSinkId was
   undefined; bare clock remained 0 with no ended. No constructor wrapper was
   added to the suite or product.

Installed protocol, Playwright WebKit launch/environment code and mac app
switches exposed no verified output/null-sink setting. WebCore contains a
MockAudioDestinationCocoa implementation, but upstream source routes it through
a testing-only Internals hook, not an exposed installed Playwright API. No third
unsupported flag was guessed. WebKit's online real-audio blocker therefore
requires a compatible external host or an explicit human-gate scope decision.
The approved offline-only WebKit skip has not been expanded.

### RED → GREEN and final verification

Existing Chromium real sample and offline scenarios failed before the runner
change, with the actual answer-button assertion and offline warm path retained.
After the single verified configuration change:

```text
npm run e2e -- --project chromium --grep 'production piano demo|restarts training offline'
2 passed (13.0s)
```

This includes online native sample-backed playback, SW-controlled offline
reload, and starting sample-backed training after that reload. Full browser
verification reports the remaining blocker without weakening acceptance:

```text
npm run e2e
8 passed / 1 failed / 1 approved WebKit offline skip (21.0s)
```

All five Chromium scenarios pass, including native online/offline paths. The
three WebKit deterministic persistence/new local-exit scenarios pass. WebKit
online production sample playback still fails waiting for the actual 1级 button
while status remains playing; Human Gate 1 is not passed.

Final `npm run check`: lint, 23 files / 227 tests and TypeScript/build pass;
PWA precache remains 14 entries (272.08 KiB). The exact seven tone-28/34/40/46/
52/58/64 WAVs, `/index.html` fallback and absence of clientsClaim are unchanged.
`git diff --check` for this wave is clean; `git diff --check 772d962..HEAD` still
exits 2 with the same 19 pre-existing EOF blank-line warnings. All previously
carried Minors remain unmodified.

The isolated probe exports, temporary source wrappers/scripts/logs and browser
traces were summarized in the ignored final-fix report and removed. Probe preview
server was stopped; generated test-results are excluded and cleaned. Only runner
configuration and this tracked evidence are committed in this follow-up.

## Task 1 — Scale-degree reference feedback direction fix

### RED

Command:

```text
npm test -- src/features/scale-degree/feedback.test.ts
```

Result: FAIL (`5 failed | 3 passed`). The new regression cases proved the
current implementation inverted the tonic/correct direction by selecting each
pitch independently near upper degrees and the low boundary:

```text
FAIL  src/features/scale-degree/feedback.test.ts > scale-degree feedback > keeps C-major degree 5 ascending from tonic
AssertionError: expected [ 72, 67 ] to deeply equal [ 60, 67 ]

FAIL  src/features/scale-degree/feedback.test.ts > scale-degree feedback > keeps C-major degree 6 ascending from tonic
AssertionError: expected [ 72, 69 ] to deeply equal [ 60, 69 ]

FAIL  src/features/scale-degree/feedback.test.ts > scale-degree feedback > keeps C-major degree 7 ascending from tonic
AssertionError: expected [ 72, 71 ] to deeply equal [ 60, 71 ]

FAIL  src/features/scale-degree/feedback.test.ts > scale-degree feedback > covers all tonic pitch classes and scale degrees with an in-range ascending interval closest to target
AssertionError: expected -5 to be 7

FAIL  src/features/scale-degree/feedback.test.ts > scale-degree feedback > moves the whole pair up an octave at the low boundary instead of inverting the interval
AssertionError: expected [ 59, 49 ] to deeply equal [ 59, 61 ]
```

Reason: `reference-and-correct` chose `tonicMidi` and `correctMidi`
independently, so degrees 5-7 could flip into descending intervals and the
boundary case could keep the correct note while moving only the tonic.

### GREEN

Focused verification:

```text
npm test -- src/features/scale-degree/feedback.test.ts src/features/scale-degree/model.test.ts src/domain/music.test.ts src/audio/sample-loader.test.ts src/audio/audio-engine.test.ts
Test Files  5 passed (5)
Tests  47 passed (47)
```

Repository verification:

```text
npm run check
lint: passed
vitest: Test Files  23 passed (23)
vitest: Tests  232 passed (232)
build: tsc -b && vite build passed
PWA precache: 14 entries
```

Chromium e2e:

```text
npm run e2e -- --project=chromium
Error: http://127.0.0.1:4173 is already used
```

The repo already had another local preview on `127.0.0.1:4173`, so the task
was rerun on an alternate preview port with a repo-local throwaway Playwright
config. Sandbox Chromium launch then failed at the harness level with
`browserType.launch ... kill EPERM`, so the Chromium suite was rerun
unsandboxed as approved:

```text
node scripts/run-playwright.mjs test --config playwright.chromium-4174.config.ts --project=chromium
5 passed (13.4s)
```

Whitespace check:

```text
git diff --check
clean
```

### Task 1 Fix Review — tests-only hardening

Reviewer findings required two missing proofs in `feedback.test.ts`:

- iterate every playable correct pitch-class target, not just legal pair outputs,
  so low-boundary targets that require an octave-shifted tonic are covered;
- prove the equal-distance selector tie-break picks the lower pair.

Baseline on the correct implementation after adding the new tests:

```text
npm test -- src/features/scale-degree/feedback.test.ts
Test Files  1 passed (1)
Tests  9 passed (9)
```

Mutation proof 1: temporarily restored the old independent-nearest tonic
behavior for `reference-and-correct`, then ran only the affected feedback tests:

```text
npm test -- src/features/scale-degree/feedback.test.ts -t "covers all tonic pitch classes and scale degrees for every playable correct target|moves the whole pair up an octave|keeps C-major degree 5 ascending from tonic"
Test Files  1 failed (1)
Tests  3 failed | 6 skipped (9)

FAIL ... keeps C-major degree 5 ascending from tonic
AssertionError: expected [ 72, 67 ] to deeply equal [ 60, 67 ]

FAIL ... covers all tonic pitch classes and scale degrees for every playable correct target
AssertionError: expected -5 to be 7

FAIL ... moves the whole pair up an octave at the low boundary instead of inverting the interval
AssertionError: expected [ 59, 49 ] to deeply equal [ 59, 61 ]
```

This proves the new all-target coverage reaches the former inversion path and
the low-boundary octave-shift requirement even when the target is only a
playable correct pitch-class MIDI, not an already-legal pair output.

Mutation proof 2: restored the correct interval logic, then temporarily flipped
the tie-break to prefer the higher pair and ran only the synthetic tie case:

```text
npm test -- src/features/scale-degree/feedback.test.ts -t "prefers the lower pair when two legal correct notes are equally close to target"
Test Files  1 failed (1)
Tests  1 failed | 8 skipped (9)

FAIL ... prefers the lower pair when two legal correct notes are equally close to target
AssertionError: expected [ 72, 79 ] to deeply equal [ 60, 67 ]
```

After restoring the correct implementation, the requested verification passed:

```text
npm test -- src/features/scale-degree/feedback.test.ts
Test Files  1 passed (1)
Tests  9 passed (9)

npm test -- src/features/scale-degree/feedback.test.ts src/features/scale-degree/model.test.ts src/domain/music.test.ts src/audio/sample-loader.test.ts src/audio/audio-engine.test.ts
Test Files  5 passed (5)
Tests  48 passed (48)

npm run check
lint: passed
vitest: Test Files  23 passed (23)
vitest: Tests  233 passed (233)
build: tsc -b && vite build passed

git diff --check
clean
```

No production code remained changed after the temporary mutations, so Chromium
was not rerun for this fix-review wave. The previously verified production
behavior and e2e surface are unchanged.

## CloudBase temporary Human Gate deployment

- Candidate commit: `4cde58b307a8e024a7c1df5176877dc4f7dd2ed5`
- Deployment timestamp: `2026-11-11 10:13:47 CST (+08:00)`
- Pinned CloudBase CLI and environment:
  `@cloudbase/cli@3.9.2`, `goldear-training-d8elsk5186b9767`
- Local gate before upload: `npm run check` passed with `23` test files and
  `233` tests passing; fresh `npm run build` passed; the local artifact verifier
  returned `PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs`
- PWA artifact facts: `generateSW`, `14` precache entries (`272.41 KiB`), and
  the exact seven WAVs
  `tone-28.wav`, `tone-34.wav`, `tone-40.wav`, `tone-46.wav`, `tone-52.wav`,
  `tone-58.wav`, and `tone-64.wav`
- Guarded upload summary: deployed only `./dist` with
  `npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html`;
  `--prune` was absent
- Public HTTPS origin:
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Remote verification: all `17` deployed files byte-matched the local
  candidate, and `/` served the exact local `dist/index.html` over HTTPS
- Hosting boundary: default index document `index.html`, observed error
  document `-`, root-only product and PWA navigation on `/`, and history
  sub-route fallback remains deferred until URL routing is introduced and
  CloudBase redirect/error-page support is designed and validated
- Browser verification: the first fresh Chromium navigation hit CloudBase's
  mandatory default-domain `风险提醒` interstitial, so the literal clean-nav smoke
  remains recorded as failed. In the same fresh context, the official one-click
  `确定访问` flow then passed the original app assertions: manifest,
  Service Worker ready/controller after reload, sample-backed playback with the
  exact seven-WAV subset, visible completion and save feedback, no page errors,
  and no app-attributable console errors after separating the interstitial's own
  disclosed `404` noise
- Default-domain boundary: per `https://docs.cloudbase.net/service/alias`, the
  warning page is expected on the temporary default domain, confirmation sets an
  HTTP-only cookie with a dynamic lifetime, and only an ICP-filed custom domain
  removes it
- Remaining Human Gate boundary at that time: complete Simon Air latest-GA
  Safari and installed-PWA evidence was recorded separately for items 1-9, but
  the iOS 17.x rows still remained pending; desktop WebKit evidence remained
  contextual only and was not real-iPhone acceptance

Gate 1: `NOT PASSED`.

## iOS Audio Session playback fix and redeployment

- Simon Air reproduced the original no-sound failure on iOS `26.6.2`, with
  Safari UA-reported `Version/26.6.1`, in both Safari and the installed PWA
  while the device was unmuted and other phone or music audio still worked.
- Safari Web Inspector showed `navigator.audioSession.type === "auto"` during
  the failing state.
- The post-context category-change experiment is excluded from the
  implementation because changing the session type after an `AudioContext`
  already existed left the diagnostic playback pending rather than audibly
  resolving the issue.
- After reload, the successful diagnostic experiment set
  `navigator.audioSession.type = "playback"` before the first `AudioContext`
  construction, and the existing GoldEar diagnostic tone became audible. The
  approved implementation therefore limits the production change to that
  best-effort pre-context assignment boundary.
- Focused RED command:
  `npm test -- src/app/browser-runtime.test.ts`
  Result: exit `1`; `Test Files  1 failed (1)`; `Tests  2 failed | 1 passed (3)`.
  The failing assertions proved the old implementation only recorded
  `["context"]` instead of the required `["session:playback", "context"]`.
- Focused GREEN command:
  `npm test -- src/app/browser-runtime.test.ts`
  Result: exit `0`; `Test Files  1 passed (1)`; `Tests  3 passed (3)`.
- Integration command:
  `npm test -- src/app/browser-runtime.test.ts src/app/App.test.tsx src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts`
  Result: exit `0`; `Test Files  4 passed (4)`; `Tests  34 passed (34)`.
- Full gate command: `npm run check`
  Result: exit `0`; ESLint passed; Vitest reported `Test Files  24 passed (24)`
  and `Tests  236 passed (236)`; build reported `generateSW` with `14`
  precache entries (`272.49 KiB`).
- Final build command: `npm run build`
  Result: exit `0`; `dist/manifest.webmanifest` `0.34 kB`,
  `dist/index.html` `0.58 kB` (`gzip: 0.36 kB`),
  `dist/assets/index-DQN4oEq0.css` `4.02 kB` (`gzip: 1.51 kB`),
  `dist/assets/workbox-window.prod.es5-Bd17z0YL.js` `5.65 kB` (`gzip: 2.20 kB`),
  `dist/assets/index-DyJv-ysh.js` `268.77 kB` (`gzip: 84.17 kB`), and PWA
  `generateSW` with `14` precache entries.
- Local artifact verifier result:
  `PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs`
- Guarded upload command:
  `npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html`
  Result: exit `0`; `✔ File upload completed`; `✔ Deployment completed https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com/`; `✔ Post-publish consistency verification completed`; `✔ Total files: 17`; `✔ Successfully uploaded 17 file(s)`.
- Remote-byte command:
  `GOLDEAR_ORIGIN='https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com' node --input-type=module <<'NODE' ... NODE`
  Result:
  `PASS: 17 deployed files byte-match https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com; / serves the exact local index.html over HTTPS`
- Chromium smoke result: platform-aware PASS. The first fresh Chromium
  navigation hit the mandatory CloudBase `风险提醒` interstitial, so the literal
  clean-navigation smoke remains recorded as failed. In the same fresh context,
  the official one-click `确定访问` flow then passed the original app assertions:
  manifest, Service Worker ready and controller after reload, exact seven-WAV
  subset enforcement, real playback completion to a visible answer button, and
  answer-save feedback without app-attributable console errors after separating
  the interstitial's own disclosed `404` noise.
- Candidate commit:
  `f7236617ee5881f040c165e8df07a88e37524d9f`
- Deployment timestamp:
  `2026-11-12 10:07:58 CST (+0800)` from the Task 2 deploy-emitted backup path
  `.cloudbase-backup/1794449278288/`
- Exact origin:
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Simon Air targeted real-device acceptance on `2026-11-13` by tester `Simon`
  on device `Simon Air` / iOS `26.6.2`, at exact origin
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`, for
  deployed candidate `f7236617ee5881f040c165e8df07a88e37524d9f`:
  Safari PASS for both targeted checks, with `播放诊断音` audible and the button
  returning from disabled after genuine completion, plus one complete audible
  scale-degree question that revealed the answer button after playback,
  accepted an answer, and showed `答案已保存`.
- Installed PWA PASS for the same two targeted checks on the same date, tester,
  device, origin, and candidate, with audible `播放诊断音` genuine completion and
  the same complete audible saved-question flow through `答案已保存`.
- The user then literally confirmed on the same date, device, origin, and
  candidate that both Safari and installed PWA also executed and passed the
  remaining five scenario groups: interruption and exclusion, explicit resume,
  restart persistence, offline restart with cached sample-backed audio plus save
  and stats reopen, rapid replay without overlap or queue, and feedback audio
  stopping on the next question.
- Matrix effect: latest-GA Safari and installed-PWA acceptance items 1-9 are
  now PASS; only the two iOS 17.x rows remain PENDING; overall Gate 1 stays
  `NOT PASSED`.
- Playback watchdogs, second playback backends, exercise or state changes,
  sample changes, native packaging, and broader MVP changes were not
  introduced.

Gate 1: `NOT PASSED`.

## Gate 1 scope decision and pass

On `2026-11-13`, the user explicitly revised current MVP Gate 1 scope to
require only the latest-GA Simon Air / iOS `26.6.2` Safari and installed-PWA
rows at exact origin
`https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com` for
deployed candidate `f7236617ee5881f040c165e8df07a88e37524d9f`.

Basis for current Gate 1 pass:

- Latest-GA Safari acceptance items 1-9: `9/9 PASS`
- Latest-GA installed-PWA acceptance items 1-9: `9/9 PASS`
- Combined current scoped basis: `18/18 PASS`

The former iOS 17.x rows are now excluded from current MVP Gate 1 scope. They
were not tested, are recorded in the matrix as `N/A`, and are not PASS
evidence. Earlier `Gate 1: NOT PASSED` statements above are preserved as
historical chronology that predates this explicit scope amendment.

Gate 1: `PASSED`.
