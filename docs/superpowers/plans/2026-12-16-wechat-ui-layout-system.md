# GoldEar WeChat UI Layout System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Systematically stabilize button text alignment, dynamic control widths, form-control baselines, page rhythm, and responsive layout across all six native WeChat Mini Program pages.

**Architecture:** Put platform-wide box-model and control contracts in `app.wxss`, keep only semantic class hooks in WXML, and restrict page-specific geometry to each page/component WXSS. Lock the contracts with source-level Vitest assertions, then verify actual rendering through WeChat IDE automation screenshots at representative phone widths.

**Tech Stack:** Native WXML/WXSS, TypeScript 6.0.3, Vitest 5.0.5, WeChat Developer Tools `2.02.2612010`, bundled `wechatide` automation `0.3.16`.

## Global Constraints

- Work only in `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity` on `worktree-wechat-mini-parity`.
- Use `docs/superpowers/specs/2026-12-16-wechat-ui-layout-system-design.md` as the approved layout contract.
- Preserve all training, audio, storage, statistics, update, navigation, and copy behavior.
- Do not modify the PWA visual implementation.
- Do not add a UI framework or runtime dependency.
- Every button, choice, and picker touch target remains at least `88rpx`.
- The UI must fit 320, 375, and 430 CSS-pixel phone widths without horizontal overflow.
- Preserve root `project.config.json` and root `project.private.config.json`. If Developer Tools writes a real AppID into tracked `apps/wechat-mini/project.config.json`, first copy it to ignored `apps/wechat-mini/project.private.config.json`, restore only the public `appid` to `touristappid`, and preserve every other local setting.
- Never stage `apps/wechat-mini/project.private.config.json`, a real AppID, CLI/MCP token, or Developer Tools local state.
- Each commit must use explicit file paths and confirm staged paths contain no project config.
- Do not upload, publish, deploy, merge, push, or exit the worktree.
- Every behavior/layout change follows RED, observed failure, GREEN, focused verification, relevant full verification, and commit.

---

### Task 1: Lock the Shared Layout Contract and Fix Global Controls

**Files:**
- Create: `apps/wechat-mini/tests/ui-layout-contract.test.ts`
- Modify: `apps/wechat-mini/miniprogram/app.wxss`

**Interfaces:**
- Consumes: existing warm visual tokens and native WXML controls.
- Produces: one shared box-model/control contract used by every page and source-level assertions that detect regression.

- [x] **Step 1: Write the failing global layout contract test**

Create `ui-layout-contract.test.ts` with a helper that extracts a selector block and assertions equivalent to:

```ts
const appStyle = await readFile(resolve(root, "app.wxss"), "utf8");
expect(rule(appStyle, "button")).toMatch(/box-sizing:\s*border-box/);
expect(rule(appStyle, "button")).toMatch(/margin:\s*0/);
expect(rule(appStyle, "button")).toMatch(/display:\s*flex/);
expect(rule(appStyle, "button")).toMatch(/align-items:\s*center/);
expect(rule(appStyle, "button")).toMatch(/justify-content:\s*center/);
expect(rule(appStyle, "button")).toMatch(/min-width:\s*0/);
expect(rule(appStyle, "button")).toMatch(/min-height:\s*88rpx/);
expect(rule(appStyle, "\.page-shell")).toMatch(/max-width:\s*560px/);
expect(rule(appStyle, "\.choice-grid")).toMatch(/minmax\(0,\s*1fr\)/);
expect(rule(appStyle, "\.choice")).toMatch(/min-height:\s*88rpx/);
expect(rule(appStyle, "\.picker")).toMatch(/min-height:\s*88rpx/);
expect(rule(appStyle, "\.actions button")).toMatch(/flex:\s*1 1 0/);
```

Also assert `.range-field`, `.pill-row button`, `.full-width`, and `@media (max-width: 350px)` exist, and reject `.choice-grid > *` because the WeChat WXSS compiler rejects its universal selector.

- [x] **Step 2: Run RED**

