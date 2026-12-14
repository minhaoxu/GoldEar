# GoldEar Bundled Piano Demo V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace seven 9-second remote-cache WAV files with seven deterministic 1.5-second mono PCM `piano-demo-v2` assets that are bundled into both PWA and native WeChat builds while preserving C3–C6 coverage and all training behavior.

**Architecture:** Commit one canonical v2 asset set under `packages/audio-assets`, generate app-specific copies before each build, and keep those copies ignored. Update the shared manifest/config fingerprint to v2 and run the Mini Program in bundle-only mode; retain separate files rather than an audio sprite.

**Tech Stack:** Node 22.23.1 built-ins, 44.1 kHz 16-bit PCM WAV, TypeScript 6.0.3, Vite 8.3.5, Vitest 5.0.5, Playwright 1.64.1, native WeChat WebAudioContext.

## Global Constraints

- Work only in `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity` on `worktree-wechat-mini-parity`.
- Treat `62dfa0e55297de80dd21b72ebd653997f8283e33` as the approved pre-v2 implementation head.
- Keep exactly seven independent roots at MIDI `48, 54, 60, 66, 72, 78, 84`; playable range remains 48–84 and max shift remains ±3 semitones.
- V2 output is exactly 1.500 seconds, 66,150 frames, mono, 44.1 kHz, 16-bit signed PCM WAV.
- Downmix is exactly `round((left + right) / 2)` with int16 clamping; normalize the 0.200–1.200 second stable window to -20 dBFS, then apply a deterministic 5 ms look-ahead / 50 ms linear-release limiter with a full-file -1 dBFS ceiling; no resampling, lossy encoding, or sprite packing.
- Canonical assets are the only tracked v2 binary copies. Generated PWA and WeChat copies are ignored and byte-identical.
- Normal builds never read `/Users/simon/playground/GoldEar/resource/`; conversion authoring may read approved v1 bytes only from explicit source paths.
- Delete the seven tracked v1 PWA public files only after canonical v2 and generated-copy verification pass.
- PWA and WeChat switch to `piano-demo-v2` together; raw v1 training history remains readable.
- Default WeChat runtime must not require HTTPS, `wx.downloadFile`, a legal download domain, or online warm-up.
- Final canonical audio total must be below 950,000 bytes; final WeChat main package must be below 1,250,000 bytes.
- Raw root pitch must be within ±10 cents; manifest tuning correction must leave every target MIDI 48–84 within 0.5 cents; stable RMS must be -20 dBFS ±0.25 dB, full-file peak ≤ -1 dBFS, and saturated sample count must be zero.
- Do not deploy PWA, upload a Mini Program, merge, push, or alter `master`.
- Keep audio-quality/device acceptance PENDING without real listening evidence.
- Every behavior change follows RED, observed failure, GREEN, focused verification, relevant full verification, and commit.

---

### Task 1: Build a Deterministic PCM Conversion Library and Canonical V2 Assets

**Files:**
- Create: `scripts/lib/wav-pcm.mjs`
- Create: `scripts/lib/audio-analysis.mjs`
- Create: `scripts/generate-piano-demo-v2.mjs`
- Create: `packages/parity-tests/src/wav-pcm.test.ts`
- Create: `packages/parity-tests/src/bundled-audio-v2.test.ts`
- Create: `packages/audio-assets/piano-demo-v2/tone-28.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-34.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-40.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-46.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-52.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-58.wav`
- Create: `packages/audio-assets/piano-demo-v2/tone-64.wav`

**Interfaces:**
- Consumes: seven approved v1 stereo PCM files and their locked SHA-256 values.
- Produces: `readPcm16Wav(bytes)`, `convertStereoPcm16ToMonoWav(bytes, frameCount)`, `estimateFundamentalHz(samples, sampleRate)`, deterministic normalization/limiter metrics, and seven canonical deterministic v2 files.

- [x] **Step 1: Write the failing PCM conversion test**

`packages/parity-tests/src/wav-pcm.test.ts` constructs a minimal stereo 16-bit WAV and fixed sine waves in memory, imports the missing conversion/analysis functions, and asserts mono header fields, arithmetic-average samples, source rejection, no mutation, RMS/peak math, and pitch estimation within 0.5 cents.

```ts
const converted = convertStereoPcm16ToMonoWav(source, 3);
const info = readPcm16Wav(converted);
expect(info).toMatchObject({ channels: 1, sampleRate: 44100, bitsPerSample: 16, frameCount: 3 });
expect(Array.from(info.samples)).toEqual([1500, -1500, 0]);
```

