import { describe, expect, it } from "vitest";

import { createTrainingState, trainingReducer } from "./reducer";
import type { QuestionCount, QuestionV1, SessionV1 } from "./types";

const session = { id: "s", configFingerprint: "f" } as SessionV1;
const question = { id: "q", correctAnswer: "3" } as QuestionV1;
const awaiting = () => trainingReducer(createTrainingState(session, 10), { type: "QUESTION_READY", question }) && trainingReducer(trainingReducer(createTrainingState(session, 10), { type: "QUESTION_READY", question }), { type: "PLAYBACK_COMPLETED", now: 1000 });
// @ts-expect-error unlimited sessions were removed from the product contract
const removedCount: QuestionCount = "unlimited";
void removedCount;

describe("trainingReducer", () => {
  it("retires an unplayed failed question without creating an attempt", () => {
    const playing = trainingReducer(createTrainingState(session, 10), { type: "QUESTION_READY", question });
    const failed = trainingReducer(playing, { type: "PLAYBACK_FAILED" });
    expect(failed).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, question: null, pendingAttempt: null, responseStartedAt: null, includedCount: 0 });
    expect(playing).toMatchObject({ phase: "playing", question, pendingAttempt: null });
    expect(trainingReducer(failed, { type: "AUDIO_INTERRUPTED" })).toBe(failed);
    expect(() => trainingReducer(failed, { type: "ANSWER", answer: "3", now: 1500, feedbackPlans: [] })).toThrow("answer-not-allowed");
  });
  it("blocks interrupted preparation without inventing an attempt", () => {
    const interrupted = trainingReducer(createTrainingState(session, 10), { type: "AUDIO_INTERRUPTED" });
    expect(interrupted).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, question: null, pendingAttempt: null });
    expect(trainingReducer(interrupted, { type: "AUDIO_INTERRUPTED" })).toBe(interrupted);
  });
  it.each(["persisting", "persistence-blocked"] as const)("preserves an included write interrupted during %s through failure and commit", (phase) => {
    const answered = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1200, feedbackPlans: [] });
    const interrupted = trainingReducer({ ...answered, phase }, { type: "AUDIO_INTERRUPTED" });
    expect(interrupted).toMatchObject({ phase, audioRecoveryRequired: true, responseStartedAt: null });
    expect(interrupted.pendingAttempt).toBe(answered.pendingAttempt);
    expect(trainingReducer(interrupted, { type: "AUDIO_INTERRUPTED" })).toBe(interrupted);
    const failed = trainingReducer(interrupted, { type: "PERSIST_FAILED" });
    expect(failed).toMatchObject({ phase: "persistence-blocked", audioRecoveryRequired: true });
    const committed = trainingReducer(failed, { type: "PERSISTED" });
    expect(committed).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1, pendingAttempt: null, question: null });
    expect(trainingReducer(committed, { type: "PERSISTED" })).toBe(committed);
  });
  it("retires committed feedback on interruption without changing inclusion", () => {
    const answered = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1200, feedbackPlans: [] });
    const feedback = trainingReducer(answered, { type: "PERSISTED" });
    const interrupted = trainingReducer(feedback, { type: "AUDIO_INTERRUPTED" });
    expect(interrupted).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1, pendingAttempt: null, question: null, responseStartedAt: null });
    expect(trainingReducer(interrupted, { type: "AUDIO_INTERRUPTED" })).toBe(interrupted);
  });
  it("retires a committed excluded question while preserving included feedback", () => {
    const interrupted = trainingReducer(awaiting(), { type: "AUDIO_INTERRUPTED" });
    const committed = trainingReducer(interrupted, { type: "PERSISTED" });
    expect(committed).toMatchObject({ phase: "audio-blocked", question: null, pendingAttempt: null, responseStartedAt: null, includedCount: 0 });
    expect(trainingReducer(committed, { type: "AUDIO_INTERRUPTED" })).toBe(committed);
    const included = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1200, feedbackPlans: [] });
    expect(trainingReducer(included, { type: "PERSISTED" })).toMatchObject({ phase: "feedback", question, pendingAttempt: included.pendingAttempt, includedCount: 1 });
  });
  it("does not accept an answer before prompt playback completes", () => {
    const state = trainingReducer(createTrainingState(session, 10), { type: "QUESTION_READY", question });
    expect(() => trainingReducer(state, { type: "ANSWER", answer: "3", now: 1500, feedbackPlans: [] })).toThrow("answer-not-allowed");
  });
  it("enters persistence before feedback", () => {
    const next = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1450, feedbackPlans: [] });
    expect(next.phase).toBe("persisting");
    expect(next.pendingAttempt?.responseMs).toBe(450);
  });
  it("excludes and replaces an interrupted question", () => {
    const interrupted = trainingReducer(awaiting(), { type: "AUDIO_INTERRUPTED" });
    expect(interrupted.phase).toBe("audio-blocked");
    expect(interrupted.pendingAttempt?.inclusion).toBe("excluded");
  });
  it("keeps the first answer and replay counts immutable", () => {
    const answered = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1200, feedbackPlans: [] });
    expect(() => trainingReducer(answered, { type: "ANSWER", answer: "1", now: 1300, feedbackPlans: [] })).toThrow("answer-not-allowed");
    expect(trainingReducer(awaiting(), { type: "REPLAY_CUE" }).cueReplayCount).toBe(1);
    expect(trainingReducer(awaiting(), { type: "REPLAY_PROMPT" }).promptReplayCount).toBe(1);
  });
  it("blocks on save failures and completes fixed sessions only after persistence", () => {
    const persisting = trainingReducer(awaiting(), { type: "ANSWER", answer: "3", now: 1200, feedbackPlans: [] });
    expect(trainingReducer(persisting, { type: "PERSIST_FAILED" }).phase).toBe("persistence-blocked");
    const final = trainingReducer({ ...persisting, includedCount: 9 }, { type: "PERSISTED" });
    expect(final.phase).toBe("feedback");
    expect(trainingReducer(final, { type: "NEXT" }).phase).toBe("completed");
  });
  it("keeps a fixed session unfinished when the user exits early", () => {
    const state = createTrainingState({ ...session, questionCount: 10, endedAt: null }, 10);
    expect(trainingReducer(state, { type: "EXIT" }).session.endedAt).toBeNull();
  });
});
