# Sample Baseline (Approved Demo Baseline)

This document is the **authoritative local Demo Baseline** for Golden Ear MVP v1.

## Approval basis and scope

- Interactive approval record (not a verbatim transcript; not independently verifiable repository evidence): during Task 1 approval on **2026-11-02**, the user:
  - supplied the 88-file piano pool under `resource/piano/`;
  - removed Bass from the current scope;
  - set MVP v1 to piano-only.
- Approval date: **2026-11-02** (Asia/Shanghai)
- Scope: **local Demo only**, **piano-only**
- Not authorized:
  - public/production redistribution
  - CloudBase deployment
  - any external distribution of bundled audio assets
- Production/public redistribution and CloudBase remain prohibited until **Human Gate 2** clears **piano licensing** with explicit evidence.

## Preferred source pool (user-owned, untracked)

- Source pool location (user-owned; must remain untracked): `resource/piano/`
- Files (verified in this checkout): `tone (1).wav` .. `tone (88).wav` (88 files)
- This repository must not stage, rename, edit, or delete `resource/` files as part of baseline approval.

## Provisional index mapping (not acoustically verified yet)

This mapping is a **provisional convention** used for indexing only. It is **not** yet pitch-verified:

- `tone (1) = A0 / MIDI 21`
- …
- `tone (88) = C8 / MIDI 108`

Pitch verification is required before any “training is correct” claim.

## Approved bounded subset (runtime-intake approved for Demo, not yet generated)

This baseline approves only a bounded C3–C6 subset for eventual runtime intake (do not ship the full ~128 MiB pool in the PWA).

Instrument contract (Demo)

```ts
instrumentId: "piano";
assetVersion: "piano-demo-v1";
playableRange: { minMidi: 48, maxMidi: 84 }; // C3..C6
maxShiftSemitones: 3;
```

Approved subset indices (C3–C6 coverage, 6-semitone spacing)

- Indices: `28/34/40/46/52/58/64`
- Each selected item’s **source path**, **provisional root MIDI**, and **SHA-256** are taken verbatim from `docs/assets/sample-candidates.md`.

| Index | Source path | Root MIDI (provisional) | Source SHA-256 |
|---:|---|---:|---|
| 28 | `resource/piano/tone (28).wav` | 48 | `2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538` |
| 34 | `resource/piano/tone (34).wav` | 54 | `14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34` |
| 40 | `resource/piano/tone (40).wav` | 60 | `a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d` |
| 46 | `resource/piano/tone (46).wav` | 66 | `e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c` |
| 52 | `resource/piano/tone (52).wav` | 72 | `fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f` |
| 58 | `resource/piano/tone (58).wav` | 78 | `1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694` |
| 64 | `resource/piano/tone (64).wav` | 84 | `189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb` |

## Required pre-use quality gate (hard STOP conditions)

Before this subset is used as production-quality training audio or used to claim ear-training accuracy, it must pass the quality gates below. Before quality gates pass, the subset may be used only for local implementation tests and Human Gate 1 technical/manual validation as **unvalidated Demo audio**.

- **Pitch verification (required before “training is correct” claim):** each chosen root must be acoustically verified against the intended root MIDI; and each playable MIDI note in 48..84 must be within ±3 semitones of a root. A mapping/pitch mismatch is a **hard STOP** requiring baseline revision.
- **Integrity:** SHA-256 of every runtime-intake file must match the table above.
- **Decode:** every file must decode via Web Audio successfully.
- **Rendered thresholds (spec section 10):**
  - pitch error <= 5 cents (stable segment, OfflineAudioContext)
  - peak <= -1 dBFS (after envelope/gain)
  - within-instrument integrated loudness delta <= 3 LU target

## Fallback reference (not approved for runtime intake now)

Salamander Grand Piano is retained only as a traceable upstream reference in `docs/assets/sample-candidates.md`.
It is **not approved** for runtime intake in this Demo Baseline.

## Out of scope

- Bass: removed from MVP v1 and deferred
- Synth: removed from MVP v1 and deferred

