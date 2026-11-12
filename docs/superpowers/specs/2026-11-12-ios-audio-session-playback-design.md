# iOS Audio Session Playback Design

## Goal

Make GoldEar's existing Web Audio piano playback audible on the supported
iPhone Safari and installed-PWA paths without changing exercise behavior,
timing, persistence, samples, or desktop-browser behavior.

## Confirmed Evidence

- Device: Simon Air, iOS 26.6.2.
- The failure reproduced in both Safari and the installed PWA with the device
  unmuted and other phone/music audio working.
- A question reached the answer screen while remaining inaudible. Sample load,
  decode, Web Audio clock progress, scheduled-node completion, and the session
  transition out of `playing` therefore completed.
- Fully quitting Safari and typing the HTTPS origin again did not restore
  sound, excluding a one-tab transient state as the primary explanation.
- Safari Web Inspector reported `navigator.audioSession.type === "auto"`.
- Changing the type after an existing `AudioContext` had already been created
  caused the diagnostic playback to remain pending. That ordering is not an
  acceptable implementation.
- After a reload, setting `navigator.audioSession.type = "playback"` before the
  first `AudioContext` was created made the existing GoldEar diagnostic tone
  audible. This is the required initialization order.

## Chosen Design

`createBrowserAudio()` remains the single browser-audio construction boundary.
Immediately before `new AudioContext()`, it will feature-detect the Audio
Session API and set its type to `playback` when supported. Audio context
construction, sample loading, decoding, scheduling, gain, cancellation, and
completion remain unchanged.

The feature detection must be safe for browsers whose `Navigator` type or
runtime object has no `audioSession`. A missing API is a supported no-op, not
an error. If the API exists but assigning `playback` throws, audio construction
must continue with the browser default so a non-standard optional API cannot
make previously working browsers unable to start.

The setting occurs only when GoldEar lazily creates its one browser audio
engine from a direct Start or diagnostic gesture. The design does not cycle
session categories, change the category after context creation, or add
visibility/background recovery behavior. Those are separate follow-ups only
if the confirmed minimal fix later regresses.

## Error and UI Behavior

No UI copy or state transition changes. Existing start and diagnostic error
handling remains authoritative. GoldEar will not use a timeout to pretend that
inaudible playback completed, because question integrity depends on actual
audio-node completion.

## TDD and Verification

Add focused browser-runtime tests before production code:

1. When a writable Audio Session API exists, `playback` is assigned before the
   `AudioContext` constructor runs.
2. When the API is absent, browser audio construction continues unchanged.
3. When assignment throws, browser audio construction still continues.

The new tests must be observed RED for the missing initialization and then
GREEN after the minimal implementation. Run the focused tests, the repository
`npm run check` gate, the production build/PWA artifact verifier, and the
remote byte/browser checks after guarded deployment.

Final acceptance requires the same iPhone to hear the diagnostic tone and one
complete scale-degree question in both Safari and installed-PWA modes. The
four-row device matrix and Gate 1 remain `NOT PASSED` until their existing
evidence requirements are completed; this fix alone does not pass the gate.

## Deployment Boundary

Deploy only a freshly verified `dist/` to the existing CloudBase environment
`goldear-training-d8elsk5186b9767` with the established guarded command. Do not
use `--prune`, create cloud resources, bind a domain, alter `resource/`, or
expand the piano-only MVP. Demo audio quality and public redistribution
licensing remain outside this technical fix.

## Non-Goals

- HTML `<audio>` fallback or a second playback backend.
- Audio Session category cycling or WebKit-process recovery.
- Playback watchdogs or synthetic completion.
- Changes to exercise generation, answer scoring, persistence, feedback, WAV
  selection, PWA navigation, or native packaging.
