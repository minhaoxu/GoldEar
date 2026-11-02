# Golden Ear Gate 1 Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver one installable, offline-capable major scale-degree training slice on iPhone, including real audio lifecycle handling, one persisted attempt, minimum statistics, and one decoded sample smoke path.

**Architecture:** Build a React PWA around pure music-domain and exercise-generator functions. A single reducer coordinates a native Web Audio engine and an IndexedDB store; UI code consumes those interfaces without duplicating music, timing, or persistence rules. This plan stops at Human Gate 1 before interval training or any public/production distribution.

**Instrument scope (current):** MVP first release is **piano-only**. Bass and synth are deferred.

**Tech Stack:** Node 22.23.1, npm 10.9.8, React 19.3.1, TypeScript 6.0.3, Vite 8.3.5, idb 8.0.4, vite-plugin-pwa 2.0.0, Vitest 5.0.5, Testing Library, Playwright 1.64.1, native Web Audio API.

## Global Constraints

- Normative spec: `docs/superpowers/specs/2026-11-02-golden-ear-mvp-design.md`.
- Minimum supported platform is iOS 17; Gate 1 also runs on the latest generally available iOS.
- Gate 1 exposes major scale-degree training only; interval training remains visibly unavailable.
- Internal pitch is MIDI integer, A4 is MIDI 69 at 440 Hz, and tuning is twelve-tone equal temperament.
- Production audio code uses the native Web Audio API; do not add an audio framework.
- Every production behavior starts with a test that is run and observed failing for the expected reason.
- New production dependencies, schema changes, training-semantics changes, or unapproved assets are hard STOP conditions.
- No CloudBase production deployment occurs in this plan.
- Use the task-specific npm cache `npm_config_cache=/private/tmp/goldear-npm-cache` for install commands; do not change `~/.npm` ownership.
- Record RED and GREEN command output for each task in `docs/verification/gate-1.md`.

---

## Locked Dependency Set

Install only these packages in Gate 1:

```text
dependencies
  react@19.3.1
  react-dom@19.3.1
  idb@8.0.4

devDependencies
  @eslint/js@10.0.1
  @playwright/test@1.64.1
  @testing-library/jest-dom@7.0.1
  @testing-library/react@16.3.3
  @testing-library/user-event@14.6.8
  @types/react@19.3.0
  @types/react-dom@19.3.0
  @vitejs/plugin-react@6.1.2
  @vitest/coverage-v8@5.0.5
  eslint@10.14.0
  fake-indexeddb@6.2.7
  globals@17.14.0
  jsdom@30.1.3
  typescript@6.0.3
  typescript-eslint@8.72.1
  vite@8.3.5
  vite-plugin-pwa@2.0.0
  vitest@5.0.5
```

## Planned File Structure

```text
index.html                         Vite entry document
package.json                       locked scripts and dependencies
eslint.config.js                   flat ESLint configuration
tsconfig.json                      TypeScript project references
tsconfig.app.json                  browser compiler options
tsconfig.node.json                 Vite/config compiler options
vite.config.ts                     React, Vitest, and PWA configuration
playwright.config.ts               preview-server browser tests
src/main.tsx                       React bootstrap
src/app/App.tsx                    view-level navigation
src/app/app.css                    responsive visual system
src/domain/music.ts                MIDI, pitch class, major-degree rules
src/domain/shuffle-bag.ts          deterministic candidate distribution
src/audio/types.ts                 AudioPlan contracts
src/audio/audio-engine.ts          Web Audio scheduling and cancellation
src/audio/sample-loader.ts         sample fetch/decode/cache smoke path
src/features/scale-degree/model.ts configuration, validation, question creation
src/features/scale-degree/hints.ts deterministic cue and prompt AudioPlans
src/features/scale-degree/feedback.ts deterministic selected/correct comparison plans
src/session/types.ts               Session, Question, Attempt contracts
src/session/reducer.ts             pure training state transitions
src/session/use-training-session.ts effects around reducer/audio/storage
src/storage/db.ts                  IndexedDB schema and transactions
src/storage/preferences.ts         last valid module configuration
src/statistics/fingerprint.ts      normalized V1 config and SHA-256
src/statistics/minimum-summary.ts  Gate 1 included-attempt summary
src/ui/HomeScreen.tsx              module entry cards
src/ui/ScaleDegreeConfig.tsx       complete Gate 1 configuration
src/ui/TrainingScreen.tsx          listen, answer, persist, feedback flow
src/ui/MinimumStats.tsx            saved count and exact-fingerprint result
src/ui/SettingsScreen.tsx          storage and audio diagnostics
src/test/setup.ts                  DOM and fake IndexedDB setup
scripts/generate-demo-piano-subset.mjs  demo subset materialization script
scripts/generate-icons.mjs         deterministic local PNG icon generator
public/audio/piano-demo/           generated decode/cache demo piano subset
e2e/gate-1.spec.ts                 browser vertical-slice checks
docs/verification/gate-1.md        RED/GREEN evidence and human checklist
```

