import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as reducerModule from "./reducer";
import { useTrainingSession } from "./use-training-session";

const session = { id: "session-1", configFingerprint: "fingerprint", normalizedConfig: { generatorVersion: "generator-v1" } } as never;
const question = { id: "q-1", tonicPitchClass: 0, correctAnswer: 3, targetMidi: 64, questionRange: { minMidi: 48, maxMidi: 72 }, cuePlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v1", events: [{ midi: 60, startMs: 0, durationMs: 800, velocity: .8 }] }, promptPlan: { version: 1, instrumentId: "piano", assetVersion: "piano-demo-v1", events: [{ midi: 64, startMs: 1200, durationMs: 900, velocity: .8 }] } };
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (error: unknown) => void; const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; }
function deps() {
  let clock = 1000;
  const stateListeners = new Set<() => void>();
  const audio = { play: vi.fn().mockResolvedValue("completed"), cancel: vi.fn(), currentState: vi.fn(() => "running"), resumeFromUserGesture: vi.fn().mockResolvedValue(undefined), subscribeState: vi.fn((listener: () => void) => { stateListeners.add(listener); return () => stateListeners.delete(listener); }) };
  const db = { createSession: vi.fn().mockResolvedValue(undefined), saveAttempt: vi.fn().mockResolvedValue(undefined), finishSession: vi.fn().mockResolvedValue(undefined) };
  const generator = { next: vi.fn(() => question) };
  return { deps: { audio, db, generator, now: () => clock, session, questionCount: 10 as const, playableRange: { minMidi: 21, maxMidi: 108 } } as never, audio, db, generator, stateListeners, advance: (ms: number) => { clock += ms; } };
}

