import { describe, expect, it } from "vitest";

import { buildIntervalPlan } from "./audio-plans";
import { buildIntervalFeedback } from "./feedback";
import type { IntervalForm, IntervalId } from "./model";

const playableRange = { minMidi: 60, maxMidi: 84 } as const;

function intervalQuestion(
  firstMidi: number,
  secondMidi: number,
  form: IntervalForm = "melodicAscending",
  correctAnswer: IntervalId = "m3",
) {
  return {
    id: "interval-q-1",
    correctAnswer,
    form,
    firstMidi,
    secondMidi,
    questionRange: { minMidi: 60, maxMidi: 84 },
    cuePlan: null,
    promptPlan: buildIntervalPlan(form, firstMidi, secondMidi),
  } as const;
}

describe("interval feedback", () => {
  it("builds the four interval feedback controls and reports an adjusted selected start", () => {
    const question = intervalQuestion(74, 77);

    expect(buildIntervalFeedback(question, "M7", playableRange)).toMatchObject([
      { kind: "original-question" },
      { kind: "selected-answer", note: expect.stringContaining("起点") },
      { kind: "correct-answer" },
      { kind: "alternating" },
    ]);
  });

  it("preserves the original form when the selected interval is still legal at the original start", () => {
    const question = intervalQuestion(68, 71);
    const feedback = buildIntervalFeedback(question, "P5", playableRange);

    expect(feedback[1]).toMatchObject({
      kind: "selected-answer",
      note: undefined,
      plan: {
        events: [
          { midi: 68, startMs: 0, durationMs: 750, velocity: 0.8 },
          { midi: 75, startMs: 950, durationMs: 750, velocity: 0.8 },
        ],
      },
    });
    expect(feedback[2]).toMatchObject({
      kind: "correct-answer",
      plan: question.promptPlan,
    });
  });

  it("builds exact descending feedback and alternating selected-correct order", () => {
    const question = intervalQuestion(72, 69, "melodicDescending");
    const feedback = buildIntervalFeedback(question, "M7", playableRange);

    expect(feedback).toEqual([
      { kind: "original-question", plan: buildIntervalPlan("melodicDescending", 72, 69) },
      { kind: "selected-answer", plan: buildIntervalPlan("melodicDescending", 72, 61), note: undefined },
      { kind: "correct-answer", plan: buildIntervalPlan("melodicDescending", 72, 69) },
      {
        kind: "alternating",
        plan: {
          ...buildIntervalPlan("melodicDescending", 72, 61),
          events: [
            { midi: 72, startMs: 0, durationMs: 750, velocity: 0.8 },
            { midi: 61, startMs: 950, durationMs: 750, velocity: 0.8 },
            { midi: 72, startMs: 2100, durationMs: 750, velocity: 0.8 },
            { midi: 69, startMs: 3050, durationMs: 750, velocity: 0.8 },
            { midi: 72, startMs: 4200, durationMs: 750, velocity: 0.8 },
            { midi: 61, startMs: 5150, durationMs: 750, velocity: 0.8 },
            { midi: 72, startMs: 6300, durationMs: 750, velocity: 0.8 },
            { midi: 69, startMs: 7250, durationMs: 750, velocity: 0.8 },
          ],
        },
      },
    ]);
  });

  it("builds exact harmonic feedback with simultaneous note pairs and offsets", () => {
    const question = intervalQuestion(70, 73, "harmonic");
    const feedback = buildIntervalFeedback(question, "P5", playableRange);

    expect(feedback[1]).toEqual({
      kind: "selected-answer",
      plan: buildIntervalPlan("harmonic", 70, 77),
      note: undefined,
    });
    expect(feedback[3].plan.events).toEqual([
      { midi: 70, startMs: 0, durationMs: 1000, velocity: 0.8 },
      { midi: 77, startMs: 0, durationMs: 1000, velocity: 0.8 },
      { midi: 70, startMs: 1400, durationMs: 1000, velocity: 0.8 },
      { midi: 73, startMs: 1400, durationMs: 1000, velocity: 0.8 },
      { midi: 70, startMs: 2800, durationMs: 1000, velocity: 0.8 },
      { midi: 77, startMs: 2800, durationMs: 1000, velocity: 0.8 },
      { midi: 70, startMs: 4200, durationMs: 1000, velocity: 0.8 },
      { midi: 73, startMs: 4200, durationMs: 1000, velocity: 0.8 },
    ]);
  });

  it.each([
    ["ascending upper boundary", intervalQuestion(80, 83), "M7" as const, 73, 84],
    ["descending lower boundary", intervalQuestion(64, 61, "melodicDescending"), "M7" as const, 71, 60],
    ["equal-distance tie chooses lower start", intervalQuestion(72.5, 75.5), "M7" as const, 72, 83],
  ])("adjusts to the nearest legal pair for %s", (_label, question, selected, firstMidi, secondMidi) => {
    const feedback = buildIntervalFeedback(question, selected, playableRange);

    expect(feedback[1]).toEqual({
      kind: "selected-answer",
      note: `起点已从 ${question.firstMidi} 调整到 ${firstMidi} 以适配可播放音域。`,
      plan: buildIntervalPlan(question.form, firstMidi, secondMidi),
    });
  });
});
