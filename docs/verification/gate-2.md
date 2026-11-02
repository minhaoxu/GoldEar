# Gate 2 Verification (Scaffold)

This file is a **scaffold** for Human Gate 2 (production deployment).
It is created in Task 1 only to establish where evidence will live.

## Asset baseline (Task 1)

- Candidate audit: `docs/assets/sample-candidates.md`
- Approved baseline (after explicit user approval): `docs/assets/sample-baseline.md`

## Planned automated checks (later tasks)

- Sample manifest coverage: every playable MIDI note within 3 semitones of a root.
- SHA-256: every sample matches manifest.
- Decode: every sample can be decoded by Web Audio.
- Render + analyze:
  - pitch error <= 5 cents (stable segment)
  - peak <= -1 dBFS
  - within-instrument integrated loudness delta <= 3 LU target

## Planned human checks (later tasks)

- iPhone Safari + PWA: user-gesture AudioContext unlock.
- iPhone external speaker + headphones: piano and bass pitch/interval discernibility.