### Task 1: Lock the Toolchain and Implement Pitch Primitives

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.app.json`
- Create: `tsconfig.node.json`
- Create: `eslint.config.js`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/app/App.tsx`
- Create: `src/test/setup.ts`
- Create: `src/domain/music.test.ts`
- Create: `src/domain/music.ts`
- Create: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: no application code.
- Produces: `PitchClass`, `MajorDegree`, `midiToFrequency()`, `majorDegreeOffset()`, `pitchClassOf()`, and `midiForDegreeInRange()`.

- [ ] **Step 1: Create the locked project configuration**

Run:

```bash
npm_config_cache=/private/tmp/goldear-npm-cache npm install --save-exact react@19.3.1 react-dom@19.3.1 idb@8.0.4
npm_config_cache=/private/tmp/goldear-npm-cache npm install --save-dev --save-exact @eslint/js@10.0.1 @playwright/test@1.64.1 @testing-library/jest-dom@7.0.1 @testing-library/react@16.3.3 @testing-library/user-event@14.6.8 @types/react@19.3.0 @types/react-dom@19.3.0 @vitejs/plugin-react@6.1.2 @vitest/coverage-v8@5.0.5 eslint@10.14.0 fake-indexeddb@6.2.7 globals@17.14.0 jsdom@30.1.3 typescript@6.0.3 typescript-eslint@8.72.1 vite@8.3.5 vite-plugin-pwa@2.0.0 vitest@5.0.5
```

Set these package scripts exactly:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "lint": "eslint .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "e2e": "playwright test",
    "check": "npm run lint && npm run test && npm run build"
  },
  "engines": {
    "node": ">=22.12.0"
  }
}
```

Configure Vitest in `vite.config.ts` with `environment: "jsdom"`, `setupFiles: ["./src/test/setup.ts"]`, and test inclusion `src/**/*.test.{ts,tsx}`. Configure ESLint for TypeScript and React browser globals without adding plugins beyond the locked set.

Expected: `npm install` writes `package-lock.json`; no package outside the locked set appears in direct dependencies.

- [ ] **Step 2: Write the failing music-domain tests**

Create `src/domain/music.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  majorDegreeOffset,
  midiForDegreeInRange,
  midiToFrequency,
  pitchClassOf,
} from "./music";

describe("music primitives", () => {
  it("maps A4 to 440 Hz", () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 8);
  });

  it.each([
    [1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 11],
  ] as const)("maps major degree %s to %s semitones", (degree, semitones) => {
    expect(majorDegreeOffset(degree)).toBe(semitones);
  });

  it("normalizes negative MIDI pitch classes", () => {
    expect(pitchClassOf(-1)).toBe(11);
  });

  it("finds every matching degree pitch inside an inclusive range", () => {
    expect(midiForDegreeInRange(0, 3, { minMidi: 48, maxMidi: 72 }))
      .toEqual([52, 64]);
  });
});
```

- [ ] **Step 3: Run the tests and verify RED**

Run: `npm test -- src/domain/music.test.ts`

Expected: FAIL because `./music` does not exist. Record the command and failure summary in `docs/verification/gate-1.md` under `Task 1 RED`.

- [ ] **Step 4: Implement the minimal music primitives**

Create `src/domain/music.ts`:

```ts
export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type MajorDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type MidiRange = Readonly<{ minMidi: number; maxMidi: number }>;

const MAJOR_OFFSETS: Record<MajorDegree, number> = {
  1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11,
};

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function pitchClassOf(midi: number): PitchClass {
  return (((midi % 12) + 12) % 12) as PitchClass;
}

export function majorDegreeOffset(degree: MajorDegree): number {
  return MAJOR_OFFSETS[degree];
}

export function midiForDegreeInRange(
  tonicPitchClass: PitchClass,
  degree: MajorDegree,
  range: MidiRange,
): number[] {
  const target = (tonicPitchClass + majorDegreeOffset(degree)) % 12;
  const result: number[] = [];
  for (let midi = range.minMidi; midi <= range.maxMidi; midi += 1) {
    if (pitchClassOf(midi) === target) result.push(midi);
  }
  return result;
}
```

Add a minimal `App` rendering the title `金耳朵`, and bootstrap it from `src/main.tsx`.

- [ ] **Step 5: Run GREEN and baseline checks**

Run:

```bash
npm test -- src/domain/music.test.ts
npm run lint
npm run build
```

Expected: all commands exit 0. Record the passing summary under `Task 1 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig*.json eslint.config.js vite.config.ts index.html src docs/verification/gate-1.md
git commit -m "chore: initialize tested Golden Ear PWA"
```

### Task 2: Generate Valid Major Scale-Degree Questions and Audio Plans

**Files:**
- Create: `src/audio/types.ts`
- Create: `src/domain/shuffle-bag.test.ts`
- Create: `src/domain/shuffle-bag.ts`
- Create: `src/features/scale-degree/model.test.ts`
- Create: `src/features/scale-degree/model.ts`
- Create: `src/features/scale-degree/hints.test.ts`
- Create: `src/features/scale-degree/hints.ts`
- Create: `src/features/scale-degree/feedback.test.ts`
- Create: `src/features/scale-degree/feedback.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: `PitchClass`, `MajorDegree`, `MidiRange`, and music primitive functions from Task 1.
- Produces: `AudioPlanV1`, `FeedbackPlanV1`, `ScaleDegreeConfig`, `validateScaleDegreeConfig()`, `ScaleDegreeGenerator`, `buildHintPlan()`, `buildPromptPlan()`, and `buildScaleDegreeFeedback()`.