Run:

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts
```

Expected: FAIL because global native button reset, `560px` content width, `minmax(0,1fr)`, `88rpx` choices/pickers, and stable flex basis are absent.

- [x] **Step 3: Implement the shared layout contract**

Update `app.wxss` so the relevant rules contain this behavior:

```css
button {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 88rpx;
  margin: 0;
  padding: 0 28rpx;
  line-height: 1.35;
  text-align: center;
  overflow-wrap: anywhere;
}
.page-shell {
  box-sizing: border-box;
  width: 100%;
  max-width: 560px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 40rpx 32rpx calc(48rpx + env(safe-area-inset-bottom));
}
.choice-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.range-field { min-width: 0; }
.choice { display: flex; align-items: center; gap: 12rpx; min-height: 88rpx; }
.picker { box-sizing: border-box; display: flex; align-items: center; width: 100%; min-height: 88rpx; }
.actions button, .pill-row button { flex: 1 1 0; min-width: 0; }
@media (max-width: 350px) { .page-shell { padding-left: 24rpx; padding-right: 24rpx; } }
```

Keep colors, border radii, disabled states, active/focus states, card rhythm, safe-area padding, and existing class names.

- [x] **Step 4: Run GREEN and the native artifact gate**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts tests/native-pages.test.ts
npm run typecheck --workspace @goldear/wechat-mini
```

Expected: layout contract and native artifact tests pass; TypeScript exits 0.

- [x] **Step 5: Commit only the global layout files**

```bash
git add apps/wechat-mini/tests/ui-layout-contract.test.ts apps/wechat-mini/miniprogram/app.wxss
git diff --cached --name-only
git commit -m "fix: stabilize WeChat control layout"
```

Expected staged paths: exactly the two paths above; no project config.

---

### Task 2: Align Home and Configuration Controls

**Files:**
- Modify: `apps/wechat-mini/tests/ui-layout-contract.test.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/home/home.wxss`
- Modify: `apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml`

**Interfaces:**
- Consumes: Task 1 shared button/choice/picker rules.
- Produces: full-width home cards, selected choice styling, constrained range columns, and stable two-button action rows.

- [x] **Step 1: Add failing home/config template assertions**

Read the three exact WXML/WXSS files and assert:

```ts
expect(homeStyle).toMatch(/\.module-card\s*\{[^}]*width:\s*100%/s);
expect(homeStyle).toMatch(/\.module-card\s*\{[^}]*box-sizing:\s*border-box/s);
expect(scaleTemplate.match(/class="range-field"/g)).toHaveLength(2);
expect(intervalTemplate.match(/class="range-field"/g)).toHaveLength(2);
expect(scaleTemplate).toContain("item.checked ? 'selected' : ''");
expect(intervalTemplate).toContain("item.checked ? 'selected' : ''");
expect(scaleTemplate).toContain("config.questionCount === item ? 'selected' : ''");
expect(intervalTemplate).toContain("config.questionCount === item ? 'selected' : ''");
```

Also assert all three hint labels carry selected-state class expressions.

- [x] **Step 2: Run RED**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts
```

Expected: FAIL on module width, range-field hooks, and selected-state hooks.

- [x] **Step 3: Implement semantic class hooks**

- `home.wxss`: make `.module-card` `box-sizing:border-box`, `width:100%`, `min-width:0`, preserve grid/left alignment, and allow description/action wrapping.
- Both configuration WXML files: add `.range-field` to minimum/maximum wrappers.
- Add `selected` conditionally to repeated checkbox/radio choices and fixed hint radio choices without changing values or event bindings.
- Keep `actions` markup and dynamic busy copy unchanged; Task 1 supplies stable equal widths.

- [x] **Step 4: Verify GREEN and configuration behavior**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts tests/page-models.test.ts tests/native-pages.test.ts
```

Expected: all files pass; candidate order/default configs/copy/event bindings remain unchanged.

- [x] **Step 5: Commit exact home/config paths**

```bash
git add apps/wechat-mini/tests/ui-layout-contract.test.ts apps/wechat-mini/miniprogram/pages/home/home.wxss apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml
git diff --cached --name-only
git commit -m "fix: align WeChat configuration controls"
```

---

### Task 3: Stabilize Training Dynamic States

**Files:**
- Modify: `apps/wechat-mini/tests/ui-layout-contract.test.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/training/training.wxml`
- Modify: `apps/wechat-mini/miniprogram/pages/training/training.wxss`

**Interfaces:**
- Consumes: shared controller-derived `TrainingView` and Task 1 control rules.
- Produces: stable progress/exit header, three-column answer grid, full-width feedback controls, and non-jumping replay/persistence actions.

- [x] **Step 1: Add failing training layout assertions**

```ts
expect(trainingTemplate).toContain('class="training-progress"');
expect(trainingTemplate).toContain('class="training-exit"');
expect(trainingTemplate).toContain('class="card feedback-card"');
expect(trainingTemplate).toContain('class="feedback-control"');
expect(rule(trainingStyle, "\\.training-top")).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\) auto/);
expect(rule(trainingStyle, "\\.answer-grid")).toMatch(/repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
expect(rule(trainingStyle, "\\.feedback-control button")).toMatch(/width:\s*100%/);
```

