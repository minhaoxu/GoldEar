# GoldEar WeChat Mini Program Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the current React PWA while organizing the repository and delivering a native WeChat Mini Program with the same implemented training, persistence, statistics, offline-warm, update, and acceptance behavior.

**Architecture:** Convert the repository to npm workspaces with `apps/pwa`, `apps/wechat-mini`, `packages/core`, and `packages/parity-tests`. Pure music, exercise, session-controller, fingerprint, and statistics behavior lives in `@goldear/core`; React/browser and WXML/WeChat code implement the same ports for audio, storage, lifecycle, preferences, and updates.

**Tech Stack:** Node 22.23.1, npm 10.9.8, TypeScript 6.0.3, React 19.3.1, Vite 8.3.5, Vitest 5.0.5, Playwright 1.64.1, native WeChat Mini Program WXML/WXSS/TypeScript, WeChat base library >= 2.19.0.

## Global Constraints

- Work only on branch `worktree-wechat-mini-parity` inside `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`; do not modify or merge `master`.
- Treat commit `83108604949fcf04710bd33b8a15d7969aeefbd7` as the immutable PWA behavior baseline.
- Preserve the current Chinese copy, route `/`, data schemas, seven exact WAV bytes, PWA manifest behavior, Service Worker behavior, and the approved WebKit offline skip.
- Keep `/Users/simon/playground/GoldEar/resource/` untracked and outside every package, build artifact, commit, and upload.
- Use native WXML/WXSS/TypeScript; do not add Taro, uni-app, React Mini Program renderers, cloud login, data sync, sharing, export, or new exercises.
- Keep the Mini Program main package and every subpackage below 2 MiB; do not package the seven approximately 1.5 MiB WAV files.
- Use `wx.createWebAudioContext`; reject base libraries older than 2.19.0 with a visible compatibility message.
- Use `touristappid` in committed configuration; never commit a real AppID private config, AppSecret, upload key, CloudBase credential, or device cache.
- Do not redeploy the existing CloudBase PWA during this implementation.
- Record registered AppID, download-domain configuration, public sample licensing, and iPhone WeChat checks as external PENDING gates when unavailable; continue all other work.
- Add dependencies only when the platform cannot provide the capability; pin every added dependency exactly.
- Every task follows RED, GREEN, focused verification, full relevant verification, and an explicit commit.

## Locked File Map

```text
apps/pwa/                         React UI and browser adapters
apps/wechat-mini/miniprogram/     Native WeChat application source
apps/wechat-mini/tests/           WeChat adapter and view-model tests
packages/core/src/                Platform-independent source of truth
packages/parity-tests/fixtures/   Deterministic cross-platform vectors
packages/parity-tests/src/        Parity assertions and package audits
scripts/                          Workspace and generated-core tooling
docs/verification/                PWA and WeChat evidence
```

---

### Task 1: Establish the Workspace and Move the PWA Without Behavioral Changes

**Files:**
- Create: `scripts/verify-workspace-layout.mjs`
- Create: `apps/wechat-mini/README.md`
- Create: `apps/pwa/package.json`
- Create: `apps/pwa/tsconfig.json`
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/parity-tests/package.json`
- Create: `packages/parity-tests/tsconfig.json`
- Create: `packages/parity-tests/src/workspace-layout.test.ts`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `eslint.config.js`
- Modify: `tsconfig.json`
- Move: `src` -> `apps/pwa/src`
- Move: `public` -> `apps/pwa/public`
- Move: `e2e` -> `apps/pwa/e2e`
- Move: `index.html` -> `apps/pwa/index.html`
- Move: `vite.config.ts` -> `apps/pwa/vite.config.ts`
- Move: `playwright.config.ts` -> `apps/pwa/playwright.config.ts`
- Move: `tsconfig.app.json` -> `apps/pwa/tsconfig.app.json`
- Move: `tsconfig.node.json` -> `apps/pwa/tsconfig.node.json`
- Move: `scripts/generate-demo-piano-subset.mjs` -> `apps/pwa/scripts/generate-demo-piano-subset.mjs`
- Move: `scripts/generate-icons.mjs` -> `apps/pwa/scripts/generate-icons.mjs`
- Move: `scripts/playwright-webkit-compat.mjs` -> `apps/pwa/scripts/playwright-webkit-compat.mjs`
- Move: `scripts/playwright-webkit-preload.mjs` -> `apps/pwa/scripts/playwright-webkit-preload.mjs`
- Move: `scripts/run-playwright.mjs` -> `apps/pwa/scripts/run-playwright.mjs`

**Interfaces:**
- Consumes: the baseline root PWA scripts and file layout.
- Produces: root commands `dev`, `build`, `check`, `e2e`, `check:pwa`, and npm workspaces named `@goldear/pwa`, `@goldear/core`, and `@goldear/parity-tests`.

- [x] **Step 1: Write the failing workspace-layout test**

Create `packages/parity-tests/src/workspace-layout.test.ts`:

```ts
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../..");

