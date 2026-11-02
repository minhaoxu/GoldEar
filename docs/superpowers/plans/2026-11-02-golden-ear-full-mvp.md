# Golden Ear Full MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved Gate 1 vertical slice into the complete Golden Ear MVP with interval training, approved piano samples, detailed exact-configuration statistics, JSON export, offline PWA behavior, and a production-ready CloudBase build.

**Architecture:** Preserve the Gate 1 pure-domain → generator → AudioPlan → reducer → IndexedDB flow. Task 1 establishes the piano Demo Baseline; Tasks 2–10 implement interval training and the single piano sample path after Human Gate 1, compute all statistics from raw attempts, and keep deployment static. The plan ends at Human Gate 2 before production deployment.

**Tech Stack:** The exact locked dependency set and versions from the Gate 1 plan; no new production package. Node built-ins, browser OfflineAudioContext, and Playwright implement asset validation without an audio framework or system audio utility.

**Instrument scope (current):** MVP first release is **piano-only**. Bass and synth are deferred.

## Global Constraints

- Normative spec: `docs/superpowers/specs/2026-11-02-golden-ear-mvp-design.md`.
- Task 1 establishes a **piano-only Demo Baseline** for local development first (pinned provenance + hashes + recorded license evidence/status + user approval). Public/production distribution remains blocked until Human Gate 2 clears piano licensing.
- Tasks 2–10 require every Task 8 check in `2026-11-02-golden-ear-gate-1.md` to pass and the user to approve Human Gate 1.
- Preserve minimum iOS 17 support and test the latest generally available iOS.
- Major scale-degree semantics from Gate 1 are frozen.
- Interval training has no tonal cue and supports exactly `P1,m2,M2,m3,M3,P4,TT,P5,m6,M6,m7,M7,P8`.
- Piano source requires explicit Demo Baseline approval before any runtime assets enter the repository.
- Maximum sample pitch shift is 3 semitones; rendered pitch error is at most 5 cents; final peak is at most -1 dBFS; within-instrument loudness difference target is at most 3 LU.
- Every production behavior follows observed RED → minimal GREEN → refactor.
- Do not add import, account, cloud sync, microphone, minor mode, chord, curriculum, or adaptive-difficulty features.
- Do not deploy to CloudBase until Human Gate 2 is explicitly approved.

---

## Planned File Additions and Changes

```text
docs/assets/sample-candidates.md       source, license, range, and approval evidence
docs/assets/sample-baseline.md         approved source files and extracted roots
public/audio/piano/                    approved roots named by MIDI number
public/audio/manifests/piano-v1.json   versioned piano manifest
public/licenses/salamander-grand-piano-CC-BY-3.0.txt
src/audio/instrument-registry.ts       (deferred; MVP is piano-only)
src/audio/sample-voice.ts              AudioBufferSource playbackRate scheduling
src/audio/asset-quality.ts             frequency, peak, and BS.1770 analysis
src/features/interval/model.ts         interval enum, validation, and generator
src/features/interval/audio-plans.ts   melodic/harmonic prompt and feedback plans
src/features/feedback/plans.ts         normalized scale-degree/interval comparisons
src/statistics/fingerprint.ts          normalized payload and SHA-256
src/statistics/trends.ts               thresholded exact-fingerprint metrics
src/statistics/confusion.ts            row-correct/column-answer matrix
src/storage/export.ts                  versioned JSON export
src/ui/IntervalConfig.tsx              complete manual interval setup
src/ui/StatisticsScreen.tsx            overview, trend, matrix, and session detail
src/ui/SettingsScreen.tsx              persistence status and export
src/pwa/update-controller.ts            deferred update behavior
scripts/build-sample-manifests.mjs      checksums and playable-range verification
scripts/analyze-assets.mjs              browser-driven quality report
e2e/full-mvp.spec.ts                    complete module and persistence paths
e2e/offline.spec.ts                     installed/cache/update behavior
e2e/asset-quality.spec.ts               decoded/rendered audio thresholds
docs/verification/gate-2.md             automated and human evidence
docs/deployment/cloudbase.md             exact static deployment runbook
```

### Task 1: Approve the Piano Demo Baseline

