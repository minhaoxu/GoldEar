import type { AssetVersion, AudioPlanV1, InstrumentId } from "../../audio/types";

import type { IntervalForm } from "./model";

const MELODIC_DURATION_MS = 750;
const MELODIC_GAP_MS = 200;
const HARMONIC_DURATION_MS = 1000;
const DEFAULT_INSTRUMENT_ID: InstrumentId = "piano";
const DEFAULT_ASSET_VERSION: AssetVersion = "piano-demo-v1";

export function buildIntervalPlan(
  form: IntervalForm,
  firstMidi: number,
  secondMidi: number,
  instrumentId: InstrumentId = DEFAULT_INSTRUMENT_ID,
  assetVersion: AssetVersion = DEFAULT_ASSET_VERSION,
): AudioPlanV1 {
  if (form === "harmonic") {
    const events =
      firstMidi === secondMidi
        ? [{ midi: firstMidi, startMs: 0, durationMs: HARMONIC_DURATION_MS, velocity: 0.8 }]
        : [
            { midi: firstMidi, startMs: 0, durationMs: HARMONIC_DURATION_MS, velocity: 0.8 },
            { midi: secondMidi, startMs: 0, durationMs: HARMONIC_DURATION_MS, velocity: 0.8 },
          ];

    return {
      version: 1,
      instrumentId,
      assetVersion,
      events,
    };
  }

  return {
    version: 1,
    instrumentId,
    assetVersion,
    events: [
      { midi: firstMidi, startMs: 0, durationMs: MELODIC_DURATION_MS, velocity: 0.8 },
      {
        midi: secondMidi,
        startMs: MELODIC_DURATION_MS + MELODIC_GAP_MS,
        durationMs: MELODIC_DURATION_MS,
        velocity: 0.8,
      },
    ],
  };
}
