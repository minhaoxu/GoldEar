# Gate 2 Verification (Scaffold)

This file is a **scaffold** for Human Gate 2 (production deployment).
It is created in Task 1 only to establish where evidence will live.

**No deployment is authorized by this scaffold.**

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
- iPhone external speaker + headphones: piano pitch/interval discernibility.

## Gate 2 licensing (required for any public/production distribution)

- Verify piano license evidence clearly allows application redistribution (or switch to an alternative). Public/production distribution and CloudBase deployment are prohibited until this passes.