- [x] **Step 2: Run RED**

Run: `npm run test --workspace @goldear/parity-tests -- src/wav-pcm.test.ts`

Expected: FAIL because `scripts/lib/wav-pcm.mjs` does not exist.

- [x] **Step 3: Implement strict WAV parsing and conversion**

Implement RIFF/WAVE chunk scanning rather than assuming the data chunk always begins at byte 44. Accept only PCM format 1, stereo, 44.1 kHz, 16-bit source. Add deterministic RMS/peak measurement, gain application, look-ahead peak limiting and YIN/CMND pitch estimation; write a standard mono PCM header and exactly `frameCount` samples.

- [x] **Step 4: Implement the v1-to-v2 authoring script**

The script accepts `--source-dir` and `--output-dir`, verifies the seven v1 hashes, converts exactly 66,150 frames, normalizes the stable window, applies the locked full-file limiter, measures root `tuningCents`, writes the seven exact filenames, and logs source/v2 hashes, format, frequency, cents, RMS, full-file peak, gain and saturated sample count.

- [x] **Step 5: Generate canonical assets and write asset assertions**

Run the authoring script against `apps/pwa/public/audio/piano-demo`. `bundled-audio-v2.test.ts` checks seven literal files, exact WAV format, 132,344 bytes each, 1.500 seconds, total below 950,000 bytes, and deterministic hashes locked in the test.

```bash
node scripts/generate-piano-demo-v2.mjs --source-dir apps/pwa/public/audio/piano-demo --output-dir packages/audio-assets/piano-demo-v2
npm run test --workspace @goldear/parity-tests -- src/wav-pcm.test.ts src/bundled-audio-v2.test.ts
```

Expected: both files pass; seven outputs total 926,408 bytes.

- [x] **Step 6: Commit canonical asset generation**

```bash
git add scripts/lib/wav-pcm.mjs scripts/generate-piano-demo-v2.mjs packages/parity-tests/src/wav-pcm.test.ts packages/parity-tests/src/bundled-audio-v2.test.ts packages/audio-assets/piano-demo-v2
git commit -m "feat: generate compact piano demo v2 assets"
```

---

### Task 2: Generate Byte-Identical PWA and WeChat Asset Copies

