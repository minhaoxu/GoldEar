import type { AudioPlanV1 } from "../../audio/types";
import type { MidiRange, PitchClass } from "../../domain/music";
import { pitchClassOf } from "../../domain/music";

import type { HintKind, ScaleDegreeConfig } from "./model";

function majorOffsetsForScaleHint(): readonly number[] {
  return [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0] as const;
}

function isLegalTonicAnchor(
  tonicMidi: number,
  hintKind: HintKind,
  playableRange: MidiRange,
): boolean {
  if (tonicMidi < playableRange.minMidi) return false;
  if (tonicMidi > playableRange.maxMidi) return false;

  if (hintKind === "tonic") return true;
  if (hintKind === "scale") return tonicMidi + 12 <= playableRange.maxMidi;
  // I–V–I: requires t+14.
  return tonicMidi + 14 <= playableRange.maxMidi;
}

export function findCueAnchor(
  tonicPitchClass: PitchClass,
  hintKind: HintKind,
  playableRange: MidiRange,
): number | null {
  const anchors: number[] = [];
  for (let midi = playableRange.minMidi; midi <= playableRange.maxMidi; midi += 1) {
    if (pitchClassOf(midi) !== tonicPitchClass) continue;
    if (isLegalTonicAnchor(midi, hintKind, playableRange)) anchors.push(midi);
  }

  if (anchors.length === 0) return null;

  anchors.sort((a, b) => {
    const da = Math.abs(a - 60);
    const db = Math.abs(b - 60);
    if (da !== db) return da - db;
    return a - b;
  });
  return anchors[0] ?? null;
}

export function buildHintPlan(config: ScaleDegreeConfig, playableRange: MidiRange): AudioPlanV1 {
  const anchor = findCueAnchor(config.tonicPitchClass, config.hintKind, playableRange);
  if (anchor === null) {
    throw new Error("No legal cue anchor for hintKind in playableRange");
  }

  if (config.hintKind === "tonic") {
    return {
      version: 1,
      instrumentId: config.instrumentId,
      assetVersion: config.assetVersion,
      events: [{ midi: anchor, startMs: 0, durationMs: 800, velocity: 0.8 }],
    };
  }

  if (config.hintKind === "scale") {
    const offsets = majorOffsetsForScaleHint();
    return {
      version: 1,
      instrumentId: config.instrumentId,
      assetVersion: config.assetVersion,
      events: offsets.map((offset, idx) => ({
        midi: anchor + offset,
        startMs: idx * 300,
        durationMs: 250,
        velocity: 0.8,
      })),
    };
  }

  // I–V–I
  const t = anchor;
  const chord1 = [t, t + 4, t + 7] as const;
  const chord2 = [t + 7, t + 11, t + 14] as const;
  const chord3 = chord1;
  const events = [
    ...chord1.map((midi) => ({ midi, startMs: 0, durationMs: 700, velocity: 0.8 })),
    ...chord2.map((midi) => ({ midi, startMs: 850, durationMs: 700, velocity: 0.8 })),
    ...chord3.map((midi) => ({ midi, startMs: 1700, durationMs: 700, velocity: 0.8 })),
  ];
  return {
    version: 1,
    instrumentId: config.instrumentId,
    assetVersion: config.assetVersion,
    events,
  };
}

export function buildPromptPlan(targetMidi: number): AudioPlanV1 {
  return {
    version: 1,
    instrumentId: "piano",
    assetVersion: "piano-demo-v1",
    events: [{ midi: targetMidi, startMs: 0, durationMs: 900, velocity: 0.8 }],
  };
}