- [x] **Step 2: Run RED**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts
```

Expected: FAIL because training semantic hooks and grid contracts are absent.

- [x] **Step 3: Implement training layout hooks and page styles**

- Mark progress text, exit button, feedback card, and each feedback control with the exact classes above.
- Use a two-column grid for `.training-top`; progress has `min-width:0` and safe wrapping; exit is `width:auto`, `white-space:nowrap`, `flex:none`.
- Use `repeat(3,minmax(0,1fr))` for `.answer-grid`; every answer button is full track width.
- Make `.feedback-card` and `.feedback-control` grids with consistent gap; feedback buttons fill width; notes render as separate block text.
- Preserve every `wx:if`, binding, disabled expression, and visible string.

- [x] **Step 4: Verify all training state flows**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts tests/page-models.test.ts tests/training-page-flow.test.ts
```

Expected: layout contracts and the full ten-question runtime flow pass.

- [x] **Step 5: Commit the training layout**

```bash
git add apps/wechat-mini/tests/ui-layout-contract.test.ts apps/wechat-mini/miniprogram/pages/training/training.wxml apps/wechat-mini/miniprogram/pages/training/training.wxss
git diff --cached --name-only
git commit -m "fix: stabilize WeChat training layout"
```

---

### Task 4: Make Statistics, Settings, and Update Prompt Responsive

**Files:**
- Modify: `apps/wechat-mini/tests/ui-layout-contract.test.ts`
- Modify: `apps/wechat-mini/miniprogram/pages/statistics/statistics.wxss`
- Modify: `apps/wechat-mini/miniprogram/pages/settings/settings.wxss`
- Modify: `apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.wxss`

**Interfaces:**
- Consumes: existing statistics/settings WXML and Task 1 shared rules.
- Produces: non-squeezed headers, wrapping trend labels/storage text, and narrow-screen update actions.

- [x] **Step 1: Add failing responsive layout assertions**

Assert the exact page/component styles contain:

```ts
expect(rule(statisticsStyle, "\\.statistics-header")).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\) auto/);
expect(rule(statisticsStyle, "\\.statistics-header button")).toMatch(/white-space:\s*nowrap/);
expect(rule(statisticsStyle, "\\.point-copy")).toMatch(/flex-wrap:\s*wrap/);
expect(settingsStyle).toMatch(/overflow-wrap:\s*anywhere/);
expect(rule(updateStyle, "\\.update-prompt")).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\) auto/);
expect(statisticsStyle).toMatch(/@media\s*\(max-width:\s*350px\)/);
expect(updateStyle).toMatch(/@media\s*\(max-width:\s*350px\)/);
```

- [x] **Step 2: Run RED**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts
```

Expected: FAIL on header grids, wrapping, and narrow-screen rules.

- [x] **Step 3: Implement responsive page/component rules**

- Statistics: grid header, nonshrinking reset button, wrapping point copy; ≤350px stack header and make reset width 100%.
- Settings: force card text blocks and `overflow-wrap:anywhere` for storage/asset version strings.
- Update prompt: two-column grid with centered action; ≤350px stack and make button width 100%.
- Do not change reset/update behavior or WXML event bindings.

- [x] **Step 4: Verify GREEN and statistics/settings flows**

```bash
npm run test --workspace @goldear/wechat-mini -- tests/ui-layout-contract.test.ts tests/statistics-page-flow.test.ts tests/native-pages.test.ts
npm run check:wechat
```

Expected: all targeted and full WeChat checks pass; package remains below 1,250,000 bytes.

- [x] **Step 5: Commit responsive surfaces**

```bash
git add apps/wechat-mini/tests/ui-layout-contract.test.ts apps/wechat-mini/miniprogram/pages/statistics/statistics.wxss apps/wechat-mini/miniprogram/pages/settings/settings.wxss apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.wxss
git diff --cached --name-only
git commit -m "fix: make WeChat support pages responsive"
```

---

### Task 5: Inspect Every Page and Dynamic State in the WeChat Simulator

**Files:**
- Create: `.superpowers/sdd/wechat-ui-layout-review.md`

**Interfaces:**
- Consumes: Tasks 1–4 and the locally authorized WeChat IDE project.
- Produces: simulator evidence across pages/states/device widths without committing screenshots or local AppID config.

- [x] **Step 1: Pass the WeChat IDE readiness gate**

Run outside the sandbox:

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/wechatide -c Trae check_wechatide_status --skill-version 0.3.16
```

Expected: compatible `equal`/`agent_ahead`, `loginExpired:false`, and no required CLI token. If local authorization is pending, wait for the user to approve it in Developer Tools; never request an MCP token for `wechatide -c`.

