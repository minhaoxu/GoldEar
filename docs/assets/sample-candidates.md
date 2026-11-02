# Sample Candidates (Pre-Approval)

This document is **pre-approval** research for Golden Ear Task 1.
It records **authoritative upstream evidence** and proposes an initial **web subset**
(root samples only) for later quality analysis.

**Scope:**
- Two recommended upstream candidates only (piano + bass).
- No runtime assets are added to this repo in this step.
- No license approval is claimed here.

**Demo-only decision boundary (current):**
- This is a **local demo stage**. These candidates are recorded as **provisional demo sources** only.
- Any **production/public redistribution** clearance is explicitly deferred to **Human Gate 2**.
- No external deployment is authorized based on this document.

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

## Bass candidate

Upstream
- Name: Karoryfer Meatbass
- Upstream project: https://github.com/sfzinstruments/karoryfer.meatbass
- Upstream commit (evidence): `ac9e859564bda286ab5ec672d00ff1aa2fef2895` (refs/heads/master at time of audit)
- Upstream catalog page (requested in brief): https://shop.karoryfer.com/pages/free-samples (not fetched in this demo-stage audit; production clearance deferred to Human Gate 2)

Author
- Author(s) (as stated by upstream `readme.txt`):
  - played & mapped: Drogomir Smolken
  - recorded by: Ludwik Zamenhof

License
- License ID: CC0 1.0 Universal
- License URL: https://creativecommons.org/publicdomain/zero/1.0/
- License text in selected repository commit: `LICENSE` file at repository root
- Redistribution requirement (summary): none (CC0; attribution not required). Demo-stage note: production/public redistribution clearance is deferred to Human Gate 2.
- Upstream README SHA-256 (archive vs raw must match): `7d70e2dc92ff38cab3248fe6f40ed0830f98a2a3b51ba23dcf9b852775e83818` (this upstream uses `readme.txt` rather than `README.md`)
- Upstream LICENSE SHA-256 (archive vs raw must match): `a2010f343487d3f7618affe54f789f5487602331c0a8d03f49e9a7c547cf0499`
- Evidence excerpts:
  - readme (`readme.txt`): `Royalty-free for all commercial and non-commercial use.`
  - readme (`readme.txt`): `Copyright 2016 Karoryfer Lecolds.`

Archive
- Selected archive URL: https://github.com/sfzinstruments/karoryfer.meatbass/archive/ac9e859564bda286ab5ec672d00ff1aa2fef2895.zip
- Archive SHA-256: `d65218770d786535812ddabff7626e300c0159d2e48b0167ffbaaed41216ed32`
- Archive size: 255,055,329 bytes (244 MiB)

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
- Source file: `Samples/arco_looped/gb1_vl2_up.wav` Root MIDI: 30 (Gb1) Source SHA-256: `650a145303d095b8c6e4433d658c1308deb80e2404739c56e4ca14db6ba51ba1`
- Source file: `Samples/arco_looped/c2_vl2_up.wav`  Root MIDI: 36 (C2)  Source SHA-256: `7a4d0c206302a23a44e231a074b9d1ac3dbe2b3369af8bf7e7f9d5f8561d3599`
- Source file: `Samples/arco_looped/gb2_vl2_up.wav` Root MIDI: 42 (Gb2) Source SHA-256: `0fb8be592909b4a22b2662ec207e6bc46fd1b3c7b418ebec9a2c5a441bd6d35f`
- Source file: `Samples/arco_looped/c3_vl2_up.wav`  Root MIDI: 48 (C3)  Source SHA-256: `8eddd1490750de0f2af39b0fbdd4d1efc980aba977fe94be45bf7b92b74cfa09`
- Source file: `Samples/arco_looped/gb3_vl2_up.wav` Root MIDI: 54 (Gb3) Source SHA-256: `d0ff234a68a8f4eb4d7e18595e0af063d6a7fa09b36f595bd66fe37f7e0046a8`
- Source file: `Samples/arco_looped/c4_vl2_up.wav`  Root MIDI: 60 (C4)  Source SHA-256: `591e7b8f5d79265fb4bf271c9b2e45a94020a0e4314f0dea6db758eb93234fe1`
- Source file: `Samples/arco_looped/gb4_vl2_up.wav` Root MIDI: 66 (Gb4) Source SHA-256: `00ce7c411bd383802cbb2f972ff36dd5a8dfcbd31e3bc9da4721f7f05ee144ae`

Attribution
- Not required by CC0; optional attribution: Drogomir Smolken, Ludwik Zamenhof, and Karoryfer.