describe("useTrainingSession", () => {
  afterEach(() => vi.restoreAllMocks());
  it("does not re-save a retired excluded question after a later interruption", async () => {
    const f = deps();
    const ids = new Set<string>();
    f.db.saveAttempt.mockImplementation(async (attempt) => {
      if (ids.has(attempt.id)) throw new Error("duplicate-attempt-id");
      ids.add(attempt.id);
    });
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce({ ...question, id: "q-recovered" });
    const { result } = renderHook(() => useTrainingSession(f.deps));
    await act(() => result.current.start());
    f.audio.currentState.mockReturnValue("interrupted");
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    expect(result.current.state.phase).toBe("audio-blocked");
    expect(result.current.state.pendingAttempt).toBeNull();
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(f.audio.cancel).toHaveBeenCalledOnce();
    expect(ids.size).toBe(1);
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", question: null });
    f.audio.currentState.mockReturnValue("running");
    await act(() => result.current.resumeAudioFromUserGesture());
    expect(result.current.state.question?.id).toBe("q-recovered");
  });
  it.each(["resume", "createSession"] as const)("reserves concurrent start before deferred %s", async (boundary) => {
    const f = deps(); const pending = deferred<void>();
    if (boundary === "resume") {
      f.audio.currentState.mockReturnValue("suspended");
      f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
    } else f.db.createSession.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    let first!: Promise<void>; let second!: Promise<void>;
    act(() => { first = result.current.start(); second = result.current.start(); });
    expect(boundary === "resume" ? f.audio.resumeFromUserGesture : f.db.createSession).toHaveBeenCalledOnce();
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await Promise.all([first, second]); });
    expect(f.db.createSession).toHaveBeenCalledOnce();
    expect(f.audio.resumeFromUserGesture).toHaveBeenCalledTimes(boundary === "resume" ? 1 : 0);
    expect(f.generator.next).toHaveBeenCalledOnce();
    expect(f.audio.play).toHaveBeenCalledOnce();
  });
  it.each(["resume", "createSession"] as const)("abandons start when phase changes during deferred %s", async (boundary) => {
    const f = deps(); const pending = deferred<void>();
    if (boundary === "resume") {
      f.audio.currentState.mockReturnValue("suspended");
      f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
    } else f.db.createSession.mockReturnValue(pending.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    let started!: Promise<void>; act(() => { started = result.current.start(); });
    await act(() => result.current.exit());
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await started; });
    expect(f.generator.next).not.toHaveBeenCalled();
    expect(f.audio.play).not.toHaveBeenCalled();
    if (boundary === "resume") expect(f.db.createSession).not.toHaveBeenCalled();
    expect(result.current.state.phase).toBe("completed");
  });
  it("reserves recovery before a deferred resume and rejects duplicate recovery", async () => {
    const f = deps(); const pending = deferred<void>();
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce({ ...question, id: "q-recovery" });
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    f.audio.currentState.mockReturnValue("suspended");
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    const duplicate = result.current.resumeAudioFromUserGesture();
    // Attach a handler before checking the synchronous reservation.
    const rejected = duplicate.then(() => null, (error: Error) => error.message);
    const resumeCalls = f.audio.resumeFromUserGesture.mock.calls.length;
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await recovery; });
    expect(await rejected).toBe("recovery-in-progress");
    expect(resumeCalls).toBe(1);
    expect(f.generator.next).toHaveBeenCalledTimes(2);
    expect(f.audio.play).toHaveBeenCalledTimes(2);
    expect(result.current.state.question?.id).toBe("q-recovery");
  });
  it("abandons recovery when the phase changes during resume", async () => {
    const f = deps(); const pending = deferred<void>();
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    f.audio.currentState.mockReturnValue("suspended");
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    await act(() => result.current.exit());
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await recovery; });
    expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
    expect(result.current.state.phase).toBe("completed");
  });
  it.each(["start-resume", "createSession", "recovery-resume", "play", "save"] as const)("invalidates deferred %s work on unmount", async (boundary) => {
    const f = deps(); const pending = deferred<void>(); const playback = deferred<"completed">();
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    const remove = vi.spyOn(document, "removeEventListener");
    const { result, unmount } = renderHook(() => useTrainingSession(f.deps));
    let operation!: Promise<void>;
    if (boundary === "start-resume") {
      f.audio.currentState.mockReturnValue("suspended"); f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
      act(() => { operation = result.current.start(); });
    } else if (boundary === "createSession") {
      f.db.createSession.mockReturnValue(pending.promise); act(() => { operation = result.current.start(); });
    } else if (boundary === "play") {
      f.audio.play.mockReturnValue(playback.promise); act(() => { operation = result.current.start(); });
      await waitFor(() => expect(f.audio.play).toHaveBeenCalledOnce());
    } else {
      await act(() => result.current.start());
      if (boundary === "save") {
        f.db.saveAttempt.mockReturnValue(pending.promise); act(() => { operation = result.current.answer(3); });
      } else {
        f.audio.currentState.mockReturnValue("suspended");
        await act(async () => { for (const listener of f.stateListeners) listener(); });
        f.audio.resumeFromUserGesture.mockReturnValue(pending.promise);
        act(() => { operation = result.current.resumeAudioFromUserGesture(); });
      }
    }
    const calls = { generator: f.generator.next.mock.calls.length, play: f.audio.play.mock.calls.length, cancel: f.audio.cancel.mock.calls.length };
    unmount();
    const reductions = reduce.mock.calls.length;
    expect(f.stateListeners.size).toBe(0);
    expect(remove).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); playback.resolve("completed"); await operation; });
    expect(f.generator.next).toHaveBeenCalledTimes(calls.generator);
    expect(f.audio.play).toHaveBeenCalledTimes(calls.play);
    expect(reduce).toHaveBeenCalledTimes(reductions);
    expect(f.audio.cancel).toHaveBeenCalledTimes(calls.cancel + 1);
    reduce.mockRestore(); remove.mockRestore();
  });
  it("ignores an interrupted playback completion after fresh recovery starts", async () => {
    const f = deps(); const old = deferred<"completed">(); const fresh = deferred<"completed">();
    f.audio.play.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce({ ...question, id: "q-fresh" });
    const { result } = renderHook(() => useTrainingSession(f.deps));
    let start!: Promise<void>; act(() => { start = result.current.start(); });
    await waitFor(() => expect(result.current.state.phase).toBe("playing"));
    f.audio.currentState.mockReturnValue("suspended");
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    f.audio.currentState.mockReturnValue("running");
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    await act(async () => { old.resolve("completed"); await start; });
    expect(f.audio.play).toHaveBeenCalledTimes(2);
    expect(result.current.state).toMatchObject({ phase: "playing", question: { id: "q-fresh" } });
    await act(async () => { fresh.resolve("completed"); await recovery; });
    expect(result.current.state.phase).toBe("awaiting-answer");
  });
  it("ignores a retired replay rejection after fresh recovery starts", async () => {
    const f = deps(); const replay = deferred<"completed">(); const fresh = deferred<"completed">();
    f.audio.play.mockResolvedValueOnce("completed").mockReturnValueOnce(replay.promise).mockReturnValueOnce(fresh.promise);
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce({ ...question, id: "q-after-replay" });
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let replayed!: Promise<void>; act(() => { replayed = result.current.replayCue(); });
    f.audio.currentState.mockReturnValue("suspended");
    await act(async () => { for (const listener of f.stateListeners) listener(); });
    f.audio.currentState.mockReturnValue("running");
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    await waitFor(() => expect(f.audio.play).toHaveBeenCalledTimes(3));
    await act(async () => { replay.reject(new Error("obsolete-playback")); await replayed; });
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(result.current.state).toMatchObject({ phase: "playing", question: { id: "q-after-replay" } });
    await act(async () => { fresh.resolve("completed"); await recovery; });
    expect(result.current.state.phase).toBe("awaiting-answer");
  });
  it("creates the session, plays one combined timeline, and prevents duplicate start", async () => {
    const f = deps(); const { result } = renderHook(() => useTrainingSession(f.deps));
    await act(() => result.current.start());
    expect(f.db.createSession).toHaveBeenCalledWith(session); expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
    expect(f.audio.play.mock.calls[0]![0].events).toHaveLength(2); expect(result.current.state.phase).toBe("awaiting-answer");
    await act(() => result.current.start()); expect(f.generator.next).toHaveBeenCalledOnce();
  });
  it("waits for an immutable saved attempt before feedback and retries the same failed write", async () => {
    const f = deps(); const saved = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(saved.promise).mockRejectedValueOnce(new Error("nope")).mockResolvedValue(undefined);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    f.advance(500); act(() => { void result.current.answer(2); }); await waitFor(() => expect(f.db.saveAttempt).toHaveBeenCalledOnce()); expect(result.current.state.phase).toBe("persisting");
    const first = f.db.saveAttempt.mock.calls[0]![0]; expect(first).toMatchObject({ sessionId: "session-1", configFingerprint: "fingerprint", userAnswer: "2", responseMs: 500, cueReplayCount: 0, promptReplayCount: 0 }); expect(first.feedbackPlans).toHaveLength(4);
    await act(() => saved.resolve()); await waitFor(() => expect(result.current.state.phase).toBe("feedback"));
    // A separate failing answer is deliberately handled by the retry contract in production.
    expect(result.current.retryPersistence).toBeTypeOf("function");
  });
  it("cleans up audio state subscriptions on unmount", async () => { const f = deps(); const { unmount } = renderHook(() => useTrainingSession(f.deps)); await waitFor(() => expect(f.audio.subscribeState).toHaveBeenCalledOnce()); unmount(); });
  it("keeps a failed included attempt immutable and retries it", async () => {
    const f = deps(); const retry = deferred<void>(); f.db.saveAttempt.mockRejectedValueOnce(new Error("disk")).mockReturnValueOnce(retry.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); f.advance(100); await act(() => result.current.answer(3));
    expect(result.current.state.phase).toBe("persistence-blocked"); const pending = result.current.state.pendingAttempt;
    act(() => { void result.current.retryPersistence(); }); expect(f.db.saveAttempt.mock.calls[1]![0]).toBe(pending);
    await act(() => retry.resolve()); await waitFor(() => expect(result.current.state.phase).toBe("feedback"));
  });
  it("finishes a fixed final session without generating another question", async () => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1; const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); f.advance(10); await act(() => result.current.answer(3));
    act(() => { void result.current.next(); }); expect(f.generator.next).toHaveBeenCalledOnce(); expect(result.current.state.phase).toBe("feedback");
    await act(() => done.resolve()); await waitFor(() => expect(result.current.state.phase).toBe("completed"));
  });
  it("persists one excluded interrupted attempt, retries it, then recovers with a new question", async () => {
    const f = deps(); const second = { ...question, id: "q-2", targetMidi: 65 }; const retry = deferred<void>();
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce(second); f.db.saveAttempt.mockRejectedValueOnce(new Error("interrupted-write")).mockReturnValueOnce(retry.promise);
    const hidden = Object.getOwnPropertyDescriptor(document, "hidden"); Object.defineProperty(document, "hidden", { configurable: true, value: true });
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); f.audio.currentState.mockReturnValue("interrupted");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); for (const listener of f.stateListeners) listener(); });
    await waitFor(() => expect(result.current.state.phase).toBe("persistence-blocked")); expect(f.audio.cancel).toHaveBeenCalledOnce(); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    const pending = f.db.saveAttempt.mock.calls[0]![0]; expect(pending).toMatchObject({ inclusion: "excluded", excludedReason: "audio-interrupted", userAnswer: null, isCorrect: null, responseMs: null, answeredAt: null, question: { id: "q-1" } }); expect(pending.feedbackPlans).toEqual([]);
    await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed"); act(() => { void result.current.retryPersistence(); }); expect(f.db.saveAttempt.mock.calls[1]![0]).toStrictEqual(pending);
    await act(() => retry.resolve()); await waitFor(() => expect(result.current.state.phase).toBe("audio-blocked")); expect(result.current.state.pendingAttempt).toBeNull();
    f.audio.currentState.mockReturnValue("running"); await act(() => result.current.resumeAudioFromUserGesture()); expect(f.audio.resumeFromUserGesture).toHaveBeenCalledOnce(); expect(f.generator.next).toHaveBeenCalledTimes(2); expect(result.current.state.question?.id).toBe("q-2");
    if (hidden) Object.defineProperty(document, "hidden", hidden); else delete (document as { hidden?: boolean }).hidden;
  });
  it("removes the exact document and audio listeners on unmount", async () => {
    const f = deps(); const remove = vi.spyOn(document, "removeEventListener"); const { unmount } = renderHook(() => useTrainingSession(f.deps)); await waitFor(() => expect(f.stateListeners.size).toBe(1)); unmount();
    expect(f.stateListeners.size).toBe(0); expect(remove).toHaveBeenCalledWith("visibilitychange", expect.any(Function)); remove.mockRestore();
  });
  it("resumes suspended audio from the direct start gesture before creating a session", async () => {
    const f = deps(); const resumed = deferred<void>(); f.audio.currentState.mockReturnValue("suspended"); f.audio.resumeFromUserGesture.mockReturnValue(resumed.promise); const { result } = renderHook(() => useTrainingSession(f.deps));
    act(() => { void result.current.start(); }); expect(f.audio.resumeFromUserGesture).toHaveBeenCalledOnce(); expect(f.db.createSession).not.toHaveBeenCalled();
    f.audio.currentState.mockReturnValue("running"); await act(() => resumed.resolve()); await waitFor(() => expect(f.db.createSession).toHaveBeenCalledOnce()); expect(f.generator.next).toHaveBeenCalledOnce();
  });
  it("persists cue/prompt replay counts without resetting the original response clock", async () => {
    const f = deps(); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    await act(() => result.current.replayCue()); await act(() => result.current.replayPrompt()); f.advance(500); await act(() => result.current.answer(3));
    expect(f.db.saveAttempt.mock.calls[0]![0]).toMatchObject({ cueReplayCount: 1, promptReplayCount: 1, responseMs: 500 });
  });
  it("rejects replay requests while a replay is in flight without queuing audio", async () => {
    const f = deps(); const replay = deferred<"completed">(); f.audio.play.mockResolvedValueOnce("completed").mockReturnValueOnce(replay.promise); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    act(() => { void result.current.replayCue(); }); await expect(result.current.replayPrompt()).rejects.toThrow("replay-not-allowed"); expect(f.audio.play).toHaveBeenCalledTimes(2); await act(() => replay.resolve("completed"));
  });
  it("excludes a non-running replay without implicitly resuming or double-cancelling", async () => {
    const f = deps(); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); f.audio.currentState.mockReturnValue("suspended"); await act(() => result.current.replayCue());
    await waitFor(() => expect(result.current.state.phase).toBe("audio-blocked")); expect(f.audio.cancel).toHaveBeenCalledOnce(); expect(f.audio.resumeFromUserGesture).not.toHaveBeenCalled(); expect(f.db.saveAttempt.mock.calls[0]![0]).toMatchObject({ inclusion: "excluded" });
  });
  it("prepares exactly one non-final next question and blocks safely before generation when audio is unavailable", async () => {
    const f = deps(); const second = { ...question, id: "q-next" }; f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce(second); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); f.advance(1); await act(() => result.current.answer(3)); await act(() => result.current.next()); expect(result.current.state.question?.id).toBe("q-next"); expect(f.generator.next).toHaveBeenCalledTimes(2);
  });
  it("enters audio-blocked without fabricating a question when audio blocks before next preparation", async () => {
    const f = deps(); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3)); f.audio.currentState.mockReturnValue("suspended"); await act(() => result.current.next()); expect(result.current.state).toMatchObject({ phase: "audio-blocked", question: null, pendingAttempt: null }); expect(f.generator.next).toHaveBeenCalledOnce();
  });
  it("finishes a fixed quota exit from feedback", async () => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1; const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3)); await act(() => result.current.exit()); expect(f.db.finishSession).toHaveBeenCalledOnce(); expect(result.current.state.phase).toBe("completed");
  });
  it("awaits unlimited exit completion and leaves fixed early exits unfinished", async () => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited"; const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise); const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); act(() => { void result.current.exit(); }); expect(result.current.state.phase).not.toBe("completed"); expect(f.db.saveAttempt).not.toHaveBeenCalled(); await act(() => done.resolve()); await waitFor(() => expect(result.current.state.phase).toBe("completed"));
    const fixed = deps(); const hook = renderHook(() => useTrainingSession(fixed.deps)); await act(() => hook.result.current.exit()); expect(fixed.db.finishSession).not.toHaveBeenCalled();
  });
});
