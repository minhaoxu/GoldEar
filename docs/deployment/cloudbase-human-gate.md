# CloudBase Human Gate Deployment

## Current workspace path override (2026-12-14)

The historical evidence below records commands as they were executed before the
workspace reorganization and must not be rewritten. For any future deployment
from the current repository layout:

- run the build from the repository root with `npm run build:pwa`;
- treat `./apps/pwa/dist` as the only PWA upload source;
- replace a historical operational argument `./dist` with
  `./apps/pwa/dist` in the guarded CloudBase command;
- keep the exact environment ID, pinned CLI, `--verify --safe --entry
  index.html`, and no-`--prune` rules unchanged;
- keep `resource/` outside the build, Git, and upload.

This workspace-reorganization change did not redeploy CloudBase. The deployed
candidate and byte-match evidence recorded below remain historical facts for
the earlier commit.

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
- Candidate commit: `f7236617ee5881f040c165e8df07a88e37524d9f`
- Node/npm versions: `node v22.23.1`, `npm 10.9.8`
- `package-lock.json` SHA-256: `ea5c830e1c6441dd685134481e47819c80bd6a538fed75183cec1dbdcf0c0d99`
- Deployment time: `2026-11-12 10:07:58 CST (+0800)` from the Task 2 deploy-emitted backup path `.cloudbase-backup/1794449278288/`
- Default HTTPS origin: `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Upload source: `./dist`
- Upload guards: `--verify --safe --entry index.html`
- Destructive pruning: not used; `--prune` was absent
- Evidence docs commit: `bf34a64e5075ba16b0e3f42c9be73e00f382351b`
  (`docs: record iOS audio playback deployment`), which is a later docs-only
  evidence commit and is distinct from the deployed candidate
  `f7236617ee5881f040c165e8df07a88e37524d9f`

## iOS Audio Session Scope

The deployed code change is limited to the approved best-effort browser
boundary: set `navigator.audioSession.type = "playback"` immediately before the
first `AudioContext` construction when the optional API exists, while
continuing with the browser default if the API is absent or the assignment
throws. No playback watchdogs, second playback backends, exercise or state
changes, sample changes, native packaging, or broader MVP expansion were
introduced.

## Candidate Artifact

Complete `find dist -type f -exec shasum -a 256 {} \;` output for the deployed
candidate:

```text
91ca0e48110a695c193edcdc4feb4e8bb2781bf7e9a1cc8dcadbaa6c3a748f55  dist/index.html
39c2e6ae44c3f29666f6a328b6523bf13a053a1d95c74af8ddea82b1045b0b6e  dist/workbox-2fbc6a65.js
2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538  dist/audio/piano-demo/tone-28.wav
189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb  dist/audio/piano-demo/tone-64.wav
1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694  dist/audio/piano-demo/tone-58.wav
fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f  dist/audio/piano-demo/tone-52.wav
e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c  dist/audio/piano-demo/tone-46.wav
a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d  dist/audio/piano-demo/tone-40.wav
14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34  dist/audio/piano-demo/tone-34.wav
8d750b4412f5272aaed72457971ca9983e11693b4dc875e953f1ab8471b76653  dist/icons/icon-192.png
981c72f9405166f86d371ee90e085ceceb79232f635fea0411acf50a1c65f581  dist/icons/source.svg
a2ba33a536b2ad2f1a7429c683ee5b676b6e131e8f1a0c07dce5d207f1d9b583  dist/icons/icon-512.png
2e83ee85a67de14987a07ae8f647228ec4fe25d96756a1ea577a8f7c129305a0  dist/manifest.webmanifest
697f57003fb90a8ba52097c6d82552f76c5d1562e40e5288394e96dfa48ad60c  dist/assets/index-DyJv-ysh.js
17bcc17d60dc78f927834b880c39649b03af46fd1f5cdbb8c42c5ae2b515dce9  dist/assets/workbox-window.prod.es5-Bd17z0YL.js
9f8fb217b7a9cb838ac77e23140dccb716d990f21ece6eb8969c4ca1c955b865  dist/assets/index-DQN4oEq0.css
b99f1908a06508f20d26b30d9e245f589fc92af82679853e698af17646276a5c  dist/sw.js
```

`resource/` remained untracked, absent from `dist/`, and not uploaded.

## Verification Results

- Repository check: PASS. `master`, `HEAD` matched
  `f7236617ee5881f040c165e8df07a88e37524d9f`, tracked and staged diffs were
  clean, and `git status --short` showed only `?? resource/`.
- Focused RED: PASS as evidence. `npm test -- src/app/browser-runtime.test.ts`
  exited `1` with `Test Files  1 failed (1)` and `Tests  2 failed | 1 passed (3)`;
  the failing assertions showed the pre-change order was only `["context"]`
  instead of `["session:playback", "context"]`.
- Focused GREEN: PASS. `npm test -- src/app/browser-runtime.test.ts` exited `0`
  with `Test Files  1 passed (1)` and `Tests  3 passed (3)`.
- Integration evidence: PASS.
  `npm test -- src/app/browser-runtime.test.ts src/app/App.test.tsx src/audio/audio-engine.test.ts src/audio/sample-loader.test.ts`
  passed with `Test Files  4 passed (4)` and `Tests  34 passed (34)`.
- Fresh build gate: PASS. `npm run check` passed with `24` test files and `236`
  tests passing; the PWA build used `generateSW` with `14` precache entries
  (`272.49 KiB`).
- Fresh candidate build: PASS. `npm run build` regenerated the candidate with
  `dist/index.html` at `0.58 kB` (`gzip: 0.36 kB`),
  `dist/assets/index-DQN4oEq0.css` at `4.02 kB` (`gzip: 1.51 kB`),
  `dist/assets/workbox-window.prod.es5-Bd17z0YL.js` at `5.65 kB` (`gzip: 2.20 kB`),
  `dist/assets/index-DyJv-ysh.js` at `268.77 kB` (`gzip: 84.17 kB`), plus the
  exact seven WAVs and generated `sw.js`.
- Local artifact verifier: PASS.
  `PASS: manifest, icons, hashed assets, 14 precache entries, and exact 7 WAVs`
- Hosting detail: PASS. Environment
  `goldear-training-d8elsk5186b9767` was online at
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`,
  with default index document `index.html` and error document `-`.
