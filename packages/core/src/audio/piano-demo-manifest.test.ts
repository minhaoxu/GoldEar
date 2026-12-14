import { describe, expect, it } from "vitest";

import {
  PIANO_DEMO_MANIFEST,
  playbackRateForResolvedSample,
  selectPianoDemoSample,
} from "./piano-demo-manifest";

describe("PIANO_DEMO_MANIFEST", () => {
  it("locks the seven exact PWA assets and SHA-256 bytes", () => {
    expect(PIANO_DEMO_MANIFEST.assetVersion).toBe("piano-demo-v2");
    expect(PIANO_DEMO_MANIFEST.samples).toEqual([
      { rootMidi: 48, path: "/audio/piano-demo-v2/tone-28.wav", sha256: "e012d4e4db34d8b616afde8d4ce11813b69d55eaa6b59835d8a40ec6b85858dc", tuningCents: 7.735026 },
      { rootMidi: 54, path: "/audio/piano-demo-v2/tone-34.wav", sha256: "283ff09066ff6fa14d526259c410e08c24bcd078267fa5d92acba5233dfab811", tuningCents: 7.134672 },
      { rootMidi: 60, path: "/audio/piano-demo-v2/tone-40.wav", sha256: "1fb470cc5e20ea3c83c517b2949466a7308e1336d521b3236b66c8ebcb7cd530", tuningCents: 6.02616 },
      { rootMidi: 66, path: "/audio/piano-demo-v2/tone-46.wav", sha256: "25cbc80d92834a0fcac304119c3669ce316199f31391eccd80de00cd1f7eacd8", tuningCents: 3.734534 },
      { rootMidi: 72, path: "/audio/piano-demo-v2/tone-52.wav", sha256: "86dc623823b33cd91cbab8afe3d969ac06b9f43cc98685f9734966a286a0362d", tuningCents: 4.862749 },
      { rootMidi: 78, path: "/audio/piano-demo-v2/tone-58.wav", sha256: "e2966ec0179db5aee740f7586cee1c9532e7fd407f5aa6b60bacb46178db750d", tuningCents: 2.306047 },
      { rootMidi: 84, path: "/audio/piano-demo-v2/tone-64.wav", sha256: "9d2ff88415b814f44e873e2acf36e9a78d5ec59712e798da1252c299ee418667", tuningCents: 6.604668 },
    ]);
  });

  it("resolves every playable MIDI and breaks ties toward the lower root", () => {
    for (let midi = 48; midi <= 84; midi += 1) {
      expect(Math.abs(selectPianoDemoSample(midi).shift)).toBeLessThanOrEqual(3);
    }
    expect(selectPianoDemoSample(51)).toMatchObject({ rootMidi: 48, shift: 3 });
    expect(() => selectPianoDemoSample(47)).toThrow("target-outside-playable-range");
  });

  it("corrects source tuning for every target MIDI", () => {
    const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
    for (let midi = 48; midi <= 84; midi += 1) {
      const resolved = selectPianoDemoSample(midi);
      const sourceFrequency = frequency(resolved.rootMidi) * 2 ** (resolved.tuningCents / 1200);
      const renderedFrequency = sourceFrequency * playbackRateForResolvedSample(resolved);
      const cents = 1200 * Math.log2(renderedFrequency / frequency(midi));
      expect(Math.abs(cents), `MIDI ${midi}`).toBeLessThanOrEqual(0.0001);
    }
  });
});
