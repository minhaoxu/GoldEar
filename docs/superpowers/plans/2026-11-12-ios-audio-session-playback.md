# iOS Audio Session Playback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make GoldEar's existing piano playback audible on Simon Air in iPhone Safari and the installed PWA by selecting the supported `playback` Audio Session category before the first `AudioContext` is constructed, then redeploy the verified candidate for real-device acceptance.

**Architecture:** Keep `createBrowserAudio()` as the sole browser-audio construction boundary. Feature-detect the optional WebKit Audio Session API, best-effort assign `playback`, and only then construct the existing single `AudioContext`; all sample loading, decoding, scheduling, completion, exercise state, persistence, and UI behavior remain unchanged. Freeze and verify one committed candidate before a guarded upload of only `dist/` to the existing CloudBase environment.

**Tech Stack:** TypeScript `6.0.3`, Vitest `5.0.5`, jsdom `30.1.3`, Web Audio API, WebKit Audio Session API, Vite `8.3.5`, vite-plugin-pwa `2.0.0`, Playwright `1.64.1`, Tencent CloudBase CLI `3.9.2`.

## Global Constraints

- Work directly on `master`; do not create a worktree or feature branch.
- Use strict RED -> GREEN TDD: observe the focused regression test fail before modifying production code.
- The only product-code boundary is `src/app/browser-runtime.ts`; do not modify `AudioEngine`, the training state machine, question generation, scoring, persistence, feedback, sample selection, or UI copy.
- Set `navigator.audioSession.type = "playback"` before `new AudioContext()` when the optional API exists. Missing API and a throwing setter are supported best-effort cases and must still construct browser audio.
- Do not switch categories after context creation, cycle categories, add visibility recovery, add an HTML `<audio>` fallback, create a second backend, add a watchdog, or synthesize playback completion.
- MVP v1 remains piano-only. Bass, synth, humming, native packaging, and broader feature work remain out of scope.
- `resource/` is user-owned and untracked. Do not enumerate its contents, modify it, upload it, stage it, or commit it.
- Target only the existing CloudBase environment `goldear-training-d8elsk5186b9767` and origin `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`.
- Deploy only a freshly verified `dist/` with pinned `@cloudbase/cli@3.9.2`, isolated cache `/private/tmp/goldear-npm-cache`, explicit environment ID, `--verify --safe --entry index.html`, and no `--prune`.
- Do not create or delete cloud resources, enable paid services, bind a domain, alter hosting configuration, expose authentication material, or claim a production launch or production sample-license approval.
- Gate 1 remains `NOT PASSED` until the existing four-row real-device matrix is completed. Passing this fix on Simon Air Safari and PWA is required evidence, but does not by itself complete the entire matrix.
- Each task receives an independent specification review followed by code/evidence quality review. Fix and re-review every Critical or Important finding before continuing.

## File Map

- Create: `src/app/browser-runtime.test.ts` — focused unit tests for Audio Session ordering, absence, and setter failure.
- Modify: `src/app/browser-runtime.ts` — best-effort Audio Session initialization immediately before context construction.
- Modify after deployment: `docs/deployment/cloudbase-human-gate.md` — new candidate identity, artifact hashes, deployment timestamp, remote proof, and iOS fix scope.
- Modify after deployment: `docs/verification/gate-1.md` — append RED/GREEN, build, deploy, browser, and real-device handoff evidence while retaining `NOT PASSED`.
- Modify after deployment: `docs/verification/gate-1-device-matrix.md` — update the deployed candidate/timestamp and record Simon Air results only after literal user acceptance.
- External mutation: replace the static-hosting contents for `goldear-training-d8elsk5186b9767` with the verified `dist/` using the guarded CloudBase upload.
- No other source, test, dependency, PWA configuration, committed WAV, or `resource/` file changes.

---

### Task 1: Configure Audio Session Before AudioContext Construction

**Files:**
- Create: `src/app/browser-runtime.test.ts`
- Modify: `src/app/browser-runtime.ts`
- Read: `src/app/App.test.tsx`
- Read: `src/audio/audio-engine.ts`