**Files:**
- Create: `scripts/prepare-audio-assets.mjs`
- Modify: `.gitignore`
- Modify: `package.json`
- Modify: `apps/pwa/package.json`
- Modify: `scripts/build-wechat-core.mjs`
- Modify: `scripts/audit-wechat-package.mjs`
- Modify: `packages/parity-tests/src/bundled-audio-v2.test.ts`
- Modify: `packages/parity-tests/src/artifact-boundary.test.ts`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-28.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-34.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-40.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-46.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-52.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-58.wav`
- Generated: `apps/pwa/public/audio/piano-demo-v2/tone-64.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-28.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-34.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-40.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-46.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-52.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-58.wav`
- Generated: `apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/tone-64.wav`

**Interfaces:**
- Consumes: canonical v2 files.
- Produces: idempotent generated copies before all app builds and an audit that permits exactly seven v2 WAVs.

- [x] **Step 1: Extend the asset test to require generated copies**

For every canonical filename, assert PWA and WeChat generated bytes deep-equal canonical bytes. V1 tracked files remain untouched until Task 3 so this intermediate build stays compatible.

- [x] **Step 2: Run RED**

Run: `npm run test --workspace @goldear/parity-tests -- src/bundled-audio-v2.test.ts`

Expected: FAIL because generated v2 directories do not exist.

- [x] **Step 3: Implement safe preparation**

`prepare-audio-assets.mjs` validates canonical files, resolves two exact output directories under the repository, removes only those exact output directories, recreates them, copies seven literal files, and byte-verifies each copy. It never reads or deletes `resource/`, arbitrary `public/`, or the Mini Program root.

- [x] **Step 4: Integrate every build entry**

Add root `prepare:audio`; add PWA `predev`, `prebuild`, and `prepreview`; prepend preparation to root `build:wechat`. Ensure Playwright build inherits `prebuild`. Ignore only the two generated v2 directories.

- [x] **Step 5: Update package and artifact audits**

Change the Mini Program audit from “zero WAV” to “exact seven approved v2 WAV paths”, verify total WAV bytes below 950,000, and keep main package below 1,250,000. Artifact parity byte-verifies all three copies.

- [x] **Step 6: Verify and commit build integration**

```bash
npm run prepare:audio
npm run test --workspace @goldear/parity-tests -- src/bundled-audio-v2.test.ts src/artifact-boundary.test.ts
npm run build:pwa
npm run build:wechat
node scripts/audit-wechat-package.mjs
```

Expected: copies match; both builds pass; Mini Program has exactly seven WAVs and remains below 1,250,000 bytes.

```bash
git add .gitignore package.json apps/pwa/package.json scripts/prepare-audio-assets.mjs scripts/build-wechat-core.mjs scripts/audit-wechat-package.mjs packages/parity-tests/src/bundled-audio-v2.test.ts packages/parity-tests/src/artifact-boundary.test.ts
git commit -m "build: prepare shared bundled audio assets"
```

---

### Task 3: Migrate the Shared Manifest, Configs, and PWA to V2

**Files:**
- Modify: `scripts/generate-piano-demo-manifest.mjs`
- Modify: `packages/core/src/audio/piano-demo-manifest.ts`
- Modify: `packages/core/src/audio/piano-demo-manifest.test.ts`
- Modify: `packages/core/src/features/scale-degree/model.ts`
- Modify: `packages/core/src/features/scale-degree/hints.ts`
- Modify: `packages/core/src/features/interval/model.ts`
- Modify: `packages/core/src/features/interval/audio-plans.ts`
- Modify: `packages/core/src/features/interval/feedback.ts`
- Modify: `apps/pwa/vite.config.ts`
- Modify: `apps/pwa/src/storage/preferences.ts`
- Modify: `apps/pwa/e2e/gate-1.spec.ts`
- Modify: every exact v1 literal in core, PWA, WeChat and parity test/fixture files found by `rg -l 'piano-demo-v1|/audio/piano-demo/' apps packages scripts`
- Delete: `apps/pwa/public/audio/piano-demo/tone-28.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-34.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-40.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-46.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-52.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-58.wav`
- Delete: `apps/pwa/public/audio/piano-demo/tone-64.wav`

**Interfaces:**
- Consumes: prepared v2 copies and hashes.
- Produces: `PIANO_DEMO_MANIFEST.assetVersion === "piano-demo-v2"`, v2 config literals/fingerprints, and no active v1 path.

- [x] **Step 1: Change manifest tests to the seven generated v2 hashes and paths**

Update exact expectations to `/audio/piano-demo-v2/tone-*.wav`, v2 assetVersion, mono metadata tests, locked v2 hashes and per-root `tuningCents` from Task 1.

- [x] **Step 2: Run RED**

Run: `npm run test --workspace @goldear/core -- src/audio/piano-demo-manifest.test.ts`

Expected: FAIL because the manifest is still v1.

- [x] **Step 3: Generate the v2 manifest from canonical assets**

Update the generator to read `packages/audio-assets/piano-demo-v2`, analyze tuning, and write v2 paths/version/hash/tuningCents. Export one shared `PIANO_DEMO_ASSET_VERSION` literal.

- [x] **Step 4: Migrate all exact config and test literals**

Use a bounded mechanical rewrite under `apps`, `packages`, and `scripts`, then inspect every diff. Update both engines to apply per-root tuning correction, test exact playbackRate, recompute parity fingerprint hashes, and update PWA E2E paths.

- [x] **Step 5: Delete only the seven tracked v1 public files**

Use exact `git rm` paths listed above. Verify `find apps/pwa/public/audio -type f` contains only generated ignored v2 files after preparation and `git ls-files` contains no v1 WAV.

- [x] **Step 6: Verify and commit v2 contract migration**

```bash
npm run check:core
npm run check:pwa
npm run test:parity
npm run e2e
rg -n 'piano-demo-v1|/audio/piano-demo/' apps packages scripts
```

Expected: all gates pass; search has no active v1 literals; PWA E2E remains 13 passed / 1 approved skip.

```bash
git add apps packages scripts package.json
git commit -m "feat: migrate training audio to piano demo v2"
```

---

### Task 4: Make WeChat Audio Bundle-Only

**Files:**
- Modify: `apps/wechat-mini/miniprogram/platform/audio/sample-cache.ts`
- Modify: `apps/wechat-mini/miniprogram/runtime/services.ts`
- Modify: `apps/wechat-mini/miniprogram/config/runtime.ts`
- Modify: `apps/wechat-mini/miniprogram/types/wx.d.ts`
- Modify: `apps/wechat-mini/tests/sample-cache.test.ts`
- Modify: `apps/wechat-mini/tests/native-pages.test.ts`
- Modify: `apps/wechat-mini/tests/project-config.test.ts`
- Modify: `docs/verification/wechat-mini-program.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: package-relative bundled path `assets/audio/piano-demo-v2`.
- Produces: `createWechatSampleCache` bundled mode, no production base URL/download dependency, and `status()` reporting 7/7 bundled roots.