- [ ] **Step 1: Write failing shuffle-bag and validation tests**

Create tests that include these exact behaviors:

```ts
it("emits every candidate once before starting the next bag", () => {
  const bag = new ShuffleBag([1, 2, 3], () => 0);
  expect([bag.next(), bag.next(), bag.next()].sort()).toEqual([1, 2, 3]);
});

it("rejects fewer than two candidates", () => {
  const result = validateScaleDegreeConfig(baseConfig({ candidateSet: [1] }), PIANO_RANGE);
  expect(result).toEqual({ ok: false, reason: "select-at-least-two-candidates" });
});

it("rejects a selected degree that has no pitch in the question range", () => {
  const result = validateScaleDegreeConfig(
    baseConfig({ tonicPitchClass: 0, candidateSet: [1, 7], questionRange: { minMidi: 60, maxMidi: 60 } }),
    PIANO_RANGE,
  );
  expect(result).toEqual({ ok: false, reason: "candidate-has-no-legal-pitch", candidate: 7 });
});
```

Also test that two consecutive bags never meet on the same degree, and that identical injected RNG sequences produce identical questions.

Add `src/features/scale-degree/feedback.test.ts` with at least this behavior before creating its implementation:

```ts
it("builds selected, correct, alternating, and tonic-to-correct plans", () => {
  const result = buildScaleDegreeFeedback(questionWithTarget(64, 3), 4, PIANO_RANGE);
  expect(result.map((item) => item.kind)).toEqual([
    "selected-answer", "correct-answer", "alternating", "reference-and-correct",
  ]);
  expect(result[0].plan.events.map((event) => event.midi)).toEqual([65]);
  expect(result[1].plan.events.map((event) => event.midi)).toEqual([64]);
});
```

- [ ] **Step 2: Run targeted tests and verify RED**

Run:

```bash
npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts
```

Expected: FAIL because the modules do not exist. Record `Task 2 RED`.

- [ ] **Step 3: Define the audio and scale-degree contracts**

Create `src/audio/types.ts`:

```ts
export type InstrumentId = "piano";

export type NoteEventV1 = Readonly<{
  midi: number;
  startMs: number;
  durationMs: number;
  velocity: number;
}>;

export type AudioPlanV1 = Readonly<{
  version: 1;
  instrumentId: InstrumentId;
  assetVersion: string;
  events: readonly NoteEventV1[];
}>;

export type FeedbackPlanKind =
  | "selected-answer"
  | "correct-answer"
  | "alternating"
  | "reference-and-correct"
  | "original-question";

export type FeedbackPlanV1 = Readonly<{
  kind: FeedbackPlanKind;
  plan: AudioPlanV1;
}>;
```

Create `src/features/scale-degree/model.ts` with these public types and signatures:

```ts
export type HintKind = "tonic" | "scale" | "I-V-I";

export type ScaleDegreeConfig = Readonly<{
  tonicPitchClass: PitchClass;
  candidateSet: readonly MajorDegree[];
  hintKind: HintKind;
  questionRange: MidiRange;
  instrumentId: "piano";
  assetVersion: "piano-demo-v1";
  questionCount: 10 | 20 | 50 | "unlimited";
}>;

export type ScaleDegreeQuestion = Readonly<{
  id: string;
  tonicPitchClass: PitchClass;
  correctAnswer: MajorDegree;
  targetMidi: number;
  questionRange: MidiRange;
  cuePlan: AudioPlanV1;
  promptPlan: AudioPlanV1;
}>;

export function validateScaleDegreeConfig(
  config: ScaleDegreeConfig,
  playableRange: MidiRange,
): { ok: true } | { ok: false; reason: string; candidate?: MajorDegree };

export class ScaleDegreeGenerator {
  constructor(config: ScaleDegreeConfig, playableRange: MidiRange, rng: () => number, id: () => string);
  next(): ScaleDegreeQuestion;
}
```

Implement a generic `ShuffleBag<T>` that accepts `readonly T[]` and injected `rng`, performs Fisher-Yates shuffling, and rotates a new bag once if its first item equals the previous item. Config validation runs before generator construction; the generator never retries an impossible configuration.

- [ ] **Step 4: Implement deterministic hint and prompt plans**

Create `src/features/scale-degree/hints.ts` with:

```ts
export function findCueAnchor(
  tonicPitchClass: PitchClass,
  hintKind: HintKind,
  playableRange: MidiRange,
): number | null;

export function buildHintPlan(
  config: ScaleDegreeConfig,
  playableRange: MidiRange,
): AudioPlanV1;

export function buildPromptPlan(targetMidi: number): AudioPlanV1 {
  return {
    version: 1,
    instrumentId: "piano",
    assetVersion: "piano-demo-v1",
    events: [{ midi: targetMidi, startMs: 0, durationMs: 900, velocity: 0.8 }],
  };
}
```