**Interfaces:**
- Consumes: the browser global `navigator`, an optional runtime-only `audioSession` object with writable `type`, and the existing global `AudioContext` constructor.
- Produces: unchanged `createBrowserAudio(): AudioEngine` behavior, with best-effort `playback` assignment performed before context construction.

- [ ] **Step 1: Confirm the protected repository boundary**

Run from `/Users/simon/playground/GoldEar`:

```bash
git branch --show-current
git rev-parse HEAD
git merge-base --is-ancestor 6acda7790a98b84008d718e0c8ce7aeb1d31aa93 HEAD
git diff --quiet
git diff --cached --quiet
git status --short
git ls-files resource
```

Expected: branch `master`; the ancestry check and both diff checks exit `0`; the approved design commit `6acda7790a98b84008d718e0c8ce7aeb1d31aa93` is present in the current history; status contains only `?? resource/`; `git ls-files resource` prints nothing. Stop on any tracked or staged change.

- [ ] **Step 2: Write the focused regression tests**

Create `src/app/browser-runtime.test.ts` with exactly this initial content:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserAudio } from "./browser-runtime";

afterEach(() => vi.unstubAllGlobals());

function stubAudioContext(order: string[]): void {
  class StubAudioContext {
    constructor() {
      order.push("context");
    }
  }

  vi.stubGlobal("AudioContext", StubAudioContext);
}

describe("createBrowserAudio", () => {
  it("sets playback before constructing AudioContext when Audio Session is available", () => {
    const order: string[] = [];
    const audioSession = {
      set type(value: string) {
        order.push(`session:${value}`);
      },
    };
    vi.stubGlobal("navigator", { audioSession });
    stubAudioContext(order);

    createBrowserAudio();

    expect(order).toEqual(["session:playback", "context"]);
  });

  it("constructs AudioContext when Audio Session is unavailable", () => {
    const order: string[] = [];
    vi.stubGlobal("navigator", {});
    stubAudioContext(order);

    expect(() => createBrowserAudio()).not.toThrow();
    expect(order).toEqual(["context"]);
  });

  it("constructs AudioContext after a throwing Audio Session setter", () => {
    const order: string[] = [];
    const audioSession = {
      set type(value: string) {
        order.push(`session:${value}`);
        throw new Error("unsupported-session-category");
      },
    };
    vi.stubGlobal("navigator", { audioSession });
    stubAudioContext(order);

    expect(() => createBrowserAudio()).not.toThrow();
    expect(order).toEqual(["session:playback", "context"]);
  });
});
```

- [ ] **Step 3: Run the focused test and preserve the RED evidence**

Run:

```bash
npm test -- src/app/browser-runtime.test.ts
```

Expected before production code changes: exit non-zero, `1` test file failed, the first and third tests fail because their observed order lacks `session:playback`, and the missing-API test passes. Preserve the command, failing assertions, and counts in the task report. If the test suite passes, stop because it does not prove the missing behavior.

- [ ] **Step 4: Implement the minimal best-effort initializer**

Replace `src/app/browser-runtime.ts` with:

```ts
/// <reference types="vite/client" />
import { AudioEngine } from "../audio/audio-engine";
import { createSampleLoader, createSampleProvider, PIANO_DEMO_MANIFEST } from "../audio/sample-loader";

type NavigatorWithAudioSession = Navigator & {
  audioSession?: {
    type: string;
  };
};

function preferPlaybackAudioSession(): void {
  const audioSession = (navigator as NavigatorWithAudioSession).audioSession;
  if (!audioSession) return;

  try {
    audioSession.type = "playback";
  } catch {
    // This optional WebKit API must not block browsers that can already play.
  }
}

