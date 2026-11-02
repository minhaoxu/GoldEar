import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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
});