- Guarded upload: PASS. The approved command shape was
  `npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html`;
  `--prune` was not used.
- Remote byte comparison: PASS.
  `PASS: 17 deployed files byte-match https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com; / serves the exact local index.html over HTTPS`
- Root HTTPS proof: PASS. `/` served the exact local `dist/index.html` over
  HTTPS, and every deployed file under `dist/` byte-matched the local candidate.
- Chromium remote PWA smoke: platform-aware PASS. The original literal direct
  clean navigation in a fresh Chromium context failed because the CloudBase
  default-domain warning page intercepted the first `navigate`, so this record
  does not claim a literal zero-error clean-navigation pass. In the same fresh
  context, the official one-click `确定访问` flow then passed the original app
  assertions: manifest href `/manifest.webmanifest`, `display: "standalone"`,
  `start_url: "/"`, exact two PNG icons, Service Worker `ready` and controller
  both ending in `/sw.js` after reload, exact seven-WAV subset enforcement,
  real playback completion to a visible answer button, and answer save feedback.
  The pass sample was `/audio/piano-demo/tone-40.wav`.

## Known Acceptance Boundary

CloudBase's temporary default domain currently shows a `风险提醒` interstitial on
the first fresh navigation. Per the official behavior documented at
`https://docs.cloudbase.net/service/alias`, confirming the page sets an
HTTP-only cookie with a dynamic lifetime; only an ICP-filed custom domain
removes the interstitial entirely. The interstitial page itself contributed
disclosed `404` console noise, which was separated from app-attributable errors.