Implement the three cue timings and the closest-to-MIDI-60 anchor algorithm exactly as specified in sections 5.3 and 5.4 of the design. Use `velocity = 0.8` for every NoteEvent; AudioEngine alone applies concurrent-voice normalization.

Create `src/features/scale-degree/feedback.ts` with:

```ts
export function buildScaleDegreeFeedback(
  question: ScaleDegreeQuestion,
  selected: MajorDegree,
  playableRange: MidiRange,
): readonly FeedbackPlanV1[];
```

The function returns selected-answer, correct-answer, alternating, and reference-and-correct plans using the original tonic, instrument, and the nearest legal octave to the target. Tests assert exact MIDI/event order for both a central target and each range edge.

- [ ] **Step 5: Run GREEN and property checks**

Run:

```bash
npm test -- src/domain/shuffle-bag.test.ts src/features/scale-degree/model.test.ts src/features/scale-degree/hints.test.ts src/features/scale-degree/feedback.test.ts
npm test
npm run build
```

Expected: all pass. Tests must include all 12 tonic pitch classes, all seven degrees, all three hint types, inclusive range edges, transposition equivalence, and no candidate outside the configured range. Record `Task 2 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/audio src/domain src/features/scale-degree docs/verification/gate-1.md
git commit -m "feat: generate major scale-degree exercises"
```

### Task 3: Schedule, Cancel, Interrupt, and Resume Piano Sample Audio (Demo subset)

**Files:**
- Create: `scripts/generate-demo-piano-subset.mjs`
- Create: `public/audio/piano-demo/` (generated demo subset WAVs only)
- Create: `src/audio/audio-engine.test.ts`
- Create: `src/audio/audio-engine.ts`
- Create: `src/audio/sample-loader.test.ts`
- Create: `src/audio/sample-loader.ts`
- Modify: `src/audio/types.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: `AudioPlanV1` from Task 2.
- Produces: `AudioEngine.play()`, `AudioEngine.cancel()`, `AudioEngine.resumeFromUserGesture()`, and `AudioEngine.currentState()`.

- [ ] **Step 1: Materialize a demo piano subset (from local lossless pool)**

Create a script that copies only the approved bounded subset from the user-owned `resource/piano/` pool into `public/audio/piano-demo/` (runtime files). The subset is defined in `docs/assets/sample-candidates.md` (currently indices `28/34/40/46/52/58/64` under the provisional mapping).

The script must:
- refuse to run if any source file is missing;
- compute and print SHA-256 for every copied file;
- never rename `resource/` files;
- write only under `public/audio/piano-demo/`.

Run: `node scripts/generate-demo-piano-subset.mjs`

Expected: files exist under `public/audio/piano-demo/` and match the recorded source SHA-256.

- [ ] **Step 2: Write failing sample-loader tests**

Create `src/audio/sample-loader.test.ts` and require it to fail until the loader exists:

```ts
it("fetches and decodes a sample exactly once per URL", async () => {
  const fetcher = vi.fn().mockResolvedValue(responseWithArrayBuffer(wavFixture));
  const decoder = vi.fn().mockResolvedValue(decodedBuffer);
  const loader = createSampleLoader({ fetcher, decoder });
  await loader.load("/audio/piano-demo/tone-28.wav");
  await loader.load("/audio/piano-demo/tone-28.wav");
  expect(fetcher).toHaveBeenCalledOnce();
  expect(decoder).toHaveBeenCalledOnce();
});

it("does not cache a failed decode", async () => {
  const loader = createFailThenSucceedLoader();
  await expect(loader.load("/audio/piano-demo/tone-28.wav")).rejects.toThrow("sample-decode-failed");
  await expect(loader.load("/audio/piano-demo/tone-28.wav")).resolves.toBeDefined();
});
```

- [ ] **Step 3: Run loader tests and verify RED**

Run: `npm test -- src/audio/sample-loader.test.ts`

Expected: FAIL because `sample-loader.ts` does not exist. Record `Task 3 RED (loader)`.

- [ ] **Step 4: Implement the sample loader**

Create `src/audio/sample-loader.ts` exposing:

```ts
export function createSampleLoader(deps: {
  fetcher: typeof fetch;
  decoder: (data: ArrayBuffer) => Promise<AudioBuffer>;
}): { load(url: string): Promise<AudioBuffer>; clear(): void };
```

Re-run: `npm test -- src/audio/sample-loader.test.ts` and record GREEN.

- [ ] **Step 5: Write failing engine lifecycle + sample-backed tests**

Use a small fake implementing only the AudioContext members exercised by the engine. Assert:

```ts
it("cancels every node from the prior playback before scheduling a new plan", async () => {
  const context = new FakeAudioContext();
  const engine = new AudioEngine({ createContext: () => context, sampleProvider });
  const first = engine.play(oneNotePlan(60));
  const second = engine.play(oneNotePlan(62));
  expect(context.sources[0].stop).toHaveBeenCalledOnce();
  context.finishLatest();
  await expect(second).resolves.toBe("completed");
  await expect(first).resolves.toBe("cancelled");
});