describe("workspace layout", () => {
  it("keeps PWA, Mini Program, core, and parity packages separate", async () => {
    const required = [
      "apps/pwa/src/main.tsx",
      "apps/pwa/public/audio/piano-demo/tone-28.wav",
      "apps/wechat-mini",
      "packages/core/src/index.ts",
      "packages/parity-tests/src/workspace-layout.test.ts",
    ];
    await expect(Promise.all(required.map((path) => access(resolve(root, path))))).resolves.toBeDefined();
  });
});
```

- [x] **Step 2: Run the test to verify RED**

Run: `npx vitest run packages/parity-tests/src/workspace-layout.test.ts`

Expected: FAIL because `apps/pwa/src/main.tsx` and `apps/wechat-mini` do not exist.

- [x] **Step 3: Move the PWA and create workspace manifests**

Use exact `git mv` commands for every Move path above. Set root `package.json` scripts to:

```json
{
  "dev": "npm run dev --workspace @goldear/pwa",
  "build": "npm run build:pwa",
  "build:pwa": "npm run build --workspace @goldear/pwa",
  "check:pwa": "npm run check --workspace @goldear/pwa",
  "check:core": "vitest run packages/core/src",
  "test:parity": "vitest run packages/parity-tests/src",
  "check": "npm run check:core && npm run check:pwa && npm run test:parity",
  "e2e": "npm run e2e --workspace @goldear/pwa"
}
```

Set `apps/pwa/package.json` name to `@goldear/pwa`, keep the exact locked React/idb/Vite/Vitest/Playwright dependency versions, and make all app scripts relative to `apps/pwa`. Change Playwright `webServer.cwd` and Vite public/build paths only as required by the new app root; public URLs remain rooted at `/`. Create `apps/wechat-mini/README.md` stating that Task 4 installs the native project in this reserved workspace boundary; it must not contain executable placeholder code.

- [x] **Step 4: Add the deterministic layout verifier**

Create `scripts/verify-workspace-layout.mjs` with exact protected-boundary assertions:

```js
import { access, readdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const required = ["apps/pwa", "apps/wechat-mini", "packages/core", "packages/parity-tests", "docs"];
await Promise.all(required.map((path) => access(resolve(root, path))));
const pwaEntries = await readdir(resolve(root, "apps/pwa"));
if (!pwaEntries.includes("src") || !pwaEntries.includes("public")) throw new Error("pwa-layout-incomplete");
for (const forbidden of ["apps/pwa/resource", "apps/wechat-mini/resource", "packages/core/resource"]) {
  try {
    await access(resolve(root, forbidden));
    throw new Error(`protected-resource-copied:${forbidden}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("protected-resource-copied:")) throw error;
  }
}
console.log("PASS workspace layout and resource boundary");
```

- [x] **Step 5: Refresh the lockfile and verify GREEN**

Run:

```bash
npm install --package-lock-only --cache /private/tmp/goldear-npm-cache
node scripts/verify-workspace-layout.mjs
npm run check:pwa
npm run e2e
```

Expected: layout PASS; PWA 344 tests pass; Vite/PWA build passes with 14 precache entries; Playwright reports 13 passed and the same one WebKit offline skip.

- [x] **Step 6: Commit the workspace migration**

```bash
git add package.json package-lock.json eslint.config.js tsconfig.json scripts/verify-workspace-layout.mjs apps/pwa packages/core packages/parity-tests
git commit -m "refactor: organize GoldEar workspaces"
```

---

### Task 2: Extract the Platform-Independent Core

**Files:**
- Move: `apps/pwa/src/audio/types.ts` -> `packages/core/src/audio/types.ts`
- Move: `apps/pwa/src/domain/music.ts` -> `packages/core/src/domain/music.ts`
- Move: `apps/pwa/src/domain/music.test.ts` -> `packages/core/src/domain/music.test.ts`
- Move: `apps/pwa/src/domain/shuffle-bag.ts` -> `packages/core/src/domain/shuffle-bag.ts`
- Move: `apps/pwa/src/domain/shuffle-bag.test.ts` -> `packages/core/src/domain/shuffle-bag.test.ts`
- Move: `apps/pwa/src/features/interval/audio-plans.ts` -> `packages/core/src/features/interval/audio-plans.ts`
- Move: `apps/pwa/src/features/interval/audio-plans.test.ts` -> `packages/core/src/features/interval/audio-plans.test.ts`
- Move: `apps/pwa/src/features/interval/exercise.ts` -> `packages/core/src/features/interval/exercise.ts`
- Move: `apps/pwa/src/features/interval/exercise.test.ts` -> `packages/core/src/features/interval/exercise.test.ts`
- Move: `apps/pwa/src/features/interval/feedback.ts` -> `packages/core/src/features/interval/feedback.ts`
- Move: `apps/pwa/src/features/interval/feedback.test.ts` -> `packages/core/src/features/interval/feedback.test.ts`
- Move: `apps/pwa/src/features/interval/model.ts` -> `packages/core/src/features/interval/model.ts`
- Move: `apps/pwa/src/features/interval/model.test.ts` -> `packages/core/src/features/interval/model.test.ts`
- Move: `apps/pwa/src/features/scale-degree/exercise.ts` -> `packages/core/src/features/scale-degree/exercise.ts`
- Move: `apps/pwa/src/features/scale-degree/exercise.test.ts` -> `packages/core/src/features/scale-degree/exercise.test.ts`
- Move: `apps/pwa/src/features/scale-degree/feedback.ts` -> `packages/core/src/features/scale-degree/feedback.ts`
- Move: `apps/pwa/src/features/scale-degree/feedback.test.ts` -> `packages/core/src/features/scale-degree/feedback.test.ts`
- Move: `apps/pwa/src/features/scale-degree/hints.ts` -> `packages/core/src/features/scale-degree/hints.ts`
- Move: `apps/pwa/src/features/scale-degree/hints.test.ts` -> `packages/core/src/features/scale-degree/hints.test.ts`
- Move: `apps/pwa/src/features/scale-degree/model.ts` -> `packages/core/src/features/scale-degree/model.ts`
- Move: `apps/pwa/src/features/scale-degree/model.test.ts` -> `packages/core/src/features/scale-degree/model.test.ts`
- Move: `apps/pwa/src/session/exercise.ts` -> `packages/core/src/session/exercise.ts`
- Move: `apps/pwa/src/session/reducer.ts` -> `packages/core/src/session/reducer.ts`
- Move: `apps/pwa/src/session/reducer.test.ts` -> `packages/core/src/session/reducer.test.ts`
- Move: `apps/pwa/src/session/types.ts` -> `packages/core/src/session/types.ts`
- Move: `apps/pwa/src/statistics/recent-training.ts` -> `packages/core/src/statistics/recent-training.ts`
- Move: `apps/pwa/src/statistics/recent-training.test.ts` -> `packages/core/src/statistics/recent-training.test.ts`
- Modify: `packages/core/src/index.ts`
- Modify: `apps/pwa/src/app/App.tsx`
- Modify: `apps/pwa/src/ui/IntervalConfig.tsx`
- Modify: `apps/pwa/src/ui/ScaleDegreeConfig.tsx`
- Modify: `apps/pwa/src/ui/StatisticsScreen.tsx`
- Modify: `apps/pwa/src/ui/TrainingScreen.tsx`
- Modify: all affected PWA tests and adapters with exact `@goldear/core` imports

**Interfaces:**
- Consumes: existing domain and feature functions without behavior changes.
- Produces: a single `@goldear/core` public API for both apps.

- [x] **Step 1: Add an import-boundary test**

Create `packages/parity-tests/src/core-boundary.test.ts`:

```ts
import { access, readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const coreRoot = resolve(process.cwd(), "../core/src");

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => entry.isDirectory()
    ? sourceFiles(resolve(directory, entry.name))
    : Promise.resolve(entry.name.endsWith(".ts") ? [resolve(directory, entry.name)] : [])));
  return nested.flat();
}

describe("core boundary", () => {
  it("contains the required shared modules", async () => {
    const required = [
      "audio/types.ts",
      "domain/music.ts",
      "features/interval/exercise.ts",
      "features/scale-degree/exercise.ts",
      "session/reducer.ts",
      "statistics/recent-training.ts",
    ];
    await expect(Promise.all(required.map((path) => access(resolve(coreRoot, path))))).resolves.toBeDefined();
  });

  it("has no browser, React, idb, or WeChat runtime imports", async () => {
    const files = await sourceFiles(coreRoot);
    const content = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");
    expect(content).not.toMatch(/from ["'](?:react|react-dom|idb)["']/);
    expect(content).not.toMatch(/\b(?:window|document|navigator|indexedDB|wx)\b/);
  });
});
```

- [x] **Step 2: Run RED before extraction**

Run: `npm run test:parity -- --run src/core-boundary.test.ts`

Expected: FAIL because the required core sources have not been moved and exported.

- [x] **Step 3: Move the exact files and export the public API**

Use the Move list above. `packages/core/src/index.ts` must explicitly export the used names from every submodule, including `AudioPlanV1`, `FeedbackPlanV1`, music types, both exercise factories, both config validators, `TrainingExercise`, session types, `trainingReducer`, `buildTrainingTypeStats`, and their associated types. Do not use wildcard export paths in the implementation plan or commit command.

- [x] **Step 4: Replace PWA relative imports with `@goldear/core`**

Update all PWA sources and tests so platform files depend only on the public package. Configure workspace TypeScript paths and Vite resolution to load `packages/core/src/index.ts`. No wrapper copies remain under `apps/pwa/src/domain` or `apps/pwa/src/features`.

- [x] **Step 5: Verify core and PWA GREEN**

Run:

```bash
npm run check:core
npm run test:parity
npm run check:pwa
npm run e2e
```

Expected: core boundary PASS; core has 12 files / 101 tests, PWA has 18 files / 243 tests, the combined total remains 30 files / 344 tests, and E2E remains 13 passed / 1 skipped.

- [x] **Step 6: Commit the shared core**

```bash
git add packages/core packages/parity-tests/src/core-boundary.test.ts apps/pwa/src apps/pwa/tsconfig.app.json apps/pwa/vite.config.ts package.json package-lock.json tsconfig.json
git commit -m "refactor: extract shared training core"
```

---

### Task 3: Share Fingerprinting and Training Session Orchestration

**Files:**
- Move: `apps/pwa/src/statistics/fingerprint.ts` -> `packages/core/src/statistics/fingerprint.ts`
- Move: `apps/pwa/src/statistics/fingerprint.test.ts` -> `packages/core/src/statistics/fingerprint.test.ts`
- Create: `packages/core/src/crypto/sha256.ts`
- Create: `packages/core/src/crypto/sha256.test.ts`
- Create: `packages/core/src/ports/audio.ts`
- Create: `packages/core/src/ports/lifecycle.ts`
- Create: `packages/core/src/ports/preferences.ts`
- Create: `packages/core/src/ports/repository.ts`
- Create: `packages/core/src/session/controller.ts`
- Create: `packages/core/src/session/controller.test.ts`
- Modify: `packages/core/src/index.ts`
- Modify: `apps/pwa/src/session/use-training-session.ts`
- Modify: `apps/pwa/src/session/use-training-session.test.tsx`
- Modify: `apps/pwa/src/audio/audio-engine.ts`
- Modify: `apps/pwa/src/storage/db.ts`
- Modify: `apps/pwa/src/storage/preferences.ts`

**Interfaces:**
- Consumes: `TrainingState`, `TrainingAction`, `TrainingExercise`, `AudioPlanV1`, and the existing repository method set.
- Produces: `sha256Hex(input: string | Uint8Array): string`, `TrainingSessionController`, `AudioPort`, `LifecyclePort`, `PreferencesPort`, and `TrainingRepository`.

- [x] **Step 1: Add known SHA-256 vectors and controller lifecycle tests**

In `packages/core/src/crypto/sha256.test.ts`, assert:

```ts
import { describe, expect, it } from "vitest";
import { sha256Hex } from "./sha256";

describe("sha256Hex", () => {
  it("matches published vectors", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
```

In `packages/core/src/session/controller.test.ts`, port the existing hook fixture and assert the exact phase sequence `preparing`, `playing`, `awaiting-answer`, `persisting`, `feedback`, `completed`, plus save failure/retry, audio interruption exclusion, creation failure/exit, and final `endedAt` ordering.

- [x] **Step 2: Run RED**

Run: `npx vitest run packages/core/src/crypto/sha256.test.ts packages/core/src/session/controller.test.ts`

Expected: FAIL because `sha256Hex` and `TrainingSessionController` are missing.

- [x] **Step 3: Implement the pure SHA-256 and shared ports**

Implement a dependency-free SHA-256 using 32-bit operations and `TextEncoder`; return lowercase 64-character hex. Define the four port interfaces exactly as specified in `docs/superpowers/specs/2026-12-14-wechat-mini-program-parity-design.md` sections 6.1 and 7.

- [x] **Step 4: Implement `TrainingSessionController`**

Translate the existing hook ownership into class fields rather than React refs. Required public shape:

```ts
export interface TrainingSessionController {
  getState(): TrainingState;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  answer(selected: string): Promise<void>;
  replayCue(): Promise<void>;
  replayPrompt(): Promise<void>;
  next(): Promise<void>;
  retryPersistence(): Promise<void>;
  resumeAudioFromUserGesture(): Promise<void>;
  exit(): Promise<void>;
  dispose(): void;
}
```

Use monotonically increasing lifecycle and playback generations, one in-flight persistence record, one creation promise, and explicit operation booleans. Emit only after reducer state changes. `dispose()` unsubscribes lifecycle/audio listeners, retires promises, cancels playback, and never mutates persisted truth.

- [x] **Step 5: Convert the React hook to a thin adapter**

`useTrainingSession` creates one controller for the dependency identity, subscribes with `useSyncExternalStore`, disposes on unmount, and returns controller commands plus `state`. It contains no direct `document`, persistence reconciliation, audio generation, or reducer transition logic.

- [x] **Step 6: Verify exact PWA behavior**

Run:

```bash
npm run check:core
npm run check:pwa
npm run e2e
```

Expected: controller tests pass; existing 89 hook tests either remain as wrapper tests or move their behavior assertions to core; total protected behavior remains green; E2E remains 13 passed / 1 skipped.

- [x] **Step 7: Commit the shared controller**

```bash
git add packages/core/src apps/pwa/src/session/use-training-session.ts apps/pwa/src/session/use-training-session.test.tsx apps/pwa/src/audio/audio-engine.ts apps/pwa/src/storage/db.ts apps/pwa/src/storage/preferences.ts
git commit -m "refactor: share training session controller"
```

---

### Task 4: Scaffold a Reproducible Native WeChat Project

**Files:**
- Create: `apps/wechat-mini/package.json`
- Create: `apps/wechat-mini/project.config.json`
- Create: `apps/wechat-mini/project.private.config.json.example`
- Create: `apps/wechat-mini/tsconfig.json`
- Create: `apps/wechat-mini/tsconfig.shared.json`
- Create: `apps/wechat-mini/miniprogram/app.ts`
- Create: `apps/wechat-mini/miniprogram/app.json`
- Create: `apps/wechat-mini/miniprogram/app.wxss`
- Create: `apps/wechat-mini/miniprogram/sitemap.json`
- Create: `apps/wechat-mini/miniprogram/types/wx.d.ts`
- Create: `apps/wechat-mini/miniprogram/config/runtime.ts`
- Create: `scripts/build-wechat-core.mjs`
- Create: `scripts/audit-wechat-package.mjs`
- Modify: `.gitignore`
- Modify: `package.json`
- Modify: `package-lock.json`
- Test: `apps/wechat-mini/tests/project-config.test.ts`

**Interfaces:**
- Consumes: `@goldear/core` source.
- Produces: generated CommonJS modules under `apps/wechat-mini/miniprogram/shared-generated`, a valid tourist Mini Program project, and a package-size audit.

- [x] **Step 1: Add project configuration tests**

Create `apps/wechat-mini/tests/project-config.test.ts` asserting `appid === "touristappid"`, `miniprogramRoot === "miniprogram/"`, `libVersion === "2.19.0"`, six exact pages, tabBar labels `训练` / `统计` / `设置`, and absence of credential-shaped fields.

- [x] **Step 2: Run RED**

Run: `npx vitest run apps/wechat-mini/tests/project-config.test.ts`

Expected: FAIL because the project files do not exist.

- [x] **Step 3: Create project and type boundaries**

Commit `touristappid`, the six page routes from the design, navigation colors matching the PWA, and a narrow `wx.d.ts` containing only used APIs. `runtime.ts` exports:

```ts
export const MINI_PROGRAM_BASE_LIBRARY = "2.19.0";
export const PIANO_DEMO_BASE_URL = "https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com";
export const PIANO_DEMO_ASSET_VERSION = "piano-demo-v1";
```

- [x] **Step 4: Implement generated-core build and audit scripts**

`build-wechat-core.mjs` removes only `apps/wechat-mini/miniprogram/shared-generated`, runs `tsc -p apps/wechat-mini/tsconfig.shared.json`, and writes a manifest of generated relative paths and SHA-256 bytes. `audit-wechat-package.mjs` excludes private config, tests, source maps, and local caches; it fails when the main package is at least `2 * 1024 * 1024` bytes or when any WAV appears under `miniprogram`.

Add root scripts `build:wechat`, `check:wechat`, and update root `check` to run `check:core`, `check:pwa`, `check:wechat`, then `test:parity` in that order.

- [x] **Step 5: Verify GREEN**

Run:

```bash
npm run build:wechat
npm run check:wechat
node scripts/audit-wechat-package.mjs
```

Expected: project-config tests pass, TypeScript passes, generated manifest exists, main package is below 2 MiB, and zero WAV files are packaged.

- [x] **Step 6: Commit the native project skeleton**

```bash
git add .gitignore package.json package-lock.json scripts/build-wechat-core.mjs scripts/audit-wechat-package.mjs apps/wechat-mini
git commit -m "feat: scaffold native WeChat mini program"
```

---

### Task 5: Implement WeChat Preferences and Generation-Based Training Storage

**Files:**
- Create: `apps/wechat-mini/miniprogram/platform/storage/wx-promises.ts`
- Create: `apps/wechat-mini/miniprogram/platform/storage/preferences.ts`
- Create: `apps/wechat-mini/miniprogram/platform/storage/training-repository.ts`
- Create: `apps/wechat-mini/miniprogram/platform/storage/keys.ts`
- Test: `apps/wechat-mini/tests/preferences.test.ts`
- Test: `apps/wechat-mini/tests/training-repository.test.ts`
- Test: `apps/wechat-mini/tests/wx-storage-fixture.ts`
- Test: `packages/parity-tests/src/repository-contract.test.ts`

**Interfaces:**
- Consumes: `PreferencesPort`, `TrainingRepository`, `SessionV1`, `AttemptV1`, and `ExerciseKind`.
- Produces: `createWechatPreferences(wxApi)` and `openWechatTrainingRepository(wxApi, randomUUID)`.

- [ ] **Step 1: Write storage RED tests**

Tests must prove exact keys, default generation creation, duplicate session/attempt rejection, `finishSession` missing-session rejection, filters, stable ordering, one injected failed save, retry without duplicate data, 1 MiB serialized-value rejection, atomic generation switch, preserved preferences, and cleanup continuation after one injected remove failure.

- [ ] **Step 2: Run RED**

Run: `npx vitest run apps/wechat-mini/tests/preferences.test.ts apps/wechat-mini/tests/training-repository.test.ts`

Expected: FAIL because the adapters are missing.

- [ ] **Step 3: Implement promise wrappers and exact keys**

Use these constants:

```ts
export const ACTIVE_GENERATION_KEY = "golden-ear:db:active-generation";
export const SCALE_CONFIG_KEY = "golden-ear:last-config:scale-degree";
export const INTERVAL_CONFIG_KEY = "golden-ear:last-config:interval";
export const MAX_STORAGE_VALUE_BYTES = 1024 * 1024;
```

Wrap callback and Promise-style `wx` APIs behind a testable object; use UTF-8 byte length, not JavaScript string length.

- [ ] **Step 4: Implement the repository**

All entity keys include the current generation. List operations enumerate storage keys and parse only the active prefix. `resetTrainingData()` writes a new generation before cleanup; old cleanup errors are remembered and retried on the next open without making reset appear half-complete. Preferences never include a generation.

- [ ] **Step 5: Verify focused and shared contracts**

Run:

```bash
npx vitest run apps/wechat-mini/tests/preferences.test.ts apps/wechat-mini/tests/training-repository.test.ts
npm run test:parity
npm run check:wechat
```

Expected: all storage tests pass and shared repository contract fixtures pass for both IndexedDB and WeChat adapters.

- [ ] **Step 6: Commit storage adapters**

```bash
git add apps/wechat-mini/miniprogram/platform/storage apps/wechat-mini/tests/preferences.test.ts apps/wechat-mini/tests/training-repository.test.ts apps/wechat-mini/tests/wx-storage-fixture.ts packages/parity-tests
git commit -m "feat: add WeChat training storage"
```

---

### Task 6: Implement WeChat Sample Cache and WebAudio Engine

**Files:**
- Create: `packages/core/src/audio/piano-demo-manifest.ts`
- Create: `packages/core/src/audio/piano-demo-manifest.test.ts`
- Modify: `apps/pwa/src/audio/sample-loader.ts`
- Modify: `apps/pwa/src/audio/sample-loader.test.ts`
- Create: `apps/wechat-mini/miniprogram/platform/audio/sample-cache.ts`
- Create: `apps/wechat-mini/miniprogram/platform/audio/web-audio-engine.ts`
- Create: `apps/wechat-mini/miniprogram/platform/audio/compatibility.ts`
- Test: `apps/wechat-mini/tests/sample-cache.test.ts`
- Test: `apps/wechat-mini/tests/web-audio-engine.test.ts`
- Test: `packages/parity-tests/src/audio-plan-parity.test.ts`
- Create: `scripts/generate-piano-demo-manifest.mjs`

**Interfaces:**
- Consumes: `AudioPort`, `AudioPlanV1`, exact PWA WAV bytes, runtime base URL, and WeChat file/WebAudio APIs.
- Produces: one shared seven-root manifest, `createWechatSampleCache`, and `createWechatAudioEngine`.

- [ ] **Step 1: Add manifest, cache, and scheduling RED tests**

Assert exact roots `28, 34, 40, 46, 52, 58, 64`, exact relative paths, SHA-256 of each committed WAV, cache hit without network, cache miss download/hash/save, corrupted download rejection, offline miss rejection, version-isolated file names, nearest-root playback rate, cancellation, completion, and simultaneous-note gain `1 / Math.sqrt(groupSize)` applied only in the engine.

- [ ] **Step 2: Run RED**

Run: `npx vitest run packages/core/src/audio/piano-demo-manifest.test.ts apps/wechat-mini/tests/sample-cache.test.ts apps/wechat-mini/tests/web-audio-engine.test.ts`

Expected: FAIL because manifest and adapters are missing.

- [ ] **Step 3: Generate and share the manifest**

`generate-piano-demo-manifest.mjs` reads the seven exact files under `apps/pwa/public/audio/piano-demo`, computes lowercase SHA-256, and updates only `packages/core/src/audio/piano-demo-manifest.ts`. PWA sample loader imports the manifest instead of declaring roots independently.

- [ ] **Step 4: Implement file cache and compatibility gate**

Cache path format is `${wx.env.USER_DATA_PATH}/golden-ear-audio/piano-demo-v1/tone-<root>.wav`. Validate base library before creating WebAudio. Download only HTTPS URLs from `PIANO_DEMO_BASE_URL`; hash the completed temporary file before saving; retain a valid old cache until the replacement is valid.

- [ ] **Step 5: Implement the WeChat WebAudio engine**

Use `createBufferSource`, `createGain`, decoded buffers, shared timing, playback-rate formula `2 ** ((midi - rootMidi) / 12)`, explicit completion accounting, state subscription, cancel generation, and the same polyphony normalization as the PWA engine.

- [ ] **Step 6: Verify focused and PWA regression**

Run:

```bash
npm run check:core
npx vitest run apps/wechat-mini/tests/sample-cache.test.ts apps/wechat-mini/tests/web-audio-engine.test.ts packages/parity-tests/src/audio-plan-parity.test.ts
npm run check:pwa
npm run e2e
```

Expected: audio tests pass; PWA sample requests remain the exact seven paths; E2E remains 13 passed / 1 skipped.

- [ ] **Step 7: Commit audio parity**

```bash
git add packages/core/src/audio apps/pwa/src/audio apps/wechat-mini/miniprogram/platform/audio apps/wechat-mini/tests/sample-cache.test.ts apps/wechat-mini/tests/web-audio-engine.test.ts packages/parity-tests/src/audio-plan-parity.test.ts scripts/generate-piano-demo-manifest.mjs
git commit -m "feat: add WeChat sample audio engine"
```

---

### Task 7: Implement WeChat Lifecycle, Update, and Application Runtime

**Files:**
- Create: `apps/wechat-mini/miniprogram/platform/lifecycle/app-lifecycle.ts`
- Create: `apps/wechat-mini/miniprogram/platform/updates/update-coordinator.ts`
- Create: `apps/wechat-mini/miniprogram/runtime/app-store.ts`
- Create: `apps/wechat-mini/miniprogram/runtime/training-runtime.ts`
- Modify: `apps/wechat-mini/miniprogram/app.ts`
- Test: `apps/wechat-mini/tests/app-lifecycle.test.ts`
- Test: `apps/wechat-mini/tests/update-coordinator.test.ts`
- Test: `apps/wechat-mini/tests/training-runtime.test.ts`

**Interfaces:**
- Consumes: shared controller, WeChat audio/repository/preferences, and App hide/show/update events.
- Produces: a singleton app store, per-training-page runtime, visible update state, and safe update application.

- [ ] **Step 1: Add lifecycle and update RED tests**

Prove hide causes one interruption, repeated hide is idempotent, show does not autoplay, training requires user-tap recovery, update ready becomes visible, active training/busy/modal states block `applyUpdate`, safe idle application calls it once, and update failure unlocks retry.

- [ ] **Step 2: Run RED**

Run: `npx vitest run apps/wechat-mini/tests/app-lifecycle.test.ts apps/wechat-mini/tests/update-coordinator.test.ts apps/wechat-mini/tests/training-runtime.test.ts`

Expected: FAIL because runtime modules are missing.

- [ ] **Step 3: Implement lifecycle and update coordination**

Use listener sets with explicit unsubscribe. The update coordinator state is `{ available, requested, error }`; its `apply` method rejects while `activeTraining || operationBusy || confirmationOpen`, and clears the lock after failure.

- [ ] **Step 4: Implement app and training runtime**

The app store owns adapters, remembered configs, stats loading state, update state, and app visibility. Each training page creates one shared controller and disposes it on unload. No page imports another page's internals.

- [ ] **Step 5: Verify GREEN**

Run:

```bash
npx vitest run apps/wechat-mini/tests/app-lifecycle.test.ts apps/wechat-mini/tests/update-coordinator.test.ts apps/wechat-mini/tests/training-runtime.test.ts
npm run check:wechat
```

Expected: all lifecycle/runtime tests and Mini Program typecheck pass.

- [ ] **Step 6: Commit runtime coordination**

```bash
git add apps/wechat-mini/miniprogram/platform/lifecycle apps/wechat-mini/miniprogram/platform/updates apps/wechat-mini/miniprogram/runtime apps/wechat-mini/miniprogram/app.ts apps/wechat-mini/tests/app-lifecycle.test.ts apps/wechat-mini/tests/update-coordinator.test.ts apps/wechat-mini/tests/training-runtime.test.ts
git commit -m "feat: coordinate WeChat training lifecycle"
```

---

### Task 8: Build Native Pages for Full Feature Parity

**Files:**
- Create: `apps/wechat-mini/miniprogram/components/brand/brand.json`
- Create: `apps/wechat-mini/miniprogram/components/brand/brand.ts`
- Create: `apps/wechat-mini/miniprogram/components/brand/brand.wxml`
- Create: `apps/wechat-mini/miniprogram/components/brand/brand.wxss`
- Create: `apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.json`
- Create: `apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.ts`
- Create: `apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.wxml`
- Create: `apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/home/home.json`
- Create: `apps/wechat-mini/miniprogram/pages/home/home.ts`
- Create: `apps/wechat-mini/miniprogram/pages/home/home.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/home/home.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.json`
- Create: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.ts`
- Create: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.json`
- Create: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.ts`
- Create: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/training/training.json`
- Create: `apps/wechat-mini/miniprogram/pages/training/training.ts`
- Create: `apps/wechat-mini/miniprogram/pages/training/training.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/training/training.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/statistics/statistics.json`
- Create: `apps/wechat-mini/miniprogram/pages/statistics/statistics.ts`
- Create: `apps/wechat-mini/miniprogram/pages/statistics/statistics.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/statistics/statistics.wxss`
- Create: `apps/wechat-mini/miniprogram/pages/settings/settings.json`
- Create: `apps/wechat-mini/miniprogram/pages/settings/settings.ts`
- Create: `apps/wechat-mini/miniprogram/pages/settings/settings.wxml`
- Create: `apps/wechat-mini/miniprogram/pages/settings/settings.wxss`
- Test: `apps/wechat-mini/tests/page-models.test.ts`
- Test: `apps/wechat-mini/tests/training-page-flow.test.ts`
- Test: `apps/wechat-mini/tests/statistics-page-flow.test.ts`

**Interfaces:**
- Consumes: shared configs/exercises/controller/stats and WeChat app runtime.
- Produces: the full user-visible native Mini Program.

- [ ] **Step 1: Add page-model RED tests**

Assert exact PWA-equivalent Chinese headings, candidate order, default configs, validation errors, disabled states, hidden answers while playing, replay controls, feedback labels, ten-question completion, stats kind isolation, reset confirmation, retained preferences, diagnostic audio, storage/cache status, and update prompt blocking.

- [ ] **Step 2: Run RED**

Run: `npx vitest run apps/wechat-mini/tests/page-models.test.ts apps/wechat-mini/tests/training-page-flow.test.ts apps/wechat-mini/tests/statistics-page-flow.test.ts`

Expected: FAIL because the page modules are missing.

- [ ] **Step 3: Implement shared visual tokens and simple components**

Define the PWA colors `#f7f3ea`, `#282b37`, `#a47a29`, `#ece2cb`, `#9b3024`, touch targets at least 44 CSS pixels, safe-area bottom padding, visible focus/pressed states, and the exact brand/update copy. Components accept data and emit events only.

- [ ] **Step 4: Implement home and configuration pages**

Bind all candidates and controls to shared validators. Use exact option labels from the PWA. Save preferences only after session creation succeeds. Navigation uses `wx.navigateTo` for config/training and native tabBar for home/statistics/settings.

- [ ] **Step 5: Implement training page**

Subscribe to controller state. Render no answer buttons in `preparing` or `playing`; render answer/replay only in `awaiting-answer`; render persistence retry without an enabled next button; render feedback plans and final completion exactly once. Exit awaits controller reconciliation before navigating.

- [ ] **Step 6: Implement statistics and settings pages**

Statistics renders the shared ordered points plus a text list, native reset confirmation, retry, and both training selectors. Settings plays the diagnostic plan, reports WebAudio state, reports storage/cache usage, and hosts safe update application.

- [ ] **Step 7: Verify page flows GREEN**

Run:

```bash
npx vitest run apps/wechat-mini/tests/page-models.test.ts apps/wechat-mini/tests/training-page-flow.test.ts apps/wechat-mini/tests/statistics-page-flow.test.ts
npm run check:wechat
node scripts/audit-wechat-package.mjs
```

Expected: all view-model flows pass, typecheck passes, no WAV is packaged, and the main package remains below 2 MiB.

- [ ] **Step 8: Commit native UI parity**

```bash
git add apps/wechat-mini/miniprogram/components apps/wechat-mini/miniprogram/pages apps/wechat-mini/miniprogram/app.json apps/wechat-mini/miniprogram/app.wxss apps/wechat-mini/tests/page-models.test.ts apps/wechat-mini/tests/training-page-flow.test.ts apps/wechat-mini/tests/statistics-page-flow.test.ts
git commit -m "feat: replicate GoldEar flows in WeChat"
```

---

### Task 9: Add Cross-Platform Parity Fixtures and Automated Acceptance

**Files:**
- Create: `packages/parity-tests/fixtures/scale-degree-session.json`
- Create: `packages/parity-tests/fixtures/interval-session.json`
- Create: `packages/parity-tests/fixtures/recent-training.json`
- Create: `packages/parity-tests/src/fingerprint-parity.test.ts`
- Create: `packages/parity-tests/src/question-parity.test.ts`
- Create: `packages/parity-tests/src/session-parity.test.ts`
- Create: `packages/parity-tests/src/statistics-parity.test.ts`
- Create: `packages/parity-tests/src/artifact-boundary.test.ts`
- Modify: `package.json`
- Modify: `apps/pwa/package.json`
- Modify: `apps/wechat-mini/package.json`
- Create: `docs/verification/wechat-mini-program.md`

**Interfaces:**
- Consumes: both app adapters and the shared core.
- Produces: deterministic parity evidence and one consolidated WeChat verification ledger.

- [ ] **Step 1: Create fixtures from existing E2E seeds**

Use fixed random values, `now`, UUIDs, two-candidate configs, a complete ten-question session, a three-question incomplete session, one injected persistence failure, one interruption, and exact expected normalized configs, audio plans, attempts, and trends. JSON contains literal values, not executable generators.

- [ ] **Step 2: Add parity and artifact tests**

Tests load fixtures and prove both adapters produce the same fingerprints, questions, reducer/controller phase sequences, attempts, and trend results. Artifact boundary test rejects any path containing `/resource/`, private project config, secret-key suffixes, or WAV files under the Mini Program package.

- [ ] **Step 3: Run RED and fix only parity gaps**

Run: `npm run test:parity`

Expected initial result: FAIL on any differing platform mapping. Correct adapters or fixtures only when the spec confirms the intended shared behavior; do not weaken assertions by accepting two outputs.

- [ ] **Step 4: Write the verification ledger**

`docs/verification/wechat-mini-program.md` records baseline SHA, worktree branch, commands, automated expected results, package bytes, seven asset hashes, external Gate matrix, and exact ten-step iPhone checklist from the design. Initial external results are `PENDING`, never PASS.

- [ ] **Step 5: Run all automated gates**

```bash
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check
```

Expected: all core/PWA/WeChat/parity checks pass; PWA E2E is 13 passed / 1 skipped; package audit and resource boundary pass.

- [ ] **Step 6: Commit parity evidence**

```bash
git add package.json apps/pwa/package.json apps/wechat-mini/package.json packages/parity-tests docs/verification/wechat-mini-program.md
git commit -m "test: verify PWA and WeChat parity"
```

---

### Task 10: Final Review, Fresh Verification, and Post-Review Handoff

**Files:**
- Modify: `docs/verification/wechat-mini-program.md`
- Modify: `docs/superpowers/specs/2026-12-14-wechat-mini-program-parity-design.md` only if implementation decisions changed
- Modify: `docs/superpowers/plans/2026-12-14-wechat-mini-program-parity.md` checkbox state only
- Create: `.superpowers/sdd/wechat-mini-final-review.md`

**Interfaces:**
- Consumes: every prior task commit and external-gate state.
- Produces: reviewer-ready isolated branch with fresh evidence and no unsupported completion claims.

- [ ] **Step 1: Perform a requirement-by-requirement audit**

Map every design section 1–14 and every Task 1–9 artifact to a current file or fresh command. Record `PASS`, `FAIL`, or `PENDING EXTERNAL` in `.superpowers/sdd/wechat-mini-final-review.md`; no requirement may be omitted.

- [ ] **Step 2: Inspect repository and secret boundaries**

Run:

```bash
git status --short
git ls-files | rg '(^|/)resource/|project\.private\.config\.json$|private.*key|secret|credential'
find apps/wechat-mini/miniprogram -type f -name '*.wav' -print
git diff --check
```

Expected: no tracked resource/private/secret match, no packaged WAV, clean diff check; status contains only intended final-review files before commit.

- [ ] **Step 3: Run fresh final verification**

Run in this order without relying on prior output:

```bash
npm ci --cache /private/tmp/goldear-npm-cache
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check
```

Expected: dependency install succeeds; all automated gates pass; PWA E2E remains 13 passed / 1 skipped; workspace and package audits pass.

- [ ] **Step 4: Record exact fresh evidence and external gates**

Update the verification ledger with command time, exact test counts, package bytes, branch HEAD, and any registered AppID/domain/iPhone items still `PENDING`. Do not describe the full goal as complete while a required external Gate is pending.

- [ ] **Step 5: Commit the final review record**

```bash
git add docs/verification/wechat-mini-program.md docs/superpowers/specs/2026-12-14-wechat-mini-program-parity-design.md docs/superpowers/plans/2026-12-14-wechat-mini-program-parity.md .superpowers/sdd/wechat-mini-final-review.md
git commit -m "docs: record WeChat parity verification"
```

- [ ] **Step 6: Hand off for post-review without merging**

Report the worktree path, branch, commit list, automated evidence, exact external PENDING gates, and review entry points. Keep the worktree and branch intact. Do not call `exit_worktree`, merge, push, upload, deploy, or publish unless the user explicitly requests it.