- [x] **Step 1: Add failing bundle-only cache tests**

Tests make user-cache reads fail, make bundled-path reads return valid bytes, and make network download throw if called. Assert `load()` succeeds with the bundled path, `status()` returns seven verified roots for the production manifest, and corrupt bundled bytes reject without network fallback.

- [x] **Step 2: Run RED**

Run: `npm run test --workspace @goldear/wechat-mini -- tests/sample-cache.test.ts`

Expected: FAIL because baseUrl is required and package paths are not tried.

- [x] **Step 3: Implement explicit bundled mode**

Add `bundledBasePath` and optional `baseUrl`. In bundle-only production mode: read and hash the package path; do not write `USER_DATA_PATH`; do not invoke download; report package bytes in status. Preserve the remote adapter tests as isolated optional capability tests.

- [x] **Step 4: Switch production services to bundled mode**

Remove `PIANO_DEMO_BASE_URL` from runtime config and service construction. Pass `bundledBasePath: "assets/audio/piano-demo-v2"`; retain file-system read only. Remove unused `wx.downloadFile` from the production ambient API only if no isolated adapter needs it.

- [x] **Step 5: Update docs and external gates**

Remove legal download domain from current required gates, state that v2 is first-launch offline, and keep DevTools/AppID/licensing/iPhone listening PENDING. Do not rewrite historical v1 deployment evidence.

- [x] **Step 6: Verify and commit bundle-only runtime**

```bash
npm run check:wechat
npm run test:parity
node scripts/audit-wechat-package.mjs
```

Expected: all pass; package reports seven WAVs and <1,250,000 bytes; tests prove no production download call.

```bash
git add apps/wechat-mini README.md docs/verification/wechat-mini-program.md
git commit -m "feat: load WeChat piano samples from package"
```

---

### Task 5: Final Verification, Review, and Evidence

**Files:**
- Modify: `README.md`
- Modify: `docs/verification/wechat-mini-program.md`
- Modify: `docs/superpowers/plans/2026-12-14-bundled-audio-v2.md` checkbox state
- Create: `.superpowers/sdd/bundled-audio-v2-final-review.md`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: reviewer-ready isolated branch with fresh v2 evidence and accurate external PENDING gates.

- [x] **Step 1: Run an independent code review**

Review the pre-v2 base through current HEAD against `docs/superpowers/specs/2026-12-14-bundled-audio-v2-design.md`. Fix every Critical and Important issue with RED/GREEN tests.

- [x] **Step 2: Run fresh verification from locked dependencies**

```bash
npm ci --cache /private/tmp/goldear-npm-cache
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check 62dfa0e..HEAD
```

Expected: core/PWA/WeChat/parity lint, tests, typechecks and builds pass; PWA E2E is 13 passed / 1 approved skip; Mini Program has seven v2 WAVs and stays below 1,250,000 bytes.

- [x] **Step 3: Audit exact asset and repository boundaries**

Verify canonical/PWA/WeChat byte equality, no tracked generated duplicates, no v1 WAV, no `resource/`, private config or credential, and no CloudBase deployment mutation.

- [x] **Step 4: Record fresh evidence and listening PENDING gate**

Record exact v2 hashes, bytes, package size, test counts, review disposition and remaining DevTools/AppID/licensing/iPhone listening checks. Never claim mono audio quality without device evidence.

- [x] **Step 5: Commit review evidence and keep isolation**

```bash
git add README.md docs/verification/wechat-mini-program.md docs/superpowers/plans/2026-12-14-bundled-audio-v2.md
git add -f .superpowers/sdd/bundled-audio-v2-final-review.md
git commit -m "docs: record bundled audio v2 verification"
```

Keep branch `worktree-wechat-mini-parity` and its worktree. Do not merge, push, deploy, publish, or call `exit_worktree` without an explicit user request.