// Called only inside a direct Start/diagnostic gesture. Decoding and scheduling
// deliberately share this one context; module import has no audio side effects.
export function createBrowserAudio(): AudioEngine {
  preferPlaybackAudioSession();
  const context = new AudioContext();
  const loader = createSampleLoader({
    fetcher: (input, init) => fetch(input, init).then(response => {
      if (!response.ok) throw new Error("sample-decode-failed");
      return response;
    }),
    decoder: data => context.decodeAudioData(data),
  });
  return new AudioEngine({ createContext: () => context, sampleProvider: createSampleProvider({ loader, manifest: PIANO_DEMO_MANIFEST }) });
}
```

- [ ] **Step 5: Run the focused test and preserve the GREEN evidence**

Run:

```bash
npm test -- src/app/browser-runtime.test.ts
```

Expected: exit `0`, `1` test file passed, `3` tests passed.

- [ ] **Step 6: Run the browser-boundary integration test with the focused tests**

Run:

```bash
npm test -- src/app/browser-runtime.test.ts src/app/App.test.tsx src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts
```

Expected: all selected files/tests pass. In particular, App still lazily constructs exactly one native context and shares it for decode/playback.

- [ ] **Step 7: Run the complete repository gate**

Run sequentially:

```bash
npm run check
git diff --check
```

Expected: ESLint passes; all Vitest files/tests pass with the three new tests included; TypeScript and Vite PWA build pass; `git diff --check` prints nothing. Do not reuse the former 23-file/233-test result as current evidence.

- [ ] **Step 8: Inspect and commit only the implementation boundary**

Run:

```bash
git diff -- src/app/browser-runtime.ts src/app/browser-runtime.test.ts
git status --short
git ls-files resource
git add src/app/browser-runtime.ts src/app/browser-runtime.test.ts
git diff --cached --check
git diff --cached --name-only
git commit -m "fix: configure iOS audio session before context"
```

Expected staged paths are exactly `src/app/browser-runtime.ts` and `src/app/browser-runtime.test.ts`; `resource/` remains untracked and absent from the index. Record the literal commit SHA with `git rev-parse HEAD`.

- [ ] **Step 9: Run two-stage independent review**

The specification reviewer must verify RED was genuine, all three required cases are covered, assignment precedes construction, failure is best-effort, and no excluded product behavior changed. The quality reviewer must inspect the committed diff, test isolation, TypeScript typing, cleanup of stubbed globals, full gate evidence, and the Git/resource boundary. Fix and re-review every Critical or Important finding before Task 2.

---

### Task 2: Freeze, Verify, and Redeploy the Candidate

**Files:**
- Read: `package.json`
- Read: `package-lock.json`
- Read: `vite.config.ts`
- Read: `dist/**` after the fresh build
- No tracked file changes
- External mutation: CloudBase static-hosting content for `goldear-training-d8elsk5186b9767`

**Interfaces:**
- Consumes: the independently approved Task 1 commit and the existing authenticated CloudBase CLI session.
- Produces: one immutable candidate SHA, fresh `dist/` hashes, local PWA proof, guarded upload proof, full remote byte equality, root index equality, and platform-aware Chromium smoke evidence.

- [ ] **Step 1: Fail closed on candidate identity and tracked changes**

Run:

```bash
git branch --show-current
git rev-parse HEAD
git diff --quiet
git diff --cached --quiet
git status --short
git ls-files resource
node --version
npm --version
shasum -a 256 package-lock.json
```

Expected: `master`; both diff checks exit `0`; status contains only `?? resource/`; no tracked resource path; Node satisfies `>=22.12.0`; tool and lockfile identity are recorded. The literal HEAD from this step is the deployment candidate.

- [ ] **Step 2: Re-run the full gate and generate the final fresh build**

Run sequentially:

```bash
npm run check
npm run build
```

Expected: lint, all tests, TypeScript, and both builds pass; the final build reports `generateSW` and `14` precache entries. The second build is the deployment artifact.

- [ ] **Step 3: Verify the exact local PWA artifact**

Run:

```bash
node --input-type=module <<'NODE'
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";

const expectedWavs = [
  "tone-28.wav",
  "tone-34.wav",
  "tone-40.wav",
  "tone-46.wav",
  "tone-52.wav",
  "tone-58.wav",
  "tone-64.wav",
];

const manifest = JSON.parse(await readFile("dist/manifest.webmanifest", "utf8"));
assert.equal(manifest.name, "金耳朵");
assert.equal(manifest.short_name, "金耳朵");
assert.equal(manifest.display, "standalone");
assert.equal(manifest.start_url, "/");
assert.deepEqual(manifest.icons, [
  { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
]);

for (const icon of ["dist/icons/icon-192.png", "dist/icons/icon-512.png"]) {
  assert.ok((await stat(icon)).size > 0, `${icon} must be non-empty`);
}

const wavNames = (await readdir("dist/audio/piano-demo"))
  .filter((name) => name.endsWith(".wav"))
  .sort();
assert.deepEqual(wavNames, expectedWavs);
for (const name of expectedWavs) {
  const bytes = await readFile(`dist/audio/piano-demo/${name}`);
  assert.ok(bytes.length > 44, `${name} must contain audio data`);
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WAVE");
}

const index = await readFile("dist/index.html", "utf8");
const jsPaths = [...index.matchAll(/src="\/(assets\/[^"?]+\.js)"/g)].map((match) => match[1]);
const cssPaths = [...index.matchAll(/href="\/(assets\/[^"?]+\.css)"/g)].map((match) => match[1]);
assert.ok(jsPaths.length >= 1, "index.html must reference hashed JavaScript");
assert.ok(cssPaths.length >= 1, "index.html must reference hashed CSS");
for (const path of [...jsPaths, ...cssPaths]) {
  assert.ok((await stat(`dist/${path}`)).size > 0, `${path} must exist and be non-empty`);
}

const sw = await readFile("dist/sw.js", "utf8");
const precache = sw.match(/precacheAndRoute\((\[[\s\S]*?\])\s*,\s*\{\}\)/);
assert.ok(precache, "sw.js must contain the generated precache manifest");
const precacheUrls = [...precache[1].matchAll(/\{url:"([^"]+)"/g)].map((match) => match[1]);
assert.equal(precacheUrls.length, 14);
for (const name of expectedWavs) {
  assert.ok(precacheUrls.includes(`audio/piano-demo/${name}`), `${name} must be precached`);
}
assert.match(sw, /createHandlerBoundToURL\("\/index\.html"\)/);
assert.ok(!sw.includes("clientsClaim"), "existing prompt-update policy must remain intact");

console.log("PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs");
NODE
find dist -type f -exec shasum -a 256 {} \;
```

Expected verifier line: `PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs`. Preserve the complete file/hash inventory; every path must be below `dist/` and no `resource/` path may appear.

- [ ] **Step 4: Confirm the explicit existing hosting target**

Run the pinned read-only command outside the sandbox when required:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting detail --env-id goldear-training-d8elsk5186b9767
```

Expected sanitized facts: environment is online at `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`, default index is `index.html`, and error document is unset (`-`). Stop if authentication has expired, the origin or environment differs, or the CLI requests activation/payment/configuration changes. Never record auth URLs, codes, tokens, cookies, QR data, or account details.

- [ ] **Step 5: Upload only the final `dist/` with all guards**

Run outside the sandbox when required:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html
```

Expected: verification succeeds and all candidate files upload successfully. The command must not contain `--prune`. Do not weaken flags, change source path, or retry against another environment.

- [ ] **Step 6: Byte-compare every remote file and prove root index equality**

Run:

```bash
GOLDEAR_ORIGIN='https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com' node --input-type=module <<'NODE'
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const originText = process.env.GOLDEAR_ORIGIN;
assert.ok(originText, "GOLDEAR_ORIGIN must be the exact CloudBase default URL");
const origin = new URL(originText);
assert.equal(origin.protocol, "https:");
assert.ok(origin.hostname.endsWith(".tcloudbaseapp.com"));

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

const files = (await walk("dist")).sort();
assert.ok(files.length > 0);
for (const file of files) {
  const pathname = relative("dist", file).split(sep).join("/");
  const response = await fetch(new URL(pathname, origin), { cache: "no-store", redirect: "follow" });
  assert.equal(response.status, 200, `${pathname} must return 200`);
  assert.equal(new URL(response.url).protocol, "https:");
  const local = await readFile(file);
  const remote = Buffer.from(await response.arrayBuffer());
  assert.deepEqual(remote, local, `${pathname} must byte-match the candidate`);
}

const localIndex = await readFile("dist/index.html");
const rootResponse = await fetch(new URL("/", origin), { cache: "no-store", redirect: "follow" });
assert.equal(rootResponse.status, 200, "/ must return 200");
assert.equal(new URL(rootResponse.url).protocol, "https:");
assert.deepEqual(Buffer.from(await rootResponse.arrayBuffer()), localIndex, "/ must serve the exact local index.html");

console.log(`PASS: ${files.length} deployed files byte-match ${origin.origin}; / serves the exact local index.html over HTTPS`);
NODE
```

Expected: every current `dist/` file byte-matches and `/` serves exact `dist/index.html` over HTTPS. Any mismatch blocks browser and device acceptance.

- [ ] **Step 7: Run the platform-aware remote Chromium smoke**

Run a fresh context without retaining or printing cookie values:

```bash
GOLDEAR_ORIGIN='https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com' node --input-type=module <<'NODE'
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const originText = process.env.GOLDEAR_ORIGIN;
assert.ok(originText);
const origin = new URL(originText);
const exactSamples = new Set([
  "/audio/piano-demo/tone-28.wav",
  "/audio/piano-demo/tone-34.wav",
  "/audio/piano-demo/tone-40.wav",
  "/audio/piano-demo/tone-46.wav",
  "/audio/piano-demo/tone-52.wav",
  "/audio/piano-demo/tone-58.wav",
  "/audio/piano-demo/tone-64.wav",
]);
const browser = await chromium.launch({ headless: true, args: ["--disable-audio-output"] });
const context = await browser.newContext({ serviceWorkers: "allow" });
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push({ text: message.text(), location: message.location() });
});
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  const initialResponse = await page.goto(origin.href, { waitUntil: "domcontentloaded" });
  assert.ok(initialResponse);
  assert.equal(initialResponse.status(), 404);
  assert.equal(await page.title(), "风险提醒");
  const continueButton = page.getByRole("button", { name: /确定访问/ });
  await continueButton.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const element = document.querySelector("#submitBtn");
    return Boolean(element) && !element.disabled;
  });
  await continueButton.click();
  await page.getByText("金耳朵").waitFor({ state: "visible" });
  await page.waitForLoadState("networkidle");

  const manifest = await page.evaluate(async () => {
    const response = await fetch("/manifest.webmanifest", { cache: "no-store" });
    if (!response.ok) throw new Error(`manifest returned ${response.status}`);
    return response.json();
  });
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.icons.length, 2);

  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!await page.evaluate(() => Boolean(navigator.serviceWorker.controller))) {
    await page.reload({ waitUntil: "networkidle" });
  }
  const sw = await page.evaluate(async () => ({
    ready: (await navigator.serviceWorker.ready).active?.scriptURL ?? null,
    controller: navigator.serviceWorker.controller?.scriptURL ?? null,
  }));
  assert.ok(sw.ready?.endsWith("/sw.js"));
  assert.ok(sw.controller?.endsWith("/sw.js"));

  await page.getByRole("button", { name: /调内音级/ }).click();
  const sampleResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return response.request().method() === "GET" && url.pathname.startsWith("/audio/piano-demo/");
  });
  await page.getByRole("button", { name: "开始训练" }).click();
  const response = await sampleResponse;
  const samplePath = new URL(response.url()).pathname;
  assert.equal(response.status(), 200);
  assert.ok(exactSamples.has(samplePath));
  await page.getByRole("button", { name: "1级" }).waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "1级" }).click();
  await page.getByText("答案已保存").waitFor({ state: "visible" });

  const appConsoleErrors = consoleErrors.filter((entry) => {
    return !(entry.text === "Failed to load resource: the server responded with a status of 404 (Not Found)" && entry.location?.url === origin.href);
  });
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(appConsoleErrors, []);
  console.log(`PASS: CloudBase default-domain flow remote PWA smoke at ${origin.origin}; sample ${samplePath}`);
} finally {
  await context.close();
  await browser.close();
}
NODE
```

Expected: the first fresh navigation records the known CloudBase warning page, the official continue flow reaches GoldEar, Service Worker ready/controller both end in `/sw.js`, a sample from the exact seven-file subset returns `200`, the answer becomes visible, save feedback appears, and there are no app-attributable console/page errors. The warning page's disclosed initial `404` console noise is not an app error and must remain described accurately.

- [ ] **Step 8: Reconfirm post-upload hosting and repository boundaries**

Run:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting detail --env-id goldear-training-d8elsk5186b9767
git rev-parse HEAD
git diff --quiet
git diff --cached --quiet
git status --short
git ls-files resource
find dist -type f -exec shasum -a 256 {} \;
```

Expected: hosting remains online at the same origin; candidate HEAD is unchanged; both diff checks exit `0`; only `?? resource/` appears; final hashes equal the pre-upload inventory.

- [ ] **Step 9: Run two-stage independent deployment review**

The specification reviewer must confirm candidate identity, fresh gates, full artifact inventory, exact CLI/environment/guards, absence of `--prune`, remote byte equality, root equality, and accurate default-domain warning handling. The quality reviewer must check that credentials and cookie values are absent, `resource/` remained outside Git and `dist/`, remote mutations stayed within static upload, and Gate 1 is still unpassed. Fix and re-review every Critical or Important finding before Task 3.

---

### Task 3: Record Evidence and Hand Off Real-Device Acceptance

**Files:**
- Modify: `docs/deployment/cloudbase-human-gate.md`
- Modify: `docs/verification/gate-1.md`
- Modify: `docs/verification/gate-1-device-matrix.md`

**Interfaces:**
- Consumes: the literal Task 1 candidate SHA, Task 2 timestamp/hashes/results, confirmed iOS root-cause evidence, and Simon Air user observations.
- Produces: an auditable deployment record and precise Safari/PWA acceptance handoff without prematurely passing Gate 1.

- [ ] **Step 1: Capture literal evidence values without changing source or cloud state**

Run:

```bash
git rev-parse HEAD
date '+%Y-%m-%d %H:%M:%S %Z (%z)'
node --version
npm --version
shasum -a 256 package-lock.json
find dist -type f -exec shasum -a 256 {} \;
git status --short
```

Record the literal outputs. Do not use a symbolic branch name in place of the candidate SHA and do not infer test counts or artifact hashes from the previous deployment.

- [ ] **Step 2: Update the deployment record**

In `docs/deployment/cloudbase-human-gate.md`:

- replace the old candidate SHA, tool identity, lockfile hash, deployment timestamp, complete artifact hash list, current test counts, current PWA output size, and remote file count with Task 2 literal evidence;
- state that the code change is limited to best-effort `navigator.audioSession.type = "playback"` before the first `AudioContext` construction;
- record the genuine focused RED and GREEN results, full `npm run check`, final `npm run build`, local verifier, guarded upload, remote byte equality, and platform-aware Chromium smoke;
- retain the exact existing environment/origin, root-only navigation boundary, known warning interstitial, rollback procedure, demo/license limitation, and `Gate 1 remains NOT PASSED` language;
- do not claim iPhone acceptance until the user has actually completed both modes.

- [ ] **Step 3: Append the implementation and deployment evidence to Gate 1**

Append a section titled `## iOS Audio Session playback fix and redeployment` to `docs/verification/gate-1.md`. It must include:

- Simon Air / iOS `26.6.2`, Safari UA-reported `Version/26.6.1`, both Safari and installed-PWA original no-sound reproduction, and confirmation that other device audio worked;
- the inspector observation `navigator.audioSession.type === "auto"`;
- the unsuccessful post-context category change and why it is excluded;
- the successful pre-context `playback` diagnostic experiment;
- exact focused RED, GREEN, integration, full-gate, build, local artifact, guarded upload, remote-byte, and Chromium-smoke command results;
- literal candidate SHA, deployment timestamp, exact origin, and retained Gate 1 `NOT PASSED` status;
- explicit statement that playback watchdogs, second backends, exercise/state changes, sample changes, native packaging, and broader MVP changes were not introduced.

- [ ] **Step 4: Update only the deployed-candidate handoff in the device matrix**

In `docs/verification/gate-1-device-matrix.md`, replace only the preview workflow's deployed candidate SHA and timestamp with Task 2 literal evidence before user testing. Keep all four required device rows and all 36 acceptance cells `PENDING`; retain the exact CloudBase origin and the rule that desktop WebKit cannot substitute for iPhone evidence.

- [ ] **Step 5: Verify and commit the evidence-only document change**

Run:

```bash
rg -n "Gate 1 status: \*\*NOT PASSED\*\*|Gate 1 remains `NOT PASSED`|Gate 1: `NOT PASSED`" docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
rg -n "goldear-training-d8elsk5186b9767|https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com" docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
git diff --check
git diff -- docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
git status --short
git add docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
git diff --cached --check
git diff --cached --name-only
git commit -m "docs: record iOS audio playback deployment"
```

Expected staged paths are exactly the three evidence documents; `resource/` remains untracked and absent from the index.

- [ ] **Step 6: Perform Simon Air Safari acceptance**

Ask the user to test the exact deployed origin in Safari after accepting the CloudBase warning page and any in-app update prompt. If an old Service Worker still controls the origin, clear this origin's Safari website data and reload before evaluating. The user must confirm both:

1. Settings -> `播放诊断音` produces audible sound and returns the button from disabled to enabled after actual playback completion.
2. A scale-degree session starts audibly, completes one full question, reveals an answer button after actual audio completion, accepts an answer, and shows `答案已保存`.

Record literal PASS/FAIL observations, date, tester, exact origin, and device/iOS identity. Do not convert a failure into completion by adding a timeout or synthetic event.

- [ ] **Step 7: Perform Simon Air installed-PWA acceptance**

Ensure the home-screen PWA has activated the new Service Worker; remove/reinstall it only if the old candidate remains active. Repeat the same two checks: audible diagnostic playback with genuine completion, then one audible full question through saved answer feedback. Record literal PASS/FAIL evidence separately from Safari.

- [ ] **Step 8: Update Simon Air evidence without passing the whole matrix**

After the user's two literal results, append them to the latest-GA Safari and installed-PWA evidence cells or an adjacent clearly linked evidence note, as appropriate to the matrix's OS classification at execution time. Update acceptance items 1 and 2 only when their complete evidence exists. Leave interruption, persistence, offline, replay, feedback-stop, iOS 17.x, and any other unexecuted cells `PENDING`; keep overall Gate 1 `NOT PASSED`.

Verify and commit only the resulting evidence changes:

```bash
git diff --check
git status --short
git add docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
git diff --cached --check
git diff --cached --name-only
git commit -m "docs: record Simon Air audio acceptance"
```

Expected staged paths are limited to the evidence documents that actually changed; `resource/` remains untracked and absent from the index.

- [ ] **Step 9: Final independent review and handoff**

The final reviewer must verify the code and docs commits are distinct, all dynamic evidence is literal, the deployed SHA matches the verified build, the iPhone results were not inferred from desktop automation, and no pending matrix requirement was silently promoted. The handoff must state the two Simon Air mode results, remaining Gate 1 cells, license/demo boundary, and that native application packaging remains a separately planned post-browser-acceptance phase.