it("requires a direct resume call when the context is interrupted", async () => {
  const context = new FakeAudioContext("interrupted");
  const engine = new AudioEngine({ createContext: () => context, sampleProvider });
  await expect(engine.play(oneNotePlan(60))).rejects.toThrow("audio-context-blocked");
  await engine.resumeFromUserGesture();
  expect(context.resume).toHaveBeenCalledOnce();
});
```

Also test completion timing, polyphony gain normalization, `closed` state rejection, and cancellation of an unresolved old Promise.

Additionally, prove the engine is sample-backed:
- a training `AudioPlanV1` note loads the correct nearest-root `/audio/piano-demo/...` sample URL (within ±3 semitones), decodes it once, and schedules a buffer source at the expected `playbackRate`;
- repeated usage of the same URL does not decode twice;
- load/decode failure rejects without reporting false completion.

- [ ] **Step 6: Run engine tests and verify RED**

Run: `npm test -- src/audio/audio-engine.test.ts`

Expected: FAIL because `AudioEngine` does not exist. Record `Task 3 RED`.

- [ ] **Step 7: Implement the minimal piano sample engine**

Create `src/audio/audio-engine.ts` with this public surface:

```ts
export type PlaybackResult = "completed" | "cancelled";
export type ObservableAudioState = "running" | "suspended" | "interrupted" | "closed";

export class AudioEngine {
  constructor(deps: {
    createContext?: () => AudioContext;
    sampleProvider: {
      load(url: string): Promise<AudioBuffer>;
      resolveUrl(targetMidi: number): { url: string; rootMidi: number; shift: number };
    };
  });
  currentState(): ObservableAudioState;
  resumeFromUserGesture(): Promise<void>;
  play(plan: AudioPlanV1): Promise<PlaybackResult>;
  cancel(): void;
  close(): Promise<void>;
}
```

Each note uses `AudioBufferSourceNode` created from a decoded piano sample buffer with `playbackRate` for pitch shifting, plus a GainNode envelope with 10 ms attack and 40 ms release, and the event velocity as linear gain. Before creating nodes, group events by identical `startMs` and multiply each event gain by `1 / Math.sqrt(groupSize)`. `play()` calls `cancel()` before scheduling, captures a generation token, and resolves an obsolete generation only as `cancelled`. It must inspect `context.state` before every schedule and never call `resume()` implicitly.

- [ ] **Step 8: Run GREEN and browser build checks**

Run:

```bash
npm test -- src/audio/audio-engine.test.ts
npm test
npm run build
```

Expected: all pass. Record `Task 3 GREEN`.

- [ ] **Step 9: Commit**

```bash
git add src/audio src/domain/music.ts docs/verification/gate-1.md
git commit -m "feat: add cancellable piano sample audio engine"
```

### Task 4: Persist Sessions and Attempts Before Advancing

**Files:**
- Create: `src/session/types.ts`
- Create: `src/storage/db.test.ts`
- Create: `src/storage/db.ts`
- Create: `src/statistics/fingerprint.test.ts`
- Create: `src/statistics/fingerprint.ts`
- Create: `src/statistics/minimum-summary.test.ts`
- Create: `src/statistics/minimum-summary.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: scale-degree question and AudioPlan contracts.
- Produces: `GoldenEarDb`, `createSession()`, `saveAttempt()`, `finishSession()`, `getSession()`, `listAttempts()`, `normalizeFingerprintPayload()`, `fingerprintConfig()`, and `summarizeFingerprint()`.

- [ ] **Step 1: Write failing persistence and minimum-statistics tests**

Create tests using `fake-indexeddb/auto` from `src/test/setup.ts`:

```ts
it("resolves saveAttempt only after the transaction commits", async () => {
  const db = await openGoldenEarDb(uniqueDbName());
  const attempt = includedAttempt({ id: "a-1", isCorrect: true });
  await db.saveAttempt(attempt);
  expect(await db.listAttempts(attempt.configFingerprint)).toEqual([attempt]);
});

it("excludes interrupted attempts from the minimum summary", () => {
  expect(summarizeFingerprint([
    includedAttempt({ isCorrect: true }),
    interruptedAttempt(),
  ])).toEqual({ includedCount: 1, correctCount: 1, accuracy: 1 });
});
```

Also assert that an unfinished session keeps `endedAt: null`, reopening the database retains data, and a rejected transaction propagates a typed `PersistenceError`.

Add a fingerprint test before implementation:

```ts
it("normalizes candidate order before hashing", async () => {
  const first = await fingerprintConfig(scaleDegreePayload([7, 1, 3]));
  const second = await fingerprintConfig(scaleDegreePayload([1, 3, 7]));
  expect(first).toEqual(second);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts`

Expected: FAIL because storage and statistics modules do not exist. Record `Task 4 RED`.

- [ ] **Step 3: Define the persisted contracts**

Create `src/session/types.ts` using the exact V1 fields from design sections 6 and 7. Include `configFingerprint` directly on Session and Attempt. Define:

