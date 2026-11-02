# Sample Candidates (Pre-Approval)

This document is **pre-approval** research for Golden Ear Task 1.
It records **authoritative upstream evidence** and proposes an initial **web subset**
(root samples only) for later quality analysis.

Approved Demo Baseline: `docs/assets/sample-baseline.md`

**Scope:**
- Piano demo candidate audit only (Bass is deferred).
- No runtime assets are added to this repo in this step.
- No license approval is claimed here.

**Demo-only decision boundary (current):**
- This is a **local demo stage**. These candidates are recorded as **provisional demo sources** only.
- Any **production/public redistribution** clearance is explicitly deferred to **Human Gate 2**.
- No external deployment is authorized based on this document.

## Local pool verification (piano source)

Verified in this checkout on **2026-11-02** (Asia/Shanghai) without staging or modifying `resource/`:

```bash
cd /Users/simon/playground/GoldEar
ls -1 "resource/piano/tone ("*.wav | wc -l
ls -1 "resource/piano/tone ("*.wav | head
for i in 28 34 40 46 52 58 64; do shasum -a 256 "resource/piano/tone ($i).wav"; done
```

Expected/Observed:
- Exactly **88** files named `tone (1).wav` .. `tone (88).wav`.
- SHA-256 values for the selected subset match those recorded below.

---

## Piano candidate

Preferred Demo source (user-supplied local pool)
- Location (local, not committed): `resource/piano/`
- Files present (verified by controller): 88 WAV files named `tone (1).wav` .. `tone (88).wav`, total ~128 MiB. PCM WAV, 16-bit stereo, 44.1 kHz.
- Provisional index mapping (NOT acoustically verified yet): `tone (1)=A0/MIDI 21` … `tone (88)=C8/MIDI 108`. Pitch verification is deferred to later automated analysis (OfflineAudioContext) and is required before any production claim.
- Proposed Demo subset (bounded, not all 128 MiB): use the same C3–C6 root spacing strategy as the web subset. If the mapping above is used, select indices `28/34/40/46/52/58/64`.
- Source SHA-256 (local files):
  - Source file: `resource/piano/tone (28).wav` Root MIDI (provisional): 48  Source SHA-256: `2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538`
  - Source file: `resource/piano/tone (34).wav` Root MIDI (provisional): 54  Source SHA-256: `14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34`
  - Source file: `resource/piano/tone (40).wav` Root MIDI (provisional): 60  Source SHA-256: `a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d`
  - Source file: `resource/piano/tone (46).wav` Root MIDI (provisional): 66  Source SHA-256: `e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c`
  - Source file: `resource/piano/tone (52).wav` Root MIDI (provisional): 72  Source SHA-256: `fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f`
  - Source file: `resource/piano/tone (58).wav` Root MIDI (provisional): 78  Source SHA-256: `1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694`
  - Source file: `resource/piano/tone (64).wav` Root MIDI (provisional): 84  Source SHA-256: `189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb`

Fallback web candidate (pinned upstream archive; retained for traceability)

Upstream
- Name: Salamander Grand Piano v3
- Upstream project: https://github.com/sfzinstruments/SalamanderGrandPiano
- Upstream commit (evidence): `3382bf9496bba2486f5ab0de55a264d1dfc38404` (refs/heads/master at time of audit)
- Raw README URL: https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/README.md
- Raw LICENSE URL: https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/LICENSE
- Source (as stated by upstream README): https://archive.org/details/SalamanderGrandPianoV3

Author
- Author (as stated by upstream README): Alexander Holm

License
- License ID: CC BY 3.0 (Attribution 3.0 Unported)
- License URL (as linked by upstream README): https://creativecommons.org/licenses/by/3.0/
- License text in selected archive: `LICENSE` file at repository root
- Redistribution requirement (summary): attribution required (CC BY 3.0)
- Upstream README SHA-256 (archive vs raw must match): `be275b843d10a22e614e5f52bd414fe2cbdcbfd6165894b1dcca738e8cbf391a`
- Upstream LICENSE SHA-256 (archive vs raw must match): `e6bc9e9c474700b708f568bac9e5a8a9bcb2b1dad53442f5ba449fcb848b8e76`
- Evidence excerpts:
  - README (`README.md`): `Author: Alexander Holm`
  - README (`README.md`): `Source: <https://archive.org/details/SalamanderGrandPianoV3>`

Archive
- Selected archive URL: https://github.com/sfzinstruments/SalamanderGrandPiano/archive/3382bf9496bba2486f5ab0de55a264d1dfc38404.zip
- Archive SHA-256: `4f64bc2dadf2eb893e7fb824c2982c03962025e1c82ab9e593e2f7269c50a476`
- Archive size: 748,522,601 bytes (714 MiB)

Content characteristics (from archive listing)
- File format: FLAC sample files + SFZ mapping
- Sample path prefix: `Samples/`
- Velocity layers (observed in filenames): `v1` .. `v16` (16 layers)
- Articulations / extras (not selected for web subset): hammer / pedal / string resonance related data present under `Data/`
- Available roots (observed note names in `Samples/`): A0..A7, C1..C8, D#1..D#7, F#1..F#7

Intended use (design constraint)
- one consistent sustain layer, roots spaced no more than 6 semitones

Proposed subset (web roots only; **lossless source retained**)

Playable range (proposed)
- Playable range (MIDI): 48..84 (C3..C6)
- Max shift semitones: 3 (design threshold)

Consistent articulation / layer choice
- Articulation: sustain (main samples in `Samples/`; excludes releases/noises)
- Velocity layer: `v12` (single consistent layer; chosen as a mid/high layer to avoid very-soft noise floor)

Root selection algorithm (applied)
- Coverage: every playable MIDI note within 3 semitones of a selected root.
- Root spacing: 6 semitones.

Roots (selected)
- Source file: `Samples/C3v12.flac`  Root MIDI: 48  Source SHA-256: `1250eceb6bc80b2a4559f5d15834a19b357f6f8695412445f0c292abcf9e3d78`
- Source file: `Samples/F#3v12.flac` Root MIDI: 54  Source SHA-256: `230d44d27106f66b09095d279ea7e2ad65be50c50bfed3a8449942306c1a8dc7`
- Source file: `Samples/C4v12.flac`  Root MIDI: 60  Source SHA-256: `21ebd25176ad28fabe364f22357cd8b7471b449c91b10ab4400c9c1408c74128`
- Source file: `Samples/F#4v12.flac` Root MIDI: 66  Source SHA-256: `dd0d513f3187457ef1f7c5c2dcb274d6132df10ade225dba06a0f212bd499572`
- Source file: `Samples/C5v12.flac`  Root MIDI: 72  Source SHA-256: `bef7fa0e75075f0566400a5f5d7c313d6e295d287413c88e742e2dc2205d8915`
- Source file: `Samples/F#5v12.flac` Root MIDI: 78  Source SHA-256: `8c93b4180c17e7c6c998b66d505cdcaea2bc9037790ab5e51847bbc28a4cf27e`
- Source file: `Samples/C6v12.flac`  Root MIDI: 84  Source SHA-256: `a3bd4d493607a6683ecd0c9d638febf643f94130042828e77253dda60d5d3761`

Attribution
- Required attribution (demo and production): “Salamander Grand Piano v3” by Alexander Holm, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
- Location (planned): `public/licenses/` (license text) and an in-app “About / Licenses” screen (later tasks).

---

## Deferred (historical): Bass

Bass is intentionally removed from the current Demo/MVP scope and deferred to a future iteration. Previous Meatbass audit notes are intentionally not used as an active baseline decision.

