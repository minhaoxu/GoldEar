# Sample Candidates (Pre-Approval)

This document is **pre-approval** research for Golden Ear Task 1.
It records **authoritative upstream evidence** and proposes an initial **web subset**
(root samples only) for later quality analysis.

**Scope:**
- Two recommended upstream candidates only (piano + bass).
- No runtime assets are added to this repo in this step.
- No license approval is claimed here.

---

## Piano candidate

Upstream
- Name: Salamander Grand Piano v3
- Upstream project: https://github.com/sfzinstruments/SalamanderGrandPiano
- Upstream commit (evidence): `3382bf9496bba2486f5ab0de55a264d1dfc38404` (refs/heads/master at time of audit)
- Source (as stated by upstream README): https://archive.org/details/SalamanderGrandPianoV3

Author
- Author (as stated by upstream README): Alexander Holm

License
- License ID: CC BY 3.0 (Attribution 3.0 Unported)
- License URL (as linked by upstream README): http://creativecommons.org/licenses/by/3.0/
- License text in selected archive: `LICENSE` file at repository root
- Redistribution requirement (summary): attribution required (CC BY 3.0)

Archive
- Selected archive URL: https://github.com/sfzinstruments/SalamanderGrandPiano/archive/3382bf9496bba2486f5ab0de55a264d1dfc38404.zip
- Archive SHA-256: `4f64bc2dadf2eb893e7fb824c2982c03962025e1c82ab9e593e2f7269c50a476`

Content characteristics (from archive listing)
- File format: FLAC sample files + SFZ mapping
- Sample path prefix: `Samples/`
- Velocity layers (observed in filenames): `v1` .. `v16` (16 layers)
- Articulations / extras (not selected for web subset): hammer / pedal / string resonance related data present under `Data/`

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
- Source file: `Samples/C3v12.flac`  Root MIDI: 48
- Source file: `Samples/F#3v12.flac` Root MIDI: 54
- Source file: `Samples/C4v12.flac`  Root MIDI: 60
- Source file: `Samples/F#4v12.flac` Root MIDI: 66
- Source file: `Samples/C5v12.flac`  Root MIDI: 72
- Source file: `Samples/F#5v12.flac` Root MIDI: 78
- Source file: `Samples/C6v12.flac`  Root MIDI: 84

Attribution
- Required attribution: Alexander Holm (per upstream README “Author”) and CC BY 3.0 license reference.

---

## Bass candidate

Upstream
- Name: Karoryfer Meatbass
- Upstream project: https://github.com/sfzinstruments/karoryfer.meatbass
- Upstream commit (evidence): `ac9e859564bda286ab5ec672d00ff1aa2fef2895` (refs/heads/master at time of audit)
- Upstream catalog page (requested in brief): https://shop.karoryfer.com/pages/free-samples (BLOCKED by upstream rate limiting; see report)

Author
- Author(s) (as stated by upstream `readme.txt`):
  - played & mapped: Drogomir Smolken
  - recorded by: Ludwik Zamenhof

License
- License ID: CC0 1.0 Universal
- License URL: https://creativecommons.org/publicdomain/zero/1.0/
- License text in selected repository commit: `LICENSE` file at repository root
- Redistribution requirement (summary): none (CC0; attribution not required)
- NOTE: `readme.txt` contains “Copyright 2016 Karoryfer Lecolds.”
  This appears in tension with a CC0 grant; user approval must explicitly accept CC0 as authoritative for redistribution.

Archive
- Selected archive source: `git clone --depth 1 https://github.com/sfzinstruments/karoryfer.meatbass.git`
- Commit SHA-1 (HEAD): `ac9e859564bda286ab5ec672d00ff1aa2fef2895`
- Archive checksum: N/A (git clone; no single archive file recorded in this step)

Content characteristics (from repo)
- File format: WAV samples + SFZ programs
- Sample directory: `Samples/` (subfolders include `arco_looped/`)
- Articulations (from `readme.txt`): arco (modwheel), arco (3 vel), arco (5 vel), pizzicato, plus noises
- Velocity layers: varies by program; `arco_looped_basic_map.sfz` shows 3 velocity splits

Intended use (design constraint)
- one consistent sustain articulation, roots spaced no more than 6 semitones

Proposed subset (web roots only; **lossless source retained**)

Playable range (proposed)
- Playable range (MIDI): 28..64 (E1..E4)
- Max shift semitones: 3 (design threshold)

Consistent articulation / layer choice
- Articulation: bowed sustain, looped (infinite sustain) samples in `Samples/arco_looped/`
- Velocity layer: `vl2` (mid velocity split; consistent across roots)
- Round-robin / direction: choose `_up.wav` consistently (exclude `_down.wav`)

Root selection algorithm (applied)
- Coverage: every playable MIDI note within 3 semitones of a selected root.
- Root spacing: 6 semitones.

Roots (selected)
- Source file: `Samples/arco_looped/gb1_vl2_up.wav` Root MIDI: 30 (Gb1)
- Source file: `Samples/arco_looped/c2_vl2_up.wav`  Root MIDI: 36 (C2)
- Source file: `Samples/arco_looped/gb2_vl2_up.wav` Root MIDI: 42 (Gb2)
- Source file: `Samples/arco_looped/c3_vl2_up.wav`  Root MIDI: 48 (C3)
- Source file: `Samples/arco_looped/gb3_vl2_up.wav` Root MIDI: 54 (Gb3)
- Source file: `Samples/arco_looped/c4_vl2_up.wav`  Root MIDI: 60 (C4)
- Source file: `Samples/arco_looped/gb4_vl2_up.wav` Root MIDI: 66 (Gb4)

Attribution
- Not required by CC0; optional: Drogomir Smolken and Karoryfer.

