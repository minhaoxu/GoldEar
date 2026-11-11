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
- Candidate commit: `4cde58b307a8e024a7c1df5176877dc4f7dd2ed5`
- Node/npm versions: `node v22.23.1`, `npm 10.9.8`
- `package-lock.json` SHA-256: `ea5c830e1c6441dd685134481e47819c80bd6a538fed75183cec1dbdcf0c0d99`
- Deployment time: `2026-11-11 10:13:47 CST (+08:00)`
- Default HTTPS origin: `https://goldear-training-d8elsk5186b9767-1254803945.tcloudbaseapp.com`
- Upload source: `./dist`
- Upload guards: `--verify --safe --entry index.html`
- Destructive pruning: not used; `--prune` was absent
- Evidence docs commit: not created yet; any later docs-only evidence commit is
  distinct from the deployed candidate above and must not be conflated with it

## Candidate Artifact

Complete `find dist -type f -exec shasum -a 256 {} \;` output for the deployed
candidate:

```text
c86388dcb97f3dec633e0a182417e425a6e9adfdb5bb5869f3e9428b5e61ab1e  dist/index.html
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
f312721d8cd4b9b2d1f1c56d32b9eb57e50a5301ce49bc6af7f074ad463487ba  dist/assets/index-BX1E-d91.js
17bcc17d60dc78f927834b880c39649b03af46fd1f5cdbb8c42c5ae2b515dce9  dist/assets/workbox-window.prod.es5-Bd17z0YL.js
9f8fb217b7a9cb838ac77e23140dccb716d990f21ece6eb8969c4ca1c955b865  dist/assets/index-DQN4oEq0.css
08489fc8e0db928bce1730454a311874ba2a7a78a8898f12a0ec35b9d14c695a  dist/sw.js
```

`resource/` remained untracked, absent from `dist/`, and not uploaded.

## Verification Results

- Repository check: PASS. `master`, `HEAD` matched
  `4cde58b307a8e024a7c1df5176877dc4f7dd2ed5`, tracked and staged diffs were
  clean, and `git status --short` showed only `?? resource/`.
- Fresh build gate: PASS. `npm run check` passed with `23` test files and `233`
  tests passing; the PWA build used `generateSW` with `14` precache entries
  (`272.41 KiB`).
- Fresh candidate build: PASS. `npm run build` regenerated the candidate with
  the same hashed JS/CSS assets, `sw.js`, and exact seven WAVs.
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

Gate 1 remains `NOT PASSED`. The four real-device Safari/PWA rows remain
pending, all 36 device-matrix cells stay `PENDING`, desktop WebKit is not a
substitute for iPhone evidence, and this record does not approve production
sample quality or public redistribution licensing.

## Failure and Rollback

On remote regression, stop Human Gate testing. Rebuild the known candidate
commit `4cde58b307a8e024a7c1df5176877dc4f7dd2ed5`, rerun the local checks, and
redeploy its complete `dist/` with the same guarded command. Never partially
delete cloud paths or use `--prune`; disabling hosting or deleting the
environment requires explicit user approval.