**Files:**
- Create: `docs/assets/sample-candidates.md`
- Create: `docs/assets/sample-baseline.md`
- Create: `public/licenses/salamander-grand-piano-CC-BY-3.0.txt` after approval
- Create: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: the asset thresholds in design section 10.
- Produces: a user-approved list of upstream archives and exact source-file checksums; no runtime code.

- [ ] **Step 1: Audit the piano demo sources**

Record source URL, author, license URL, redistribution requirement, archive checksum, available root notes, velocity layers, articulations, file format, total size, and proposed subset for:

```text
Piano candidate
  Name: Salamander Grand Piano V3
  Upstream: https://github.com/sfzinstruments/SalamanderGrandPiano
  License: CC BY 3.0
  Intended use: one consistent sustain layer, roots spaced no more than 6 semitones

This MVP is piano-only; Bass is deferred.
```

Do not rely on a search-result snippet. Fetch and preserve the upstream license text and README from the selected archive, and compare them with the upstream project page.

- [ ] **Step 2: Define the proposed web subset**

For each instrument, list exact source filenames and root MIDI values selected by this algorithm:

1. choose one consistent articulation and velocity layer;
2. cover a contiguous proposed playable range;
3. ensure every playable MIDI note is within 3 semitones of a selected root;
4. exclude release noises and alternate articulations;
5. retain lossless source WAV until quality analysis passes;
6. record source SHA-256 before any web conversion.

The proposed piano range must cover at least C3–C6.

- [ ] **Step 3: Verify that the audit is internally complete**

Run:

```bash
rg -n "Preferred Demo source|Location \\(local, not committed\\)|Files present|Provisional index mapping|Source file: `resource/piano/tone \\(|Source SHA-256|Fallback web candidate|Upstream|Author|License|Archive SHA-256|Archive size|Available roots|Raw README URL|Raw LICENSE URL|Source file: `Samples/|Root MIDI|Playable range|Attribution" docs/assets/sample-candidates.md
git diff --check
```

Expected (two-part completeness):

1) Preferred local pool (Demo):
- records that `resource/piano` contains exactly 88 files named `tone (1).wav` .. `tone (88).wav` (local, not committed);
- records the provisional index mapping and the bounded C3–C6 subset indices;
- records per-selected-source SHA-256 for the chosen subset;
- includes the exact local verification commands + date/environment (without staging `resource/`).

2) Fallback upstream reference (pinned):
- records pinned upstream URLs (project + raw README/LICENSE), archive URL + SHA-256 + size, available roots evidence;
- records per-selected-source SHA-256 for the fallback subset;
- records concrete attribution wording.

In both sections: no unfinished-marker tokens and no placeholder “N/A” labels used to satisfy grep.

- [ ] **Step 4: Hard STOP for Demo Baseline / Approved Baseline acceptance**

Present `docs/assets/sample-candidates.md` to the user.

- For **local Demo**: user approval establishes the **Demo Baseline** (pinned sources + hashes + recorded license evidence/status) so implementation can proceed locally. License ambiguity does **not** block the local Demo Goal, but it must remain explicitly marked as “not cleared for production/public redistribution.”
- For **public/production redistribution (including CloudBase)**: if a license is missing, contradictory, or does not clearly allow application redistribution, this is a hard STOP and requires alternatives or explicit Human Gate 2 clearance.

Do not download runtime assets in this step.

- [ ] **Step 5: Commit the approved baseline**

After approval only:

```bash
git add docs/assets public/licenses docs/verification/gate-2.md
git commit -m "docs: approve the instrument asset baseline"
```

### Task 2: Load Approved Piano Samples Through the Audio Engine

**Files:**
- Create: `public/audio/piano/` using only the exact root filenames approved in `docs/assets/sample-baseline.md`
- Create: `public/audio/manifests/piano-v1.json`
- Create: `scripts/build-sample-manifests.mjs`
- Create: `src/audio/sample-voice.test.ts`
- Create: `src/audio/sample-voice.ts`
- Modify: `src/audio/audio-engine.ts`
- Modify: `vite.config.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: Demo/Approved Baseline files, `AudioPlanV1`, AudioEngine, and sample loader.
- Produces: `SampleManifestV1` and sample-backed piano plan playback.

- [ ] **Step 1: Write failing manifest and pitch-selection tests**

```ts
it("chooses the nearest sample root within three semitones", () => {
  const manifest = manifestWithRoots([48, 54, 60]);
  expect(selectSampleRoot(manifest, 57)).toEqual({ rootMidi: 54, shift: 3 });
});

