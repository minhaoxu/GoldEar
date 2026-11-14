import { describe, expect, it } from "vitest";

import { buildIntervalPlan } from "./audio-plans";
import { buildIntervalFeedback } from "./feedback";

const playableRange = { minMidi: 60, maxMidi: 84 } as const;

function intervalQuestion(firstMidi: number, secondMidi: number) {
  return {
    id: "interval-q-1",
    correctAnswer: "m3",
    form: "melodicAscending",
    firstMidi,
    secondMidi,
    questionRange: { minMidi: 60, maxMidi: 84 },
    cuePlan: null,
    promptPlan: buildIntervalPlan("melodicAscending", firstMidi, secondMidi),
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
});