Gate 1 is now `PASSED` under the revised current MVP scope decided by the user
on `2026-11-13`. The targeted audio-session fix was accepted on
`2026-11-13` by tester `Simon` on `Simon Air` / iOS `26.6.2` in both Safari
and installed PWA at exact origin
`https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com` for
deployed candidate `f7236617ee5881f040c165e8df07a88e37524d9f`: in both modes,
`播放诊断音` was audible and returned the button from disabled after genuine
completion, and one full scale-degree question was audible through answer
reveal, submission, and `答案已保存`. The user also literally confirmed PASS in
both modes for interruption and exclusion, explicit resume, restart
persistence, offline restart with cached sample-backed audio plus save and stats
reopen, rapid replay without overlap or queue, and feedback audio stopping on
the next question. Both latest-GA Simon Air rows are therefore PASS; only the
iOS 17 matrix rows are now not required for the current MVP, were not tested,
and are not PASS evidence. Desktop WebKit is not a substitute for
iPhone evidence, and this record does not approve production sample quality,
public redistribution licensing, or native packaging.

## Failure and Rollback

On remote regression, stop Human Gate testing. Rebuild the known candidate
commit `f7236617ee5881f040c165e8df07a88e37524d9f`, rerun the local checks, and
redeploy its complete `dist/` with the same guarded command. Never partially
delete cloud paths or use `--prune`; disabling hosting or deleting the
environment requires explicit user approval.

## 2026-11-14 Interval and Recent-Trends Demo Deployment

This section supersedes the earlier deployed-candidate identity for the current
demo acceptance round. It records deployment only; the earlier Gate 1 evidence
remains historical evidence for the scale-degree and iOS audio baseline.

- Environment name: `goldear-training`
- Environment ID: `goldear-training-d8elsk5186b9767`
- Default HTTPS origin:
  `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Deployed candidate: `262a7fd5c9d06dd3432fe0c4353cd67598384fb0`
- Deployment time: `2026-11-14 18:29:32 CST (+0800)`
- CLI: `@cloudbase/cli@3.9.2`
- Upload source: `./dist`
- Upload result: `17` files found and `17` files uploaded successfully
- Deployment backup: `.cloudbase-backup/1794651693187/`
- Upload guards: `--verify --safe --entry index.html`
- Destructive pruning: not used; `--prune` was absent
- `resource/` remained untracked, was absent from `dist/`, and was not uploaded

The guarded deployment command was:

```text
npx --cache /private/tmp/goldear-npm-cache --yes --package @cloudbase/cli@3.9.2 tcb hosting deploy ./dist --env-id goldear-training-d8elsk5186b9767 --verify --safe --entry index.html
```

Post-deployment verification:

- Remote-byte verification: PASS. All `17` deployed files byte-match the local
  `dist/`, and `/` serves the exact local `dist/index.html` over HTTPS.
- Remote Chromium PWA smoke: PASS after completing the CloudBase default-domain
  `风险提醒` confirmation flow. The manifest, Service Worker, exact seven-WAV
  set, real audio completion, answer availability, and answer-save feedback all
  passed. The sampled asset was `/audio/piano-demo/tone-40.wav`.
- Hosting configuration remained online with default index document
  `index.html` and error document `-`.
- Local candidate gate before deployment: `npm run check` passed with `344/344`
  tests and a successful TypeScript/Vite/PWA build; `npm run e2e` passed `13`
  tests with the one unchanged WebKit offline-reload skip.

Device acceptance is still pending for this candidate. The required next step
is user verification on iPhone in both Safari and the installed PWA, covering
the newly deployed interval training and recent-training trend/reset flows.
This demo deployment is not evidence of piano-sample redistribution licensing,
native packaging acceptance, or public production approval.

If this candidate regresses remotely, stop device acceptance and redeploy the
complete known candidate `262a7fd5c9d06dd3432fe0c4353cd67598384fb0` from a
fresh verified build using the same guarded command. Do not use `--prune` or
partially delete hosted paths.