```ts
export type AttemptV1 = Readonly<{
  schemaVersion: 1;
  id: string;
  sessionId: string;
  configFingerprint: string;
  question: QuestionV1;
  inclusion: "included" | "excluded";
  excludedReason: "audio-interrupted" | null;
  userAnswer: string | null;
  isCorrect: boolean | null;
  responseMs: number | null;
  cueReplayCount: number;
  promptReplayCount: number;
  answeredAt: number | null;
  feedbackPlans: readonly FeedbackPlanV1[];
}>;
```

Import `FeedbackPlanV1` from `src/audio/types.ts`; do not redeclare it in storage or UI code.

Store timestamps as epoch milliseconds. Implement a stable JSON serializer that recursively sorts object keys but preserves already-normalized array order, then compute SHA-256 through `crypto.subtle.digest`.

- [ ] **Step 4: Implement IndexedDB and summary functions**

Create `src/storage/db.ts`:

```ts
export async function openGoldenEarDb(name = "golden-ear"): Promise<GoldenEarDb>;

export interface GoldenEarDb {
  createSession(session: SessionV1): Promise<void>;
  saveAttempt(attempt: AttemptV1): Promise<void>;
  finishSession(sessionId: string, endedAt: number): Promise<void>;
  getSession(sessionId: string): Promise<SessionV1 | undefined>;
  listAttempts(configFingerprint?: string): Promise<AttemptV1[]>;
  close(): void;
}
```

Create version 1 stores and indexes exactly as section 11 specifies. Await `tx.done` before resolving every write. Convert IDB exceptions to `PersistenceError` without reporting success.

Create `src/statistics/fingerprint.ts` with scale-degree V1 normalization: sort candidate degrees `1..7`, emit explicit empty interval forms, exclude question count, preserve asset/generator/scoring versions, stable-sort object keys, and hash the UTF-8 canonical JSON with SHA-256. Return both the readable normalized payload and lowercase hexadecimal hash.

- [ ] **Step 5: Run GREEN and full checks**

Run:

```bash
npm test -- src/storage/db.test.ts src/statistics/fingerprint.test.ts src/statistics/minimum-summary.test.ts
npm test
npm run build
```

Expected: all pass. Record `Task 4 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/session src/storage src/statistics docs/verification/gate-1.md
git commit -m "feat: persist training attempts atomically"
```

### Task 5: Encode the Listen, Answer, Persist, and Feedback State Flow

**Files:**
- Create: `src/session/reducer.test.ts`
- Create: `src/session/reducer.ts`
- Create: `src/session/use-training-session.test.tsx`
- Create: `src/session/use-training-session.ts`
- Modify: `src/audio/audio-engine.test.ts`
- Modify: `src/audio/audio-engine.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: `AudioEngine`, `ScaleDegreeGenerator`, `GoldenEarDb`, SessionV1, and AttemptV1.
- Produces: `trainingReducer`, `TrainingState`, `TrainingAction`, and `useTrainingSession()`.

- [ ] **Step 1: Write failing reducer transition tests**

Cover the normative transitions with table tests. Include:

```ts
it("does not accept an answer before prompt playback completes", () => {
  const state = playingState();
  expect(() => trainingReducer(state, { type: "ANSWER", answer: "3", now: 1500 }))
    .toThrow("answer-not-allowed");
});

it("enters persistence before feedback", () => {
  const state = awaitingAnswerState({ responseStartedAt: 1000 });
  const next = trainingReducer(state, { type: "ANSWER", answer: "3", now: 1450 });
  expect(next.phase).toBe("persisting");
  expect(next.pendingAttempt.responseMs).toBe(450);
});

it("excludes and replaces an interrupted question", () => {
  const interrupted = trainingReducer(awaitingAnswerState(), { type: "AUDIO_INTERRUPTED" });
  expect(interrupted.phase).toBe("audio-blocked");
  expect(interrupted.pendingAttempt.inclusion).toBe("excluded");
});
```

Also cover cue replay counts, prompt replay counts, immutable submitted answers, save failure, retry, feedback skip, fixed-count completion, and unlimited-session exit.

- [ ] **Step 2: Run reducer tests and verify RED**

Run: `npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx`

Expected: FAIL because the reducer and hook do not exist. Record `Task 5 RED`.

- [ ] **Step 3: Implement the pure reducer**

Use the exact phase union:

```ts
export type TrainingPhase =
  | "preparing"
  | "playing"
  | "awaiting-answer"
  | "persisting"
  | "feedback"
  | "audio-blocked"
  | "persistence-blocked"
  | "completed";
