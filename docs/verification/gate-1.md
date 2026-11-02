# Gate 1 — Task 1 Verification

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