it("rejects a manifest gap wider than the approved shift", () => {
  const manifest = manifestWithRoots([48, 60]);
  expect(() => validateManifestCoverage(manifest)).toThrow("sample-gap-exceeds-3-semitones");
});

it("sets playbackRate from semitone distance", () => {
  expect(playbackRateFor(60, 63)).toBeCloseTo(2 ** (3 / 12), 10);
});
```

Also test lower-root tie breaking, checksums, playable-range edges, missing licenses, asset-version mismatch, and failed decode retry.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/audio/instrument-registry.test.ts src/audio/sample-voice.test.ts`

Expected: FAIL because instrument registry and sample voice do not exist. Record `Task 2 RED`.

- [ ] **Step 3: Build versioned manifests and copy only approved files**

`scripts/build-sample-manifests.mjs` must:

- accept the approved source directory and output directory as explicit arguments;
- refuse source files not listed in `docs/assets/sample-baseline.md`;
- compute SHA-256 for every copied runtime file;
- emit the exact `SampleManifestV1` fields from the design;
- validate max shift for every MIDI note in playableRange;
- preserve required attribution in `public/licenses`;
- fail without changing the previous manifest if any check fails.

Do not commit the upstream full archives.

- [ ] **Step 4: Implement sample-backed voices**

Expose:

```ts
export type SampleSelection = Readonly<{
  path: string;
  rootMidi: number;
  targetMidi: number;
  playbackRate: number;
}>;

export type SampleManifestV1 = Readonly<{
  schemaVersion: 1;
  instrumentId: "piano";
  assetVersion: string;
  sourceName: string;
  sourceUrl: string;
  licenseId: string;
  licenseTextPath: string;
  playableRange: { minMidi: number; maxMidi: number };
  maxShiftSemitones: 3;
  samples: readonly { rootMidi: number; path: string; sha256: string }[];
}>;

export function selectSample(
  manifest: SampleManifestV1,
  targetMidi: number,
): SampleSelection;

export class InstrumentRegistry {
  registerSampleManifest(manifest: SampleManifestV1): void;
  prepare(instrumentId: InstrumentId): Promise<void>;
  createSources(
    context: AudioContext,
    instrumentId: InstrumentId,
    event: NoteEventV1,
  ): AudioScheduledSourceNode[];
}
```

AudioEngine delegates piano source creation to the piano sample loader. It must preserve cancellation tokens, envelope gain, and polyphony normalization from Gate 1. Loading failure is surfaced; never silently replace piano with another sound.

- [ ] **Step 5: Run GREEN and build cache checks**

Run:

```bash
npm test -- src/audio/instrument-registry.test.ts src/audio/sample-voice.test.ts
npm test
npm run build
rg -n "piano-v1" dist/sw.js
```

Expected: all pass, and Workbox includes manifest/runtime cache rules. Record `Task 2 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add public/audio public/licenses scripts src/audio vite.config.ts docs/verification/gate-2.md
git commit -m "feat: add approved sampled instruments"
```

### Task 3: Generate Every Supported Interval Without Tonal Context

**Files:**
- Create: `src/features/interval/model.test.ts`
- Create: `src/features/interval/model.ts`
- Create: `src/features/interval/audio-plans.test.ts`
- Create: `src/features/interval/audio-plans.ts`
- Modify: `src/session/types.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: `MidiRange`, `ShuffleBag`, `AudioPlanV1`, InstrumentId, and asset playableRange.
- Produces: `IntervalId`, `IntervalForm`, `IntervalConfig`, `IntervalGenerator`, `buildIntervalPromptPlan()`, and versioned interval QuestionV1.

- [ ] **Step 1: Write failing interval-domain tests**

```ts
it.each([
  ["P1", 0], ["m2", 1], ["M2", 2], ["m3", 3], ["M3", 4],
  ["P4", 5], ["TT", 6], ["P5", 7], ["m6", 8], ["M6", 9],
  ["m7", 10], ["M7", 11], ["P8", 12],
] as const)("maps %s to %s semitones", (id, semitones) => {
  expect(intervalSemitones(id)).toBe(semitones);
});

