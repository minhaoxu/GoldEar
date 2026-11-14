import type { AudioPlanV1, FeedbackPlanV1 } from "../../audio/types";
import type { MidiRange } from "../../domain/music";

import { buildIntervalPlan } from "./audio-plans";
import { intervalSemitones, type IntervalId, type IntervalQuestion } from "./model";

const FEEDBACK_GAP_MS = 400;

function intersectRanges(a: MidiRange, b: MidiRange): MidiRange | null {
  const minMidi = Math.max(a.minMidi, b.minMidi);
  const maxMidi = Math.min(a.maxMidi, b.maxMidi);
  if (minMidi > maxMidi) return null;
  return { minMidi, maxMidi };
}

function planEndMs(plan: AudioPlanV1): number {
  let end = 0;
  for (const event of plan.events) {
    end = Math.max(end, event.startMs + event.durationMs);
  }
  return end;
}

function offsetPlan(plan: AudioPlanV1, deltaMs: number): AudioPlanV1 {
  if (deltaMs === 0) return plan;
  return {
    ...plan,
    events: plan.events.map((event) => ({ ...event, startMs: event.startMs + deltaMs })),
  };
}

function nearestLegalStart(
  originalStart: number,
  intervalId: IntervalId,
  form: IntervalQuestion["form"],
  range: MidiRange,
): number {
  const semitones = intervalSemitones(intervalId);
  const candidates: number[] = [];

  for (let start = range.minMidi; start <= range.maxMidi; start += 1) {
    if (form === "melodicDescending") {
      if (start - semitones < range.minMidi) continue;
    } else if (start + semitones > range.maxMidi) {
      continue;
    }
    candidates.push(start);
  }

  if (candidates.length === 0) {
    throw new Error("No legal interval start inside playable range");
  }

  candidates.sort((left, right) => {
    const leftDistance = Math.abs(left - originalStart);
    const rightDistance = Math.abs(right - originalStart);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    return left - right;
  });

  return candidates[0] as number;
}

function selectedPair(
  question: IntervalQuestion,
  intervalId: IntervalId,
  playableRange: MidiRange,
): { firstMidi: number; secondMidi: number; note?: string } {
  const range = intersectRanges(question.questionRange, playableRange);
  if (range === null) {
    throw new Error("Question range is outside the playable range");
  }

  const originalStart = question.firstMidi;
  const start = nearestLegalStart(originalStart, intervalId, question.form, range);
  const semitones = intervalSemitones(intervalId);
  const secondMidi = question.form === "melodicDescending" ? start - semitones : start + semitones;

  return {
    firstMidi: start,
    secondMidi,
    note: start === originalStart ? undefined : `起点已从 ${originalStart} 调整到 ${start} 以适配可播放音域。`,
  };
}

function alternatingPlan(selected: AudioPlanV1, correct: AudioPlanV1): AudioPlanV1 {
  const secondStart = planEndMs(selected) + FEEDBACK_GAP_MS;
  const thirdStart = secondStart + planEndMs(correct) + FEEDBACK_GAP_MS;
  const fourthStart = thirdStart + planEndMs(selected) + FEEDBACK_GAP_MS;

  return {
    ...selected,
    events: [
      ...selected.events,
      ...offsetPlan(correct, secondStart).events,
      ...offsetPlan(selected, thirdStart).events,
      ...offsetPlan(correct, fourthStart).events,
    ],
  };
}

export function buildIntervalFeedback(
  question: IntervalQuestion,
  selected: IntervalId,
  playableRange: MidiRange,
): readonly FeedbackPlanV1[] {
  const pair = selectedPair(question, selected, playableRange);
  const selectedPlan = buildIntervalPlan(
    question.form,
    pair.firstMidi,
    pair.secondMidi,
    question.promptPlan.instrumentId,
    question.promptPlan.assetVersion as "piano-demo-v1",
  );
  const correctPlan = question.promptPlan;

  return [
    { kind: "original-question", plan: question.promptPlan },
    { kind: "selected-answer", plan: selectedPlan, note: pair.note },
    { kind: "correct-answer", plan: correctPlan },
    { kind: "alternating", plan: alternatingPlan(selectedPlan, correctPlan) },
  ];
}