```

The reducer remains pure. It creates pending attempt data but does not call audio, storage, clocks, random functions, or React APIs.

- [ ] **Step 4: Implement the orchestration hook**

Expose:

```ts
export function useTrainingSession(deps: {
  audio: AudioEngine;
  db: GoldenEarDb;
  generator: ScaleDegreeGenerator;
  now: () => number;
  session: SessionV1;
  questionCount: ScaleDegreeConfig["questionCount"];
  playableRange: MidiRange;
}): {
  state: TrainingState;
  start(): Promise<void>;
  answer(degree: MajorDegree): Promise<void>;
  replayCue(): Promise<void>;
  replayPrompt(): Promise<void>;
  next(): Promise<void>;
  resumeAudioFromUserGesture(): Promise<void>;
  retryPersistence(): Promise<void>;
  exit(): Promise<void>;
};
```

`start()` first creates the supplied Session before generating the first question. After the final fixed-count included attempt, completion waits for `finishSession`; unlimited sessions finish only through explicit exit, which also waits for `finishSession`. An early fixed-count exit leaves `endedAt` null and does not finish the session.

The hook must await `db.saveAttempt()` before dispatching `PERSISTED`. `session`, `questionCount`, and `playableRange` are explicit dependencies because they cannot be recovered losslessly from `ScaleDegreeGenerator` or the normalized fingerprint payload. Add `visibilitychange` and AudioContext-state handling that cancels audio, writes the excluded attempt, and requires explicit user recovery. Extend `AudioEngine` with the minimal `subscribeState(listener): () => void` surface backed by `AudioContext` `statechange`, and remove both document and audio-state listeners on unmount.

- [ ] **Step 5: Run GREEN and the complete unit suite**

Run:

```bash
npm test -- src/session/reducer.test.ts src/session/use-training-session.test.tsx
npm test
npm run build
```

Expected: all pass. Record `Task 5 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/session docs/verification/gate-1.md
git commit -m "feat: coordinate the training session lifecycle"
```

### Task 6: Build the Gate 1 Mobile UI and Installable PWA Shell

**Files:**
- Modify: `vite.config.ts`
- Modify: `src/app/App.tsx`
- Create: `src/app/app.css`
- Create: `src/ui/HomeScreen.test.tsx`
- Create: `src/ui/HomeScreen.tsx`
- Create: `src/ui/ScaleDegreeConfig.test.tsx`
- Create: `src/ui/ScaleDegreeConfig.tsx`
- Create: `src/ui/TrainingScreen.test.tsx`
- Create: `src/ui/TrainingScreen.tsx`
- Create: `src/ui/MinimumStats.test.tsx`
- Create: `src/ui/MinimumStats.tsx`
- Create: `src/ui/SettingsScreen.tsx`
- Create: `src/storage/preferences.test.ts`
- Create: `src/storage/preferences.ts`
- Create: `public/icons/icon-192.png`
- Create: `public/icons/icon-512.png`
- Create: `public/icons/source.svg`
- Create: `scripts/generate-icons.mjs`
- Create: `src/test/generated-icons.test.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: all Gate 1 domain, session, audio, persistence, and minimum-statistics APIs.
- Produces: the complete user-visible Gate 1 path and PWA manifest.

- [ ] **Step 1: Write failing interaction tests**

Use Testing Library and `userEvent`. Cover:

```ts
it("keeps answer buttons hidden until playback completes", async () => {
  render(<TrainingScreen session={controlledSession("playing")} />);
  expect(screen.queryByRole("button", { name: "1级" })).not.toBeInTheDocument();
  controlledSessionApi.finishPlayback();
  expect(await screen.findByRole("button", { name: "1级" })).toBeVisible();
});

it("blocks start when a selected degree is unreachable", async () => {
  const user = userEvent.setup();
  render(<ScaleDegreeConfig initialConfig={invalidRangeConfig()} onStart={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "开始训练" }));
  expect(screen.getByText("当前音域无法生成7级音")).toBeVisible();
});
```

Also cover two module cards, interval card marked `闸门1后开放`, all Gate 1 scale-degree options visible, feedback replacement, persistence-blocked retry, audio-blocked recovery, and minimum saved statistics.

Add a preference test before implementation:

```ts
it("loads the last valid scale-degree config on the next visit", () => {
  const storage = memoryStorage();
  saveLastConfig(storage, "scale-degree", validScaleDegreeConfig());
  expect(loadLastConfig(storage, "scale-degree")).toEqual(validScaleDegreeConfig());
});
```

- [ ] **Step 2: Run UI tests and verify RED**

Run: `npm test -- src/ui src/storage/preferences.test.ts`

Expected: FAIL because UI components do not exist. Record `Task 6 RED`.

- [ ] **Step 3: Implement the confirmed mobile information architecture**

Build the confirmed A layout:

- Home: two module cards and bottom navigation `训练 / 统计 / 设置`.
- Config: all tonic, candidate, hint, range, and question-count fields visible. (No instrument selector; MVP is piano-only.)
- Training: separate listening, answering, and feedback bodies; progress and exit remain visible.
- Stats: Gate 1 included count, correct count, and exact-fingerprint accuracy only.
- Settings: audio diagnostic and storage capability result.

Create `src/storage/preferences.ts` with `saveLastConfig(storage, exerciseKind, config)` and `loadLastConfig(storage, exerciseKind)`. Save only after configuration validation succeeds and a session starts. Invalid JSON or a schema-version mismatch returns `null` and leaves the configuration defaults visible.

Use semantic buttons, labels, headings, `aria-live` for errors, minimum 44×44 CSS-pixel touch targets, and safe-area insets. Do not add a routing dependency.

- [ ] **Step 4: Configure the Gate 1 PWA**

In `vite.config.ts`, configure `VitePWA` with:

```ts
VitePWA({
  registerType: "prompt",
  includeAssets: [
    "icons/icon-192.png",
    "icons/icon-512.png",
    "audio/piano-demo/*.wav",
  ],
  manifest: {
    name: "金耳朵",
    short_name: "金耳朵",
    description: "相对音高训练器",
    display: "standalone",
    start_url: "/",
    background_color: "#f7f5ef",
    theme_color: "#282b37",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
  workbox: { navigateFallback: "/index.html" },
})
```

First create `src/test/generated-icons.test.ts` so it fails because the PNG files are absent. It must parse the PNG signature and IHDR width/height and expect 192×192 and 512×512. Run `npm test -- src/test/generated-icons.test.ts` and record the RED result. Then create `public/icons/source.svg` as a gold ear-shaped line mark on `#282b37`. Create `scripts/generate-icons.mjs` using only Node `fs` and `zlib`: rasterize the same deterministic geometric mark into RGBA buffers, encode valid PNG chunks with an internal CRC-32 function, and write exactly 192×192 and 512×512 files. Run `node scripts/generate-icons.mjs` followed by `npm test -- src/test/generated-icons.test.ts`, and record GREEN. Do not download branding assets.

- [ ] **Step 5: Run GREEN, accessibility queries, and build**

Run:

```bash
npm test -- src/ui
npm run check
```

Expected: all pass; build output includes a manifest and service worker. Record `Task 6 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts src/app src/ui public/icons docs/verification/gate-1.md
git commit -m "feat: add the Gate 1 mobile training flow"
```

### Task 7: Integration Evidence — Training Uses the Production Sample Path and SW Caches Piano Demo Subset

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/gate-1.spec.ts`
- Modify: `docs/verification/gate-1.md`

**Interfaces:**
- Consumes: the complete Gate 1 build.
- Produces: browser/integration evidence that training uses the same piano-demo sample loader path and that the Service Worker caches the demo subset after an online warm.

- [ ] **Step 1: Write a failing Playwright check for the sample-backed training flow**

Configure Playwright to run Chromium and WebKit against `npm run dev -- --host 127.0.0.1` on a fixed test port. Write a test that starts an actual training question and asserts a request for `/audio/piano-demo/` occurs (or is intercepted), proving the training engine is using the production sample path.

- [ ] **Step 2: Run Playwright and verify RED**

Run:

```bash
npx playwright install chromium webkit
npm run e2e
```

Expected: FAIL until deterministic hooks and accessible names are connected. Record `Task 7 RED`.

- [ ] **Step 3: Extend the integration test to cover offline reopen**

After a successful online warm that fetches at least one `/audio/piano-demo/` asset, reload in offline mode and ensure training can start and play again (integration-level evidence; exact audio analysis remains out of Gate 1 scope). Record `Task 7 GREEN` once passing.

### Task 8: Prove the Browser Slice and Prepare Human Gate 1

**Files:**
- Modify: `docs/verification/gate-1.md`
- Create: `docs/verification/gate-1-device-matrix.md`

**Interfaces:**
- Consumes: the complete Gate 1 build.
- Produces: automated browser evidence, a deterministic preview workflow, and the Human Gate 1 checklist.

Task 7 establishes the Playwright harness and the integration evidence that training uses `/audio/piano-demo/`. In Task 8, extend the evidence set and prepare the Human Gate 1 device matrix documentation.

- [ ] **Step 2: Run Playwright and verify RED**

Run:

```bash
npx playwright install chromium webkit
npm run e2e
```

Expected: FAIL until the deterministic test hooks and any missing accessible names are connected. Record `Task 8 RED`.

- [ ] **Step 3: Make the browser paths pass with minimal test hooks**

Implement only the dependency injection needed to control RNG, clock, audio completion, and IDB failure. Do not branch the music rules or reducer behavior for tests.

- [ ] **Step 4: Run the complete automated Gate 1 verification**

Run:

```bash
npm run lint
npm test
npm run test:coverage
npm run build
npm run e2e
git diff --check
```

Expected: every command exits 0. Coverage is recorded for gap review but has no percentage gate. Record full command summaries under `Task 8 GREEN`.

- [ ] **Step 5: Execute the Human Gate 1 checklist**

In `docs/verification/gate-1-device-matrix.md`, record device model, exact iOS version, Safari/PWA mode, result, and evidence for:

1. user-gesture audio unlock;
2. one full major scale-degree question;
3. background and lock-screen interruption exclusion;
4. explicit tap-to-resume and new-question generation;
5. committed attempt visible after restart;
6. offline restart after one online load;
7. piano-demo sample-backed training request is cached (Safari and PWA);
8. no overlap after rapid replay taps;
9. no feedback audio after advancing.

Gate 1 requires both iOS 17 and the latest generally available iOS. If either device is unavailable, stop and ask the user to provide or authorize access; do not mark the gate passed.

- [ ] **Step 6: Commit and stop at the gate**

```bash
git add playwright.config.ts e2e docs/verification
git commit -m "test: verify the Gate 1 vertical slice"
```

After the commit, present the build and evidence to the user. Do not start the full MVP plan until the user explicitly approves Human Gate 1.