it("emits every legal interval/form pair once per bag", () => {
  const generator = intervalGenerator({
    candidateSet: ["m3", "M3"],
    forms: ["melodicAscending", "harmonic"],
  });
  expect(nextKeys(generator, 4).sort()).toEqual([
    "M3:harmonic", "M3:melodicAscending",
    "m3:harmonic", "m3:melodicAscending",
  ]);
});

it("uses one event for harmonic P1", () => {
  expect(buildIntervalPromptPlan(question("P1", "harmonic")).events).toHaveLength(1);
});
```

Also test ascending/descending inversion, both harmonic notes inside range, inclusive edges, invalid pair rejection before generation, deterministic seed, and no tonal cue.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/features/interval`

Expected: FAIL because interval modules do not exist. Record `Task 3 RED`.

- [ ] **Step 3: Implement exact interval contracts and generator**

```ts
export const INTERVAL_IDS = [
  "P1", "m2", "M2", "m3", "M3", "P4", "TT",
  "P5", "m6", "M6", "m7", "M7", "P8",
] as const;

export type IntervalId = typeof INTERVAL_IDS[number];
export type IntervalForm = "melodicAscending" | "melodicDescending" | "harmonic";

export type IntervalConfig = Readonly<{
  candidateSet: readonly IntervalId[];
  forms: readonly IntervalForm[];
  questionRange: MidiRange;
  instrumentId: InstrumentId;
  assetVersion: string;
  questionCount: 10 | 20 | 50 | "unlimited";
}>;
```

Construct the shuffle-bag from every legal candidate/form pair. Pick start MIDI uniformly from all legal starts for that pair. Build prompt timings exactly as design section 5.6 specifies.

- [ ] **Step 4: Run GREEN and full checks**

Run:

```bash
npm test -- src/features/interval
npm test
npm run build
```

Expected: all pass. Record `Task 3 GREEN`.

- [ ] **Step 5: Commit**

```bash
git add src/features/interval src/session/types.ts docs/verification/gate-2.md
git commit -m "feat: generate atonal interval exercises"
```

### Task 4: Add Normalized Feedback Plans and the Complete Interval UI

**Files:**
- Create: `src/features/feedback/plans.test.ts`
- Create: `src/features/feedback/plans.ts`
- Create: `src/ui/IntervalConfig.test.tsx`
- Create: `src/ui/IntervalConfig.tsx`
- Modify: `src/ui/HomeScreen.tsx`
- Modify: `src/ui/TrainingScreen.test.tsx`
- Modify: `src/ui/TrainingScreen.tsx`
- Modify: `src/session/use-training-session.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: scale-degree and interval questions, AudioPlanV1, and training-session APIs.
- Produces: `buildFeedbackPlans()`, an enabled interval module, and unified feedback playback controls.

- [ ] **Step 1: Write failing feedback and UI tests**

Test these exact behaviors:

```ts
it("builds selected, correct, alternating, and original interval feedback", () => {
  const result = buildIntervalFeedback(intervalQuestion("m3", 60), "M3");
  expect(result.plans.map((item) => item.kind)).toEqual([
    "original-question", "selected-answer", "correct-answer", "alternating",
  ]);
});

it("moves an out-of-range selected interval to the nearest legal start and reports it", () => {
  const result = buildIntervalFeedback(intervalQuestionAtUpperEdge(), "P8");
  expect(result.adjustment).toEqual({ movedStartFrom: 72, movedStartTo: 60 });
});
```

UI tests must cover all 13 labels, multi-select forms, piano-only configuration (no instrument selector), full visible configuration, answer buttons hidden during playback, feedback audio cancellation on Next, and saved feedbackPlans.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/features/feedback src/ui/IntervalConfig.test.tsx src/ui/TrainingScreen.test.tsx`

Expected: FAIL for missing feedback and interval UI. Record `Task 4 RED`.

- [ ] **Step 3: Implement feedback as pure AudioPlan construction**

Expose:

