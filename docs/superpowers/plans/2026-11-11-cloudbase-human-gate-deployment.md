# CloudBase Human Gate Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the reviewed GoldEar Gate 1 PWA from `dist/` to the existing Tencent CloudBase environment's temporary default HTTPS domain, prove the deployed artifact and PWA path, and hand the exact URL to the iPhone Human Gate without treating it as a production launch.

**Architecture:** Build and verify one immutable local candidate, then use the pinned official CloudBase CLI with the explicit environment ID to inspect and upload only `dist/`. Verify the public origin first by byte-comparing every deployed file with the local candidate and then through a new clean Chromium context; keep all cloud credentials out of the repository and leave the four-row iPhone matrix pending for real-device execution.

**Tech Stack:** Node.js `>=22.12.0`, npm, Vite 8.3.5, vite-plugin-pwa 2.0.0, Playwright 1.64.1, Tencent CloudBase static hosting, `@cloudbase/cli@3.9.2`.

## Global Constraints

- Target the existing environment name `goldear-training` and exact environment ID `goldear-training-d8elsk5186b9767`; never rely on an ambient/default environment.
- This is a temporary Human Gate deployment, not a production launch or approval of the demo piano samples for public/production distribution.
- Deploy only a fresh `dist/` produced from the reviewed `master` commit; never upload the repository root or `resource/`.
- `resource/` is user-owned, untracked, and must remain unmodified, unstaged, uncommitted, and undeployed.
- MVP v1 remains piano-only; do not add bass, synth, interval, humming, backend, analytics, custom-domain, CI, Git integration, or native-wrapper work.
- Use only `@cloudbase/cli@3.9.2` through an isolated npm cache at `/private/tmp/goldear-npm-cache`; do not repair or mutate the user's existing `~/.npm` cache.
- CloudBase authentication is interactive. Never record or echo passwords, SMS codes, SecretId, SecretKey, access/session tokens, cookies, QR contents, or browser authorization material.
- Do not create an environment, activate a paid service, bind a custom domain, change a pricing plan, delete remote content, disable hosting, or delete the environment. If CloudBase requests one of these actions, stop for explicit user action/approval.
- The upload command must include `--env-id goldear-training-d8elsk5186b9767`, `--verify`, `--safe`, and `--entry index.html`; do not use `--prune`.
- Gate 1 remains `NOT PASSED` after desktop deployment smoke. Only literal real-device evidence may change the four Safari/PWA matrix rows from `PENDING`.
- No application code change is expected. If a verification failure requires product, Service Worker, sample-manifest, or test-harness code changes, stop this run and create a separate genuine RED -> GREEN TDD task before rebuilding a new candidate.
- Each task receives an independent review before the next task starts. Critical and Important findings must be fixed and re-reviewed; Minors may be recorded for later.

## File Map

- Create: `docs/deployment/cloudbase-human-gate.md` — exact non-secret deployment identity, artifact hashes, public origin, smoke results, failure/rollback notes.
- Modify: `docs/verification/gate-1.md` — append local candidate, CloudBase upload, and remote verification evidence without changing Gate 1 to passed.
- Modify: `docs/verification/gate-1-device-matrix.md` — replace the generic preview handoff with the exact deployed HTTPS origin while leaving all real-device rows/items pending.
- External mutation: CloudBase static-hosting root for `goldear-training-d8elsk5186b9767` — receives the complete local `dist/` only.
- No source, dependency, Vite/PWA configuration, committed piano sample, or `resource/` file is modified.

---

### Task 1: Build and Freeze the Local Deployment Candidate

**Files:**
- Read: `package.json`
- Read: `package-lock.json`
- Read: `vite.config.ts`
- Read: `dist/**` after the fresh build
- No tracked file changes

**Interfaces:**
- Consumes: clean tracked state at the reviewed `master` HEAD and the committed seven-file piano demo subset.
- Produces: one verified local `dist/`, the literal candidate commit SHA, tool versions, lockfile hash, full artifact hashes, and a passing 14-entry precache assertion for later tasks.

- [ ] **Step 1: Confirm repository identity and fail closed on tracked changes**

Run each command from `/Users/simon/playground/GoldEar`:

```bash
git branch --show-current
git rev-parse HEAD
git diff --quiet
git diff --cached --quiet
git status --short
git check-ignore -v resource
git ls-files resource
```

Expected:

