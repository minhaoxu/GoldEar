# CloudBase Human Gate Deployment Design

## Goal

Deploy the committed Golden Ear Gate 1 PWA to a temporary Tencent CloudBase
static-hosting HTTPS origin that is reachable from iPhone Safari and an
installed home-screen PWA in mainland China.

This deployment exists only to execute the real-device Human Gate. It is not a
production launch, does not approve the demo piano samples for public
distribution, and does not start native iOS packaging.

## Selected Platform

Use Tencent CloudBase static website hosting in a mainland-China environment.
For this gate, use the environment's default `tcloudbaseapp.com` HTTPS domain.
The default domain is appropriate for development and acceptance testing but
must not be treated as a stable production domain because CloudBase documents
development-stage frequency, validity, and stability limitations.

Alternatives are intentionally deferred:

- EdgeOne Makers/Pages adds repository integration and deployment lifecycle
  that the current one-off acceptance deployment does not need.
- COS plus CDN and a custom domain adds DNS, certificate, ICP filing, cache,
  and routing configuration before the product has passed its first device
  gate.
- A locally trusted HTTPS certificate would require installing and trusting a
  development CA on every iPhone and would not represent a public HTTPS origin.

## Deployment Boundary

The deployment consumes the existing production output from `npm run build`:

```text
dist/
```

It does not change application source, audio plans, persistence schemas,
Service Worker behavior, sample manifests, or the seven committed demo WAV
files. The user-owned `resource/` directory remains untracked and is never
uploaded; only files generated under `dist/` are deployed.

Do not connect a Git repository or configure CI for Gate 1. Deployment is an
explicit local operation from the reviewed commit so the exact build under test
is known.

## Authentication and Secrets

Install the CloudBase CLI from the official `@cloudbase/cli` package and use
interactive browser/device-code login:

```text
tcb login
```

The user completes Tencent Cloud authorization locally. Passwords, SMS codes,
SecretId, SecretKey, session tokens, and browser cookies must never be written
to the repository, deployment documents, command output captured for evidence,
or chat.

The CloudBase environment ID and generated public test URL are not secrets and
may be recorded in the Human Gate evidence. No purchase, environment creation,
service activation, custom-domain binding, or other billable cloud mutation is
performed without the user's explicit confirmation in the Tencent Cloud
console.

## User-Provided Inputs

Before deployment, the user provides or confirms:

1. a real-name-verified Tencent Cloud account;
2. one mainland-China CloudBase environment with static hosting enabled;
3. its environment ID;
4. acceptance of any price or quota shown by the CloudBase console;
5. the iPhone model and exact iOS version used for each matrix row;
6. access to both an iOS 17.x device and a device running the latest generally
   available iOS, or an explicit statement that one row remains unavailable;
7. approval to treat Playwright WebKit online real-audio completion as a
   real-iPhone Safari/PWA Human Gate item rather than an automated pass.

## Build and Upload Flow

Deployment is fail-closed and sequential:

1. confirm `HEAD` and verify that the working tree contains no unexpected
   tracked modifications;
2. run `npm run check`;
3. run a fresh `npm run build`;
4. verify the generated manifest, Service Worker, icons, application assets,
   and exact seven `/audio/piano-demo/tone-*.wav` files under `dist/`;
5. authenticate interactively with CloudBase CLI;
6. upload only `dist/` to the selected environment root;
7. confirm the default index document is `index.html` and record the observed
   error-document state; an unset error document does not block this deployment;
8. record the environment ID, public HTTPS URL, Git commit, deployment time,
   and command summaries without credentials.

The implementation plan must pin or record the actual CLI version used. It
must use the official CLI's environment flag explicitly and must not depend on
an ambient default environment.

GoldEar MVP navigation switches React views without changing the browser URL.
All product and PWA entry/navigation use `/`, including the manifest's
`start_url: "/"`. History sub-route fallback is deferred until the app adds URL
routing; CloudBase redirect/error-page support must be designed and validated
then. This gate requires no error-document configuration.

## HTTPS and PWA Verification

Before asking the user to test on iPhone, verify from a clean browser profile:

- the default URL redirects to or directly serves HTTPS;
- `/` serves the exact local `index.html`, and every deployed file byte-matches
  the reviewed local candidate;
- `/index.html`, the web manifest, both icons, application JS/CSS, `sw.js`, and
  all seven demo WAV paths return successful responses;
- response bodies for the WAV paths are non-empty RIFF/WAVE files;
- after one online reload, `navigator.serviceWorker.controller` is non-null;
- the manifest reports `display: "standalone"`, `start_url: "/"`, and the two
  required icons;
- the production UI can start a real piano-backed scale-degree question.

Automated desktop evidence does not replace the iPhone matrix. The published
origin then runs all nine checks in:

- iOS 17.x Safari;
- iOS 17.x installed PWA;
- latest generally available iOS Safari;
- latest generally available iOS installed PWA.

Gate 1 remains `NOT PASSED` until all available rows have explicit evidence and
the required four-row policy is either satisfied or deliberately revised by the
user.

## Cache and Update Handling

Each deployment is built from a known commit. Vite content-hashes application
assets, while the existing PWA update prompt controls Service Worker activation.
Acceptance testers must record whether an update prompt appeared and activate
it before evaluating a new build. If an old build remains controlled, clear the
test origin's website data and reinstall the home-screen PWA rather than
weakening cache assertions.

Do not add cache-busting query parameters, disable the Service Worker, or alter
the PWA update policy solely to make deployment validation pass.

## Failure and Rollback

If upload or origin verification fails, do not start the device matrix. Preserve
the failure evidence, diagnose the exact hosting or build boundary, and retry
only after correction.

Rollback means rebuilding a known prior Git commit and redeploying its complete
`dist/` directory. Do not partially delete or overwrite arbitrary cloud paths.
Because the default domain is temporary, deleting the environment or disabling
hosting is outside the automated workflow and requires explicit user approval.

## Completion Criteria

This deployment task is complete when:

- a reviewed commit has been freshly built and uploaded from `dist/` only;
- the public default HTTPS URL passes the pre-device PWA checks;
- the exact deployment identity is recorded without secrets;
- the user has a concise Safari/PWA checklist for their devices;
- no `resource/`, credential, custom-domain, native-wrapper, or unrelated
  product changes are present.