```ts
export type FeedbackBuildResult = Readonly<{
  plans: readonly FeedbackPlanV1[];
  adjustment: Readonly<{ movedStartFrom: number; movedStartTo: number }> | null;
}>;

export function buildScaleDegreeFeedback(
  question: ScaleDegreeQuestion,
  selected: MajorDegree,
): FeedbackBuildResult;

export function buildIntervalFeedback(
  question: IntervalQuestion,
  selected: IntervalId,
): FeedbackBuildResult;
```

Use the same instrument and range as the question. Scale-degree results use `adjustment: null`. Persist `result.plans` in Attempt; adjustment is display metadata and is not part of the persisted feedback-plan schema. Playback buttons call existing AudioEngine; they do not construct pitches in React components.

- [ ] **Step 4: Enable the full confirmed training UX**

Remove the Gate 1 disabled marker from the interval card. Reuse the listening/answering/feedback shell with module-specific answers. Preserve manual configuration and last-config prefill per module.

- [ ] **Step 5: Run GREEN and full checks**

Run:

```bash
npm test -- src/features/feedback src/ui
npm run check
```

Expected: all pass. Record `Task 4 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/features/feedback src/ui src/session docs/verification/gate-2.md
git commit -m "feat: add interval training and comparison feedback"
```

### Task 5: Compute Versioned Fingerprints, Trends, Confusion, and Session Detail

**Files:**
- Modify: `src/statistics/fingerprint.test.ts`
- Modify: `src/statistics/fingerprint.ts`
- Create: `src/statistics/trends.test.ts`
- Create: `src/statistics/trends.ts`
- Create: `src/statistics/confusion.test.ts`
- Create: `src/statistics/confusion.ts`
- Create: `src/ui/StatisticsScreen.test.tsx`
- Create: `src/ui/StatisticsScreen.tsx`
- Modify: `src/storage/db.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: raw SessionV1 and AttemptV1 records.
- Produces: `normalizeFingerprintPayload()`, `fingerprintConfig()`, `buildTrend()`, `buildConfusionMatrix()`, and complete statistics UI models.

- [ ] **Step 1: Write failing fingerprint and statistics tests**

```ts
it("produces the same fingerprint for differently ordered candidate input", async () => {
  expect(await fingerprintConfig(intervalConfig(["P5", "m3"])))
    .toEqual(await fingerprintConfig(intervalConfig(["m3", "P5"])));
});

it("does not draw a trend before 20 included attempts", () => {
  expect(buildTrend(includedAttempts(19))).toEqual({
    status: "insufficient-data", sampleCount: 19,
  });
});

it("places correct answers on rows and user answers on columns", () => {
  const matrix = buildConfusionMatrix([
    includedAnswer({ correct: "m3", selected: "M3" }),
  ], ["m3", "M3"]);
  expect(matrix.cells["m3"]["M3"]).toBe(1);
});
```

Also test version changes, excluded attempts, zero-replay versus replayed groups, response averages, incomplete-session counts, filters, and no cross-fingerprint accuracy.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/statistics src/ui/StatisticsScreen.test.tsx`

Expected: FAIL for missing full-statistics functions. Record `Task 5 RED`.

- [ ] **Step 3: Implement pure aggregation and indexed reads**

Keep aggregation functions synchronous and pure. Storage queries may filter by indexed `configFingerprint`, `sessionId`, `inclusion`, and date, then pass raw records into these functions. Do not store aggregate tables.

Use these UI result unions:

```ts
type TrendResult =
  | { status: "insufficient-data"; sampleCount: number }
  | {
      status: "ready";
      sampleCount: number;
      accuracy: number;
      meanResponseMs: number;
      meanCueReplayCount: number;
      meanPromptReplayCount: number;
      zeroReplayAccuracy: number | null;
      replayedAccuracy: number | null;
    };
```

- [ ] **Step 4: Implement the approved three-level statistics UI**

Build:

1. overview with completed sessions, saved attempts, recent sessions, and fingerprint entries only;
2. exact-fingerprint trend with sample threshold and no cross-config summary;
3. confusion matrix and session detail with included/excluded counts.

Render charts as accessible SVG and a text/table alternative. Do not add a chart dependency.

- [ ] **Step 5: Run GREEN and full checks**

Run:

```bash
npm test -- src/statistics src/ui/StatisticsScreen.test.tsx
npm run check
```