- branch is `master`;
- both `git diff --quiet` commands exit 0;
- `git status --short` contains only `?? resource/`;
- `git check-ignore` identifies the repository rule that protects ignored paths only if such a rule exists; because `resource/` is intentionally visible today, an exit 1 is acceptable;
- `git ls-files resource` prints nothing.

Stop if any tracked/staged change exists or if any `resource/` path is tracked. Record the literal `git rev-parse HEAD` output as the candidate commit; do not use a symbolic branch name in later evidence.

- [ ] **Step 2: Record the local build toolchain**

Run:

```bash
node --version
npm --version
shasum -a 256 package-lock.json
```

Expected: Node satisfies `>=22.12.0`; npm exits 0; the lockfile has one SHA-256 line. Record these literal values for Task 5.

- [ ] **Step 3: Run the complete repository gate sequentially**

Run:

```bash
npm run check
```

Expected: ESLint, all Vitest files/tests, TypeScript, and the Vite PWA build pass. The current baseline is 23 test files / 233 tests and a 14-entry PWA precache; a different test count is acceptable only when explained by an already-reviewed commit, never by skips or deleted tests.

- [ ] **Step 4: Produce a fresh candidate after the check build**

Run:

```bash
npm run build
```

Expected: exit 0, `mode generateSW`, and `precache 14 entries`. Vite's normal `emptyOutDir` behavior provides the fresh output; do not manually delete broad paths.

- [ ] **Step 5: Verify manifest, icons, hashed assets, Service Worker, and the exact seven WAVs**

Run this read-only verifier exactly:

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
```

Expected:

```text
PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs
```

- [ ] **Step 6: Capture the complete candidate artifact identity**

Run:

```bash
find dist -type f -exec shasum -a 256 {} \;
```

Expected: every generated file has one hash line and every path begins with `dist/`. Preserve this output in the task report for Task 5; do not commit `dist/`.

- [ ] **Step 7: Review the candidate boundary**

The independent reviewer must confirm:

- the candidate commit is literal and reviewed;
- checks/build/verifier all passed sequentially;
- the artifact list contains exactly the expected application output and seven demo WAVs;
- `resource/` is absent from both Git tracking and `dist/`;
- no tracked file was changed.

Do not continue to CloudBase authentication until the review has no Critical or Important finding.

---

### Task 2: Authenticate and Inspect the Existing CloudBase Hosting Environment

**Files:**
- Read-only external state: CloudBase account and hosting details for `goldear-training-d8elsk5186b9767`
- No repository file changes

**Interfaces:**
- Consumes: the approved Task 1 candidate and user-completed interactive Tencent Cloud authorization.
- Produces: verified CLI version 3.9.2, confirmed existing environment/static-hosting readiness, and the exact default `https://...tcloudbaseapp.com` origin.

- [ ] **Step 1: Request one scoped unsandboxed CLI approval**

The CloudBase CLI must write authenticated state under `/Users/simon/.config/.cloudbase` and may open a browser. Request approval to run the pinned `npx ... tcb` commands outside the filesystem sandbox. Do not change `HOME`, run `sudo`, repair `~/.npm`, or request approval for environment creation/deletion.

- [ ] **Step 2: Prove the pinned CLI version**

Run outside the sandbox:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb --version
```

Expected: the command identifies CloudBase CLI `3.9.2`. If another version runs, stop and diagnose the invocation before authentication.

- [ ] **Step 3: Complete interactive CloudBase login**

Run outside the sandbox with a TTY:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb login
```

The user completes browser/device authorization. Do not copy authentication URLs containing one-time material, QR contents, account details, codes, tokens, cookies, or verbose credential output into chat or evidence. Record only `login succeeded` or the sanitized failure class.

- [ ] **Step 4: Read the explicit environment's hosting details**