- [x] **Step 2: Open the native project window and query runtime**

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/wechatide -c Trae open_project_window --project /Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity/apps/wechat-mini --window-mode fullMode
/Applications/wechatwebdevtools.app/Contents/MacOS/wechatide -c Trae automation_runtime_info --project /Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity/apps/wechat-mini
```

Expected: current page belongs to `pages/home/home`, compile type is `miniprogram`, and simulator system information is returned.

- [x] **Step 3: Capture the page/device matrix**

Use exact `simulator_set_device`, `simulator_open_page`, `automation_element_action`, `automation_page_action`, and `simulator_screenshot` commands discovered with `--help`. Store screenshots only below `/private/tmp/goldear-wechat-ui-review/`.

Required evidence:

- home at representative narrow/default/wide iPhones;
- both configuration pages at top and after scrolling to actions;
- training playing, awaiting-answer, feedback, persistence retry, completed;
- statistics empty and populated; settings normal and busy/update where safely reproducible.

For every image record page, state, device, image dimensions, overflow result, button centering, equal-width result, and any follow-up fix in `.superpowers/sdd/wechat-ui-layout-review.md`.

- [x] **Step 4: Fix any screenshot-only defect with RED/GREEN**

For each defect, first add one focused assertion to `ui-layout-contract.test.ts`, run it RED, make the minimum WXSS/WXML change, rerun GREEN, then recapture the affected page/device only. Do not batch unrelated speculative tweaks.

- [x] **Step 5: Commit review evidence without screenshots or config**

```bash
git add apps/wechat-mini/tests/ui-layout-contract.test.ts apps/wechat-mini/miniprogram/app.wxss apps/wechat-mini/miniprogram/pages/home/home.wxss apps/wechat-mini/miniprogram/pages/scale-degree-config/scale-degree-config.wxml apps/wechat-mini/miniprogram/pages/interval-config/interval-config.wxml apps/wechat-mini/miniprogram/pages/training/training.wxml apps/wechat-mini/miniprogram/pages/training/training.wxss apps/wechat-mini/miniprogram/pages/statistics/statistics.wxss apps/wechat-mini/miniprogram/pages/settings/settings.wxss apps/wechat-mini/miniprogram/components/update-prompt/update-prompt.wxss
git add -f .superpowers/sdd/wechat-ui-layout-review.md
git diff --cached --name-only
git commit -m "test: record WeChat UI layout review"
```

Skip source paths with no new screenshot-driven change. Expected staged paths never include `project.config.json`, `project.private.config.json`, or screenshot binaries.

---

### Task 6: Full Verification and Independent Review

**Files:**
- Modify: `docs/verification/wechat-mini-program.md`
- Modify: `docs/superpowers/plans/2026-12-16-wechat-ui-layout-system.md`
- Modify: `.superpowers/sdd/wechat-ui-layout-review.md`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: a clean reviewer-ready implementation with accurate remaining device gates.

- [x] **Step 1: Run fresh complete gates**

```bash
npm run check:wechat
npm run test:parity
npm run check
npm run e2e
node scripts/verify-workspace-layout.mjs
node scripts/audit-wechat-package.mjs
git diff --check 9f7d1e3..HEAD
```

Expected: all lint/tests/typechecks/builds pass; PWA E2E remains 13 passed / 1 approved skip; package remains below 1,250,000 bytes.

- [x] **Step 2: Audit repository/config boundaries**

```bash
git status --short
git diff --cached --name-only
git ls-files project.config.json project.private.config.json apps/wechat-mini/project.private.config.json
```

Expected: user's local config changes remain unstaged/uncommitted; no private/root config was added by UI work.

- [x] **Step 3: Obtain read-only independent review**

Review `fc2d836..HEAD` against `docs/superpowers/specs/2026-12-16-wechat-ui-layout-system-design.md`. Categorize Critical/Important/Minor; fix Critical and Important with RED/GREEN tests. Keep actual-device UI acceptance distinct from simulator evidence.

- [x] **Step 4: Update verification evidence and plan state**

Record exact test counts, package bytes, pages/states/devices inspected, resolved findings, current local config boundary, and remaining iPhone real-device visual/listening gates. Mark all completed checkboxes only after fresh evidence exists.

- [x] **Step 5: Commit docs-only final evidence and retain isolation**

```bash
git add docs/verification/wechat-mini-program.md docs/superpowers/plans/2026-12-16-wechat-ui-layout-system.md
git add -f .superpowers/sdd/wechat-ui-layout-review.md
git diff --cached --name-only
git commit -m "docs: record WeChat UI layout verification"
```

Keep `worktree-wechat-mini-parity`. Do not merge, push, upload, deploy, publish, or remove the worktree.