Expected: all pass. Record `Task 5 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/statistics src/storage src/ui/StatisticsScreen* docs/verification/gate-2.md
git commit -m "feat: add exact-configuration training statistics"
```

### Task 6: Export Local Data and Report Persistence Risk

**Files:**
- Create: `src/storage/export.test.ts`
- Create: `src/storage/export.ts`
- Create: `src/storage/persistence.test.ts`
- Create: `src/storage/persistence.ts`
- Modify: `src/ui/SettingsScreen.test.tsx`
- Modify: `src/ui/SettingsScreen.tsx`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: all sessions and attempts from GoldenEarDb.
- Produces: `buildExportV1()`, `downloadExport()`, and `requestPersistentStorage()`.

- [ ] **Step 1: Write failing export and persistence tests**

```ts
it("exports versioned raw sessions and attempts", () => {
  const exported = buildExportV1({ appVersion: "1.0.0", now: () => 123, sessions, attempts });
  expect(exported).toEqual({
    exportSchemaVersion: 1,
    appVersion: "1.0.0",
    exportedAt: 123,
    sessions,
    attempts,
  });
});

it("uses the normative timestamped filename", () => {
  expect(exportFilename(new Date("2026-11-02T08:20:30Z")))
    .toBe("golden-ear-export-20261102-162030.json");
});
```

Set the filename test timezone explicitly to Asia/Shanghai. Test download failure, unsupported StorageManager methods, `persist()` false, and clear user-facing risk states.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/storage/export.test.ts src/storage/persistence.test.ts src/ui/SettingsScreen.test.tsx`

Expected: FAIL because export and persistence APIs do not exist. Record `Task 6 RED`.

- [ ] **Step 3: Implement export-only JSON and persistence status**

Expose:

```ts
export function buildExportV1(input: {
  appVersion: string;
  now: () => number;
  sessions: readonly SessionV1[];
  attempts: readonly AttemptV1[];
}): GoldenEarExportV1;

export async function downloadExport(
  data: GoldenEarExportV1,
  deps?: { createObjectURL: typeof URL.createObjectURL; revokeObjectURL: typeof URL.revokeObjectURL },
): Promise<void>;

export async function requestPersistentStorage(): Promise<
  "granted" | "not-granted" | "unsupported"
>;
```

Settings must never imply that exported JSON can be imported. A failed serialization or download displays a retryable error.

- [ ] **Step 4: Run GREEN and full checks**

Run:

```bash
npm test -- src/storage/export.test.ts src/storage/persistence.test.ts src/ui/SettingsScreen.test.tsx
npm run check
```

Expected: all pass. Record `Task 6 GREEN`.

- [ ] **Step 5: Commit**

```bash
git add src/storage src/ui/SettingsScreen* docs/verification/gate-2.md
git commit -m "feat: export local training history"
```

### Task 7: Validate Asset Quality and Complete Offline/Update Behavior

**Files:**
- Create: `src/audio/asset-quality.test.ts`
- Create: `src/audio/asset-quality.ts`
- Create: `scripts/analyze-assets.mjs`
- Create: `src/pwa/update-controller.test.ts`
- Create: `src/pwa/update-controller.ts`
- Create: `e2e/asset-quality.spec.ts`
- Create: `e2e/offline.spec.ts`
- Modify: `vite.config.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: approved manifests, decoded AudioBuffers, Vite PWA registration, and active-session state.
- Produces: a machine-readable quality report, offline guarantees, and deferred-update behavior.

- [ ] **Step 1: Write failing signal-analysis tests against generated reference waves**

Generate in-memory reference buffers and assert:

```ts
it("estimates A4 within one cent", () => {
  expect(estimateFundamentalHz(sineBuffer(440))).toBeCloseTo(440, 1);
});

it("reports cents error against the expected MIDI frequency", () => {
  expect(centsError(445, 440)).toBeCloseTo(19.56, 1);
});

it("reports a -6 dBFS sine peak", () => {
  expect(peakDbfs(sineBuffer(440, 0.501187))).toBeCloseTo(-6, 1);
});
```

Resample analysis input to 48 kHz before loudness measurement. Add BS.1770 tests using these normative 48 kHz biquad coefficients:

```ts
const PRE_FILTER = {
  b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
  a: [1, -1.69065929318241, 0.73248077421585],
};
const RLB_HIGH_PASS = {
  b: [1, -2, 1],
  a: [1, -1.99004745483398, 0.99007225036621],
};
```

Tests must cover 400 ms blocks with 100 ms steps, absolute gate at -70 LKFS, relative gate at -10 LU, silence returning `-Infinity`, doubling amplitude changing the result by `6.0206 ± 0.05 LU`, and a three-second 1 kHz sine at peak amplitude 0.1 measuring `-23.0 ± 0.3 LUFS`. Cite ITU-R BS.1770-5 in the test comment.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- src/audio/asset-quality.test.ts src/pwa/update-controller.test.ts`

Expected: FAIL because analysis and update modules do not exist. Record `Task 7 RED`.

- [ ] **Step 3: Implement quality analysis and the asset report**

Expose:

```ts
export function estimateFundamentalHz(buffer: AudioBuffer, stableWindow: { start: number; end: number }): number;
export function centsError(actualHz: number, expectedHz: number): number;
export function peakDbfs(buffer: AudioBuffer): number;
export function integratedLoudnessBs1770(buffer: AudioBuffer): number;
```

Use normalized autocorrelation for fundamental estimation. Use the actual rendered two-second gain/envelope output for peak and loudness. `scripts/analyze-assets.mjs` launches Playwright Chromium, decodes and OfflineAudioContext-renders every playable MIDI note, and writes `docs/verification/asset-quality.json`. It exits nonzero when pitch exceeds 5 cents, peak exceeds -1 dBFS, a root is more than 3 semitones away, decode/checksum fails, or an instrument exceeds the 3 LU target.

- [ ] **Step 4: Implement deferred PWA updates and offline tests**

`update-controller.ts` exposes update availability but does not activate a waiting worker while a session is active. When the session ends, the user can apply the update and reload. Offline Playwright tests must warm each instrument online, switch the context offline, reload, answer, persist, and reopen. An instrument never loaded online must be disabled before session start.

- [ ] **Step 5: Run GREEN, quality, offline, and build checks**

Run:

```bash
npm test -- src/audio/asset-quality.test.ts src/pwa/update-controller.test.ts
npm run build
node scripts/analyze-assets.mjs
npx playwright test e2e/asset-quality.spec.ts e2e/offline.spec.ts
```

Expected: all commands exit 0 and `asset-quality.json` lists every playable note. Record `Task 7 GREEN`.

- [ ] **Step 6: Commit**

```bash
git add src/audio src/pwa scripts e2e vite.config.ts docs/verification
git commit -m "test: enforce audio quality and offline contracts"
```

### Task 8: Run Complete MVP Browser and Regression Acceptance

**Files:**
- Create: `e2e/full-mvp.spec.ts`
- Modify: `playwright.config.ts`
- Modify: `docs/verification/gate-2.md`

**Interfaces:**
- Consumes: the complete MVP.
- Produces: browser-level evidence for every deterministic feature.

- [ ] **Step 1: Write failing full-MVP browser scenarios**

Cover:

```ts
test("records an interval confusion in the correct matrix cell", async ({ page }) => {
  await page.goto("/?seed=interval-m3");
  await page.getByRole("button", { name: "音程" }).click();
  await selectOnly(page, ["小三度", "大三度"]);
  await page.getByRole("button", { name: "开始训练" }).click();
  await page.getByRole("button", { name: "大三度" }).click();
  await page.getByRole("button", { name: "统计" }).click();
  await expect(page.getByRole("cell", { name: "正确小三度，回答大三度，1次" })).toBeVisible();
});
```

Also cover all manual config fields, each instrument, scale-degree error feedback, interval adjustment feedback, 20-attempt trend threshold, replay group statistics, incomplete session detail, IndexedDB write failure, JSON download in Chromium and WebKit, update deferral, and no cross-fingerprint accuracy.

- [ ] **Step 2: Run E2E and verify RED**

Run: `npx playwright test e2e/full-mvp.spec.ts`

Expected: at least one new scenario fails for an unmet accessible behavior. Record `Task 8 RED`.

- [ ] **Step 3: Make only the missing user-visible behavior pass**

Fix production code, accessible names, or deterministic dependency injection. Do not weaken assertions, add random sleeps, or expose test-only music behavior.

- [ ] **Step 4: Run the complete automated suite**

Run:

```bash
npm run lint
npm test
npm run test:coverage
npm run build
npm run e2e
node scripts/analyze-assets.mjs
git diff --check
```

Expected: every command exits 0 with no unhandled console errors. Coverage output is reviewed for untested behaviors but has no percentage gate. Record `Task 8 GREEN`.

- [ ] **Step 5: Commit**

```bash
git add e2e playwright.config.ts src docs/verification/gate-2.md
git commit -m "test: cover the complete Golden Ear MVP"
```

### Task 9: Complete the iPhone Matrix and Prepare CloudBase Staging

**Files:**
- Modify: `docs/verification/gate-2.md`
- Create: `docs/verification/gate-2-device-matrix.md`
- Create: `docs/deployment/cloudbase.md`

**Interfaces:**
- Consumes: a clean production build and all automated evidence.
- Produces: Human Gate 2 evidence and a static deployment artifact; no production mutation.

- [ ] **Step 1: Produce an immutable candidate build**

Run:

```bash
npm ci
npm run check
npm run e2e
npm run build
shasum -a 256 dist/index.html dist/manifest.webmanifest dist/sw.js
```

Record commit SHA, Node/npm versions, dependency lock hash, and output checksums in `gate-2.md`.

- [ ] **Step 2: Execute the full real-device matrix**

On iOS 17 and the latest generally available iOS, in both Safari and installed PWA, record:

- audio unlock, background, lock screen, external audio interruption, headphone/Bluetooth route change;
- rapid replay and advance-during-feedback cancellation;
- online warm then offline launch, answer, persistence, and reopen for piano;
- JSON export download;
- persistent-storage status and failure-risk copy;
- piano lowest, center, and highest representative notes on speaker and headphones.

- [ ] **Step 3: Write the exact CloudBase runbook without deploying**

`docs/deployment/cloudbase.md` must record:

1. the user-approved CloudBase environment ID;
2. authenticated CLI or console method chosen by the user;
3. source commit and `dist` checksums;
4. HTTPS/default-domain URL expectation;
5. cache-control rules for `index.html`, hashed assets, manifests, and service worker;
6. smoke checks for app open, PWA install, audio, persistence, offline reload, and export;
7. rollback to the prior immutable artifact.

Do not place credentials in Git. If the environment ID or deployment authority is missing, stop at Human Gate 2.

- [ ] **Step 4: Commit the candidate evidence**

```bash
git add docs/verification docs/deployment
git commit -m "docs: prepare Golden Ear production acceptance"
```

- [ ] **Step 5: Hard STOP at Human Gate 2**

Present the candidate build, automated suite, asset-quality report, device matrix, dependency baseline, and deployment runbook. Do not deploy until the user explicitly approves production deployment.

### Task 10: Deploy the Approved Immutable Build and Verify Production

**Files:**
- Modify: `docs/verification/gate-2.md`
- Modify: `docs/deployment/cloudbase.md`

**Interfaces:**
- Consumes: explicit Human Gate 2 approval and the exact candidate `dist` artifact.
- Produces: the production URL, deployment record, and post-deployment verification.

- [ ] **Step 1: Confirm deployment authority and artifact identity**

Verify the current `dist` checksums equal those approved at Gate 2. If they differ, rebuild, rerun Gate 2 checks, and request approval again.

- [ ] **Step 2: Deploy only through the approved CloudBase method**

Use the exact environment ID and authenticated method recorded in `docs/deployment/cloudbase.md`. Deployment is an external state change; execute it only after the user's explicit Gate 2 approval. Do not create a new environment, domain, billing resource, or credential automatically.

- [ ] **Step 3: Run production smoke checks**

From the production HTTPS URL verify:

- app shell and manifest return 200;
- service worker registers without console errors;
- piano plays after a user gesture;
- one answer persists after reload;
- warmed app reopens offline;
- JSON export downloads;
- no asset or license file returns 404.

- [ ] **Step 4: Record and commit the delivery**

Record production URL, timestamp, deployed commit, artifact checksums, smoke results, and rollback artifact in both documents.

```bash
git add docs/verification/gate-2.md docs/deployment/cloudbase.md
git commit -m "docs: record Golden Ear MVP delivery"
```