Run outside the sandbox:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting detail --env-id goldear-training-d8elsk5186b9767
```

Expected:

- environment is the existing `goldear-training-d8elsk5186b9767`;
- static hosting is already enabled and online;
- output provides the environment's default HTTPS `tcloudbaseapp.com` domain;
- no activation, purchase, plan change, new environment, or custom-domain action is requested.

Treat the exact returned default HTTPS URL as `GOLDEAR_ORIGIN` in Tasks 3-5. It is public, non-secret evidence, but every later command must use the literal returned value rather than a guessed domain. If hosting is disabled or CloudBase asks for activation/payment, stop and ask the user to review and complete that console action explicitly.

- [ ] **Step 5: Confirm the root-only entry boundary**

Inspect the hosting detail output or the CloudBase console's static-hosting basic configuration. Accept the observed default index document `index.html` and empty `ErrorDocument`; record both without credentials. The empty error document is not a blocker: all MVP product and PWA entry/navigation use `/`, and React view changes do not change the browser URL. Do not use an undocumented API or request a console mutation to set an error document. History sub-route fallback is deferred until the app adds URL routing, when CloudBase redirect/error-page support must be designed and validated.

- [ ] **Step 6: Review authentication and environment scope**

The independent reviewer must confirm that CLI version, explicit environment ID, hosting readiness, default HTTPS origin, default index `index.html`, and the observed empty error document are evidenced without credentials. The root-only boundary and deferred history sub-route fallback must be explicit. No upload or billable mutation may have occurred in this task.

---

### Task 3: Upload Only the Verified Candidate and Prove the Remote Bytes

**Files:**
- Read: `dist/**`
- External mutation: hosting root of `goldear-training-d8elsk5186b9767`
- No repository file changes

**Interfaces:**
- Consumes: the exact Task 1 `dist/`, approved Task 2 environment/origin, and unchanged candidate commit/artifact hashes.
- Produces: one safe verified CloudBase upload whose public files byte-match the local candidate and whose `/` serves the exact local `index.html` over HTTPS.

- [ ] **Step 1: Reconfirm local candidate immutability immediately before upload**

Run:

```bash
git rev-parse HEAD
git diff --quiet
git diff --cached --quiet
git status --short
find dist -type f -exec shasum -a 256 {} \;
```

Expected: commit and all hashes exactly match Task 1, tracked state remains clean, and status still contains only `?? resource/`. If any identity differs, stop and repeat Task 1 with a new candidate; never upload a mixed artifact.

- [ ] **Step 2: Deploy the complete `dist/` with the guarded command**

Run outside the sandbox from the repository root:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html
```

Expected: upload and verification succeed for the explicit environment. Confirm the actual invocation contains no `--prune`. Do not retry with a broader source path or weaken `--safe`/`--verify`; preserve sanitized failure output and diagnose first.

- [ ] **Step 3: Byte-compare every remote file with the local candidate**

Set `GOLDEAR_ORIGIN` to the literal HTTPS origin returned in Task 2, then run this verifier from the repository root:

```bash
node --input-type=module <<'NODE'
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const originText = process.env.GOLDEAR_ORIGIN;
assert.ok(originText, "GOLDEAR_ORIGIN must be the exact Task 2 default URL");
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

Expected: one `PASS` line naming the exact HTTPS origin and root entry proof. This proves `/` serves the exact local `index.html`, and `/index.html`, manifest, icons, hashed JS/CSS, `sw.js`, Workbox runtime, and all seven non-empty RIFF/WAVE bodies are the same reviewed bytes. History sub-route fallback is outside this root-only MVP gate.

- [ ] **Step 4: Inspect the environment after upload**

Run outside the sandbox:

```bash
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting detail --env-id goldear-training-d8elsk5186b9767
```

Expected: hosting remains online on the same exact default origin. Record a sanitized deployment timestamp and result; do not record account or credential output.

- [ ] **Step 5: Review the external mutation and byte proof**

The independent reviewer must confirm the command uploaded `./dist` only, used all four required guards, omitted `--prune`, targeted the exact environment ID, and was followed by complete byte equality plus proof that `/` serves the exact local `index.html` over HTTPS. Stop before browser smoke if any Critical or Important finding remains.

---

### Task 4: Verify the Remote PWA in a Clean Browser Context

**Files:**
- Read-only remote origin: exact `GOLDEAR_ORIGIN` from Task 2
- No repository file changes

**Interfaces:**
- Consumes: Task 3's byte-identical HTTPS deployment.
- Produces: clean-profile evidence for manifest correctness, Service Worker control after reload, exact piano-demo request membership, native sample-backed playback completion, answer persistence feedback, and zero browser/page errors.

- [ ] **Step 1: Run one clean Chromium PWA smoke against the remote origin**

Set `GOLDEAR_ORIGIN` to the literal Task 2 root origin; product navigation remains at `/`. Then run:

```bash
node --input-type=module <<'NODE'
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const originText = process.env.GOLDEAR_ORIGIN;
assert.ok(originText, "GOLDEAR_ORIGIN must be the exact Task 2 default URL");
const origin = new URL(originText);
assert.equal(origin.protocol, "https:");
assert.ok(origin.hostname.endsWith(".tcloudbaseapp.com"));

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
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  await page.goto(origin.href, { waitUntil: "networkidle" });
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  assert.equal(manifestHref, "/manifest.webmanifest");
  const manifest = await page.evaluate(async () => {
    const response = await fetch("/manifest.webmanifest", { cache: "no-store" });
    if (!response.ok) throw new Error(`manifest returned ${response.status}`);
    return response.json();
  });
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.deepEqual(manifest.icons.map(({ src, sizes, type }) => ({ src, sizes, type })), [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
  ]);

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
  assert.ok(exactSamples.has(samplePath), `${samplePath} must belong to the exact demo subset`);
  await page.getByRole("button", { name: "1级" }).waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "1级" }).click();
  await page.getByText("答案已保存").waitFor({ state: "visible" });

  assert.deepEqual(pageErrors, []);
  assert.deepEqual(consoleErrors, []);
  console.log(`PASS: clean remote PWA smoke at ${origin.origin}; sample ${samplePath}`);
} finally {
  await context.close();
  await browser.close();
}
NODE
```

Expected: one `PASS` line, no console/page errors, a non-null controlling `/sw.js`, and a sample path in the exact committed seven-WAV set. The new browser/context provides a clean profile; the null-output flag avoids this macOS host's known hardware render-clock defect while retaining real fetch, decode, native scheduling, and `onended` behavior.

- [ ] **Step 2: Do not overclaim WebKit or iPhone coverage**

Record that this task does not pass desktop WebKit online audio and does not replace any of the four real-iPhone rows. The approved automated WebKit offline limitation and the online host render-clock limitation remain Human Gate items for iPhone Safari/PWA.

- [ ] **Step 3: Review the browser evidence**

The independent reviewer must verify that the smoke used the public HTTPS origin in a fresh context, asserted manifest fields/icons, reloaded until SW-controlled, requested only the exact demo subset, reached a real post-playback answer, saved feedback, and left the device matrix untouched.

---

### Task 5: Record Deployment Evidence and Hand Off the iPhone Matrix

**Files:**
- Create: `docs/deployment/cloudbase-human-gate.md`
- Modify: `docs/verification/gate-1.md`
- Modify: `docs/verification/gate-1-device-matrix.md`

**Interfaces:**
- Consumes: literal outputs approved in Tasks 1-4.
- Produces: a credential-free deployment record and an exact iPhone Safari/PWA handoff; Gate 1 status stays `NOT PASSED`.

- [ ] **Step 1: Create the exact deployment record**

Create `docs/deployment/cloudbase-human-gate.md` with these sections and literal observed values from Tasks 1-4:

```markdown
# CloudBase Human Gate Deployment

## Scope

Temporary technical acceptance deployment only. This is not a production
launch and does not approve the demo piano samples for public/production use.
All MVP product and PWA entry/navigation use `/`. The default index document is
`index.html`; the observed error document is empty and does not block this gate.
History sub-route fallback is deferred until URL routing is introduced and
CloudBase redirect/error-page support is designed and validated.

## Deployment Identity

- Environment name: `goldear-training`
- Environment ID: `goldear-training-d8elsk5186b9767`
- CloudBase CLI: `@cloudbase/cli@3.9.2`
- Candidate commit: the literal Task 1 SHA
- Node/npm versions: the literal Task 1 versions
- `package-lock.json` SHA-256: the literal Task 1 hash
- Deployment time: the literal timestamp including `+08:00`
- Default HTTPS origin: the literal Task 2 `tcloudbaseapp.com` URL
- Upload source: `./dist`
- Upload guards: `--verify --safe --entry index.html`
- Destructive pruning: not used

## Candidate Artifact

Include the complete literal `find dist -type f -exec shasum -a 256 {} \;`
output from Task 1. State that `resource/` was untracked, absent from `dist/`,
and not uploaded.

## Verification Results

Record PASS/FAIL and the sanitized command summary for: repository check,
fresh build, local artifact verifier, hosting detail, guarded upload, remote
byte comparison, `/` serving the exact local `index.html` over HTTPS, and clean
Chromium PWA smoke. Record the observed empty error document as a non-blocking
root-only boundary; this record provides no history sub-route fallback proof.

## Known Acceptance Boundary

Gate 1 remains NOT PASSED. The four real-device Safari/PWA rows remain pending.
Desktop WebKit is not substituted for iPhone evidence. Demo-sample production
quality and public redistribution licensing are not approved by this record.

## Failure and Rollback

On remote regression, stop Human Gate testing. Rebuild the known candidate
commit, rerun the local checks, and redeploy its complete `dist/` with the same
guarded command. Never partially delete cloud paths or use `--prune`; disabling
hosting or deleting the environment requires explicit user approval.
```

Replace every descriptive `literal Task ...` phrase with the actual non-secret value or output before saving. Do not leave marker text and do not include login/account/credential output.

- [ ] **Step 2: Append the deployment evidence to Gate 1 verification**

Append a `## CloudBase temporary Human Gate deployment` section to `docs/verification/gate-1.md`. Record:

- candidate commit and timestamp;
- pinned CLI version and explicit environment ID;
- local `npm run check`, fresh build, and artifact verifier results;
- 14 precache entries and exact seven WAV names;
- the guarded upload command shape, explicitly noting `--prune` was absent;
- the public HTTPS origin;
- byte-equality results and proof that `/` serves the exact local `index.html` over HTTPS;
- the default index `index.html`, observed empty error document, root-only product/PWA navigation, and deferred history sub-route fallback;
- clean Chromium manifest/SW/sample-backed playback/save results;
- the exact remaining iPhone/WebKit boundary and `Gate 1: NOT PASSED`.

Use sanitized summaries, not CloudBase login output.

- [ ] **Step 3: Put the exact public URL into the device handoff**

In `docs/verification/gate-1-device-matrix.md`:

- keep the heading status `Gate 1 status: **NOT PASSED**`;
- keep all four device rows and all 36 item cells `PENDING`;
- add the exact Task 2 HTTPS origin, deployed candidate commit, and deployment timestamp to `Preview Workflow`;
- tell the tester to activate any in-app update prompt before evaluation and, if an old SW still controls the origin, clear that origin's Safari website data and reinstall the PWA;
- keep the existing nine Safari/PWA acceptance items and evidence rules unchanged;
- explicitly add the remaining decision that the user must either provide an iOS 17.x device or record that row as unavailable, and must approve moving the desktop WebKit online real-audio completion item to real-iPhone acceptance.

Do not mark a row PASS based on Tasks 1-4.

- [ ] **Step 4: Verify the documentation diff and protected paths**

Run:

```bash
git diff --check
git diff --name-only
git status --short
git ls-files resource
```

Expected:

- no whitespace errors;
- the only tracked changes are `docs/deployment/cloudbase-human-gate.md`, `docs/verification/gate-1.md`, and `docs/verification/gate-1-device-matrix.md`;
- `resource/` remains the only unrelated untracked path;
- `git ls-files resource` prints nothing.

- [ ] **Step 5: Run the final verification appropriate to docs-only evidence**

Do not rebuild after merely writing evidence because that would create a different unrecorded candidate lifecycle. Re-run the read-only local artifact verifier from Task 1 and the remote byte verifier from Task 3 against the exact origin. Expected: both PASS and hashes remain identical to the recorded candidate.

- [ ] **Step 6: Obtain final independent review**

The reviewer checks all Tasks 1-5 against `docs/superpowers/specs/2026-11-11-cloudbase-human-gate-deployment-design.md`, verifies no credential/resource leakage, and confirms evidence does not claim Human Gate completion, production launch, license approval, or desktop-WebKit substitution. Fix and re-review every Critical or Important finding.

- [ ] **Step 7: Commit only the reviewed evidence**

Run:

```bash
git add docs/deployment/cloudbase-human-gate.md docs/verification/gate-1.md docs/verification/gate-1-device-matrix.md
git diff --cached --check
git diff --cached --name-only
git commit -m "docs: record CloudBase Human Gate deployment"
git status --short
```

Expected: the cached file list contains exactly the three documentation files, the commit succeeds, and final status contains only `?? resource/`.

- [ ] **Step 8: Hand the exact origin and device checklist to the user**

Report the literal HTTPS origin, deployed candidate commit, local/remote/browser verification summary, and the fact that Gate 1 remains pending. Ask only for the iPhone model, exact iOS version, and results/evidence for the existing nine-item Safari/PWA checklist. Native wrapping remains out of scope until the browser and device Human Gate is accepted.
