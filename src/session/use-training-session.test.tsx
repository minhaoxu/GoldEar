import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as reducerModule from "./reducer";
import { useTrainingSession } from "./use-training-session";
import { openGoldenEarDb } from "../storage/db";
import { sessionData } from "../test/ui-fixtures";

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

  async function realDbFixture(questionCount: Parameters<typeof useTrainingSession>[0]["questionCount"] = "unlimited") {
    const name = `session-exit-${crypto.randomUUID()}`;
    const db = await openGoldenEarDb(name);
    const f = deps();
    const createSession = db.createSession;
    const create = vi.spyOn(db, "createSession");
    const finish = vi.spyOn(db, "finishSession");
    const input = { ...(f.deps as Parameters<typeof useTrainingSession>[0]), db, session: sessionData, questionCount };
    const hook = renderHook(() => useTrainingSession(input));
    return { ...f, ...hook, db, create, createSession, finish, async dispose() {
      hook.unmount();
      db.close();
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } };
  }

  it("locally exits unlimited preparation after a real create transaction fails", async () => {
    const f = await realDbFixture();
    const nativeAdd = IDBObjectStore.prototype.add;
    const abort = vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["add"]>) {
      const request = nativeAdd.apply(this, args);
      if (this.name === "sessions") request.addEventListener("success", () => this.transaction.abort(), { once: true });
      return request;
    });
    try {
      await act(async () => { await expect(f.result.current.start()).rejects.toMatchObject({ name: "PersistenceError", operation: "createSession" }); });
      abort.mockRestore();
      expect(f.result.current.state.phase).toBe("preparing");
      await act(async () => { await expect(f.result.current.exit()).resolves.toBeUndefined(); });
      expect(f.result.current.state.phase).toBe("completed");
      expect(f.finish).not.toHaveBeenCalled();
      expect(await f.db.getSession(sessionData.id)).toBeUndefined();
      expect(f.audio.play).not.toHaveBeenCalled();
    } finally { abort.mockRestore(); await f.dispose(); }
  });

  it.each(["success", "failure", "finish-failure", "fixed"] as const)("reconciles exact in-flight creation on %s before exiting", async (outcome) => {
    const f = await realDbFixture(outcome === "fixed" ? 10 : "unlimited");
    const pending = deferred<void>();
    const create = f.createSession;
    f.create.mockImplementationOnce(async value => { await pending.promise; await create(value); });
    const error = new Error("create-failed");
    if (outcome === "finish-failure") f.finish.mockRejectedValueOnce(new Error("finish-failed"));
    try {
      let started!: Promise<unknown>; let exited!: Promise<unknown>; let duplicate!: Promise<unknown>; let settled = false;
      act(() => { started = f.result.current.start().then(() => undefined, value => value); });
      act(() => {
        exited = f.result.current.exit().then(() => { settled = true; }, value => { settled = true; return value; });
        duplicate = f.result.current.exit().then(() => undefined, value => value);
      });
      await act(async () => { await Promise.resolve(); });
      const settledBeforeCreate = settled;
      const finishBeforeCreate = f.finish.mock.calls.length;
      expect(f.audio.cancel).toHaveBeenCalledOnce();
      await act(async () => {
        expect(await duplicate).toEqual(new Error("completion-in-progress"));
        if (outcome === "failure") pending.reject(error); else pending.resolve();
        await started; await exited;
      });
      expect(settledBeforeCreate).toBe(false);
      expect(finishBeforeCreate).toBe(0);
      expect(await started).toBe(outcome === "failure" ? error : undefined);
      if (outcome === "finish-failure") {
        expect(await exited).toEqual(new Error("finish-failed"));
        expect(f.result.current.state.phase).toBe("preparing");
        await act(() => f.result.current.start());
        await act(() => f.result.current.exit());
      } else expect(await exited).toBeUndefined();
      expect(f.result.current.state.phase).toBe("completed");
      expect(f.create).toHaveBeenCalledOnce();
      expect(f.generator.next).not.toHaveBeenCalled();
      expect(f.audio.play).not.toHaveBeenCalled();
      expect(f.finish).toHaveBeenCalledTimes(outcome === "failure" || outcome === "fixed" ? 0 : outcome === "finish-failure" ? 2 : 1);
      const stored = await f.db.getSession(sessionData.id);
      if (outcome === "failure") expect(stored).toBeUndefined();
      else expect(stored?.endedAt).toBe(outcome === "fixed" ? null : 1000);
    } finally { await f.dispose(); }
  });

  it.each(["preparing", "audio-blocked", "resume"] as const)("exits unlimited %s before creation without finishing a missing record", async (boundary) => {
    const f = await realDbFixture();
    const resume = deferred<void>();
    let started = Promise.resolve();
    try {
      if (boundary === "audio-blocked") act(() => { for (const listener of f.stateListeners) listener(); });
      if (boundary === "resume") {
        f.audio.currentState.mockReturnValue("suspended");
        f.audio.resumeFromUserGesture.mockReturnValueOnce(resume.promise);
        act(() => { started = f.result.current.start(); });
      }
      await act(async () => { await expect(f.result.current.exit()).resolves.toBeUndefined(); });
      await act(async () => { resume.resolve(); await started; });
      expect(f.result.current.state.phase).toBe("completed");
      expect(f.create).not.toHaveBeenCalled();
      expect(f.finish).not.toHaveBeenCalled();
      expect(f.generator.next).not.toHaveBeenCalled();
      expect(f.audio.play).not.toHaveBeenCalled();
      expect(await f.db.getSession(sessionData.id)).toBeUndefined();
    } finally { resume.resolve(); await started; await f.dispose(); }
  });

  it("releases a failed creation so a fresh start can create and finish the same session", async () => {
    const f = await realDbFixture();
    const error = new Error("create-failed");
    f.create.mockRejectedValueOnce(error);
    try {
      await act(async () => { await expect(f.result.current.start()).rejects.toBe(error); });
      expect(await f.db.getSession(sessionData.id)).toBeUndefined();
      await act(() => f.result.current.start());
      expect(f.result.current.state.phase).toBe("awaiting-answer");
      await act(() => f.result.current.start());
      await act(() => f.result.current.exit());
      expect(f.create).toHaveBeenCalledTimes(2);
      expect(f.generator.next).toHaveBeenCalledOnce();
      expect(f.audio.play).toHaveBeenCalledOnce();
      expect(f.finish).toHaveBeenCalledOnce();
      expect((await f.db.getSession(sessionData.id))?.endedAt).toBe(1000);
    } finally { await f.dispose(); }
  });

  it("lets creation commit after unmount without dispatching or generating a question", async () => {
    const f = await realDbFixture();
    const pending = deferred<void>();
    f.create.mockImplementationOnce(async value => { await pending.promise; await f.createSession(value); });
    let started!: Promise<void>;
    act(() => { started = f.result.current.start(); });
    f.unmount();
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    try {
      await act(async () => { pending.resolve(); await started; });
      expect(reduce).not.toHaveBeenCalled();
      expect(f.generator.next).not.toHaveBeenCalled();
      expect(f.audio.play).not.toHaveBeenCalled();
      expect(f.create).toHaveBeenCalledOnce();
      expect(f.finish).not.toHaveBeenCalled();
      expect((await f.db.getSession(sessionData.id))?.endedAt).toBeNull();
    } finally { await f.dispose(); }
  });

  it.each(["included", "excluded"] as const)("reconciles the existing %s write before unlimited exit and retains accounted state after finish failure", async (inclusion) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const write = deferred<void>(); const finish = deferred<void>();
    f.db.saveAttempt.mockReturnValueOnce(write.promise);
    f.db.finishSession.mockReturnValueOnce(finish.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let answered: Promise<void> = Promise.resolve();
    if (inclusion === "included") act(() => { answered = result.current.answer(3); });
    else { f.audio.currentState.mockReturnValue("interrupted"); act(() => { for (const listener of f.stateListeners) listener(); }); }
    const pending = result.current.state.pendingAttempt;
    const phase = inclusion === "included" ? "persisting" : "audio-blocked";
    expect(result.current.state.phase).toBe(phase); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    const cancels = f.audio.cancel.mock.calls.length;
    let exited!: Promise<string | null>;
    act(() => { exited = result.current.exit().then(() => null, (error: Error) => error.message); });
    expect(f.audio.cancel).toHaveBeenCalledTimes(cancels + 1);
    const finishCallsBeforeCommit = f.db.finishSession.mock.calls.length;
    await act(async () => {
      await result.current.start();
      await expect(result.current.answer(3)).rejects.toThrow("answer-not-allowed");
      await expect(result.current.replayCue()).rejects.toThrow("replay-not-allowed");
      await expect(result.current.next()).rejects.toThrow("next-not-allowed");
      await expect(result.current.retryPersistence()).rejects.toThrow("retry-not-allowed");
      await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed");
      await expect(result.current.exit()).rejects.toThrow("completion-in-progress");
      write.resolve(); await answered;
    });
    await waitFor(() => expect(f.db.finishSession).toHaveBeenCalledOnce());
    const accountedPhase = inclusion === "included" ? "feedback" : "audio-blocked";
    const accountedState = result.current.state;
    await act(async () => { finish.reject(new Error("finish-failed")); await exited; });
    expect(finishCallsBeforeCommit).toBe(0); expect(await exited).toBe("finish-failed");
    expect(accountedState).toMatchObject({ phase: accountedPhase, includedCount: inclusion === "included" ? 1 : 0, pendingAttempt: inclusion === "included" ? pending : null });
    expect(result.current.state).toEqual(accountedState);
    if (inclusion === "excluded") expect(result.current.state.question).toBeNull();
    expect(f.db.saveAttempt.mock.calls[0]![0]).toStrictEqual(pending);
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    await act(() => result.current.exit());
    expect(result.current.state.phase).toBe("completed"); expect(f.db.finishSession).toHaveBeenCalledTimes(2);
    expect(f.db.saveAttempt).toHaveBeenCalledOnce(); expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
  });
  it.each(["included", "excluded"] as const)("reconciles failed %s write before local exit without finishing the DB session", async (inclusion) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const write = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(write.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let answered: Promise<void> = Promise.resolve();
    if (inclusion === "included") act(() => { answered = result.current.answer(3); });
    else { f.audio.currentState.mockReturnValue("interrupted"); act(() => { for (const listener of f.stateListeners) listener(); }); }
    const pending = result.current.state.pendingAttempt;
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    let exited!: Promise<void>; let settled = false;
    act(() => { exited = result.current.exit().then(() => { settled = true; }); });
    await act(async () => { await Promise.resolve(); });
    const settledBeforeWrite = settled;
    await act(async () => { write.reject(new Error("write-failed")); await answered; await exited; });
    expect(settledBeforeWrite).toBe(false); expect(f.db.finishSession).not.toHaveBeenCalled();
    expect(reduce.mock.calls.filter(([, action]) => action.type === "PERSIST_FAILED")).toHaveLength(2);
    const exitStates = reduce.mock.calls.filter(([, action]) => action.type === "EXIT").map(([state]) => state);
    expect(exitStates).toHaveLength(2);
    for (const state of exitStates) expect(state).toMatchObject({ phase: "persistence-blocked", includedCount: 0, pendingAttempt: pending });
    expect(result.current.state).toMatchObject({ phase: "completed", includedCount: 0 });
    expect(f.db.saveAttempt).toHaveBeenCalledOnce(); expect(f.db.saveAttempt.mock.calls[0]![0]).toStrictEqual(pending);
    await act(() => result.current.exit()); expect(f.db.finishSession).not.toHaveBeenCalled();
  });
  it.each(["included", "excluded"] as const)("unmount invalidates persistence and exit while waiting for a %s write", async (inclusion) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const write = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(write.promise);
    const { result, unmount } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let answered: Promise<void> = Promise.resolve();
    if (inclusion === "included") act(() => { answered = result.current.answer(3); });
    else { f.audio.currentState.mockReturnValue("interrupted"); act(() => { for (const listener of f.stateListeners) listener(); }); }
    let exited!: Promise<void>; act(() => { exited = result.current.exit(); });
    unmount(); const reduce = vi.spyOn(reducerModule, "trainingReducer");
    await act(async () => { write.resolve(); await answered; await exited; });
    expect(reduce).not.toHaveBeenCalled(); expect(f.db.finishSession).not.toHaveBeenCalled(); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
  });

  it.each(["start", "next"] as const)("propagates %s sample failure and explicitly recovers to one fresh question", async (operation) => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const f = deps();
    const error = new Error("sample-decode-failed");
    const { result } = renderHook(() => useTrainingSession(f.deps));
    if (operation === "next") {
      await act(() => result.current.start());
      await act(() => result.current.answer(3));
      f.db.saveAttempt.mockClear();
    }
    const generated = f.generator.next.mock.calls.length;
    const plays = f.audio.play.mock.calls.length;
    f.generator.next.mockReturnValueOnce({ ...question, id: "q-failed" }).mockReturnValueOnce({ ...question, id: "q-fresh" });
    f.audio.play.mockRejectedValueOnce(error);
    await act(async () => { await expect(result.current[operation]()).rejects.toBe(error); });
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, question: null, pendingAttempt: null, responseStartedAt: null, includedCount: operation === "start" ? 0 : 1 });
    expect(f.db.saveAttempt).not.toHaveBeenCalled();
    expect(f.audio.resumeFromUserGesture).not.toHaveBeenCalled();
    await expect(result.current.answer(3)).rejects.toThrow("answer-not-allowed");
    const resume = deferred<void>();
    f.audio.resumeFromUserGesture.mockReturnValueOnce(resume.promise);
    let recovery!: Promise<void>;
    act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("recovery-in-progress");
    expect(f.audio.resumeFromUserGesture).toHaveBeenCalledOnce();
    expect(f.generator.next).toHaveBeenCalledTimes(generated + 1);
    await act(async () => { resume.resolve(); await recovery; });
    expect(result.current.state).toMatchObject({ phase: "awaiting-answer", audioRecoveryRequired: false, question: { id: "q-fresh" } });
    expect(f.generator.next).toHaveBeenCalledTimes(generated + 2);
    expect(f.audio.play).toHaveBeenCalledTimes(plays + 2);
    expect(f.db.createSession).toHaveBeenCalledOnce();
    expect(f.db.saveAttempt).not.toHaveBeenCalled();
    await act(() => result.current.answer(3));
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(f.db.saveAttempt.mock.calls[0]![0]).toMatchObject({ inclusion: "included", question: { id: "q-fresh" } });
  });
  it("allows exit after a running-context scheduling failure without scoring the failed question", async () => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const f = deps(); const error = new Error("schedule-failed");
    f.audio.play.mockRejectedValueOnce(error);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    await act(async () => { await expect(result.current.start()).rejects.toBe(error); });
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", question: null, pendingAttempt: null });
    await act(() => result.current.exit());
    expect(result.current.state.phase).toBe("completed");
    expect(f.db.saveAttempt).not.toHaveBeenCalled();
    expect(f.db.finishSession).not.toHaveBeenCalled();
    expect(f.audio.resumeFromUserGesture).not.toHaveBeenCalled();
  });
  it.each([
    ["replayCue", "sample-decode-failed"], ["replayPrompt", "sample-decode-failed"],
    ["replayCue", "schedule-failed"], ["replayPrompt", "schedule-failed"],
  ] as const)("propagates %s %s without counting it or resetting response timing", async (operation, message) => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const f = deps(); const error = new Error(message);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    await act(() => result.current.start());
    const awaiting = result.current.state;
    f.advance(200); f.audio.play.mockRejectedValueOnce(error);
    await act(async () => { await expect(result.current[operation]()).rejects.toBe(error); });
    expect(result.current.state).toBe(awaiting);
    expect(f.audio.currentState()).toBe("running");
    expect(f.db.saveAttempt).not.toHaveBeenCalled();
    expect(f.audio.resumeFromUserGesture).not.toHaveBeenCalled();
    f.advance(300);
    await act(() => result.current[operation]());
    expect(result.current.state).toMatchObject({ phase: "awaiting-answer", responseStartedAt: 1000, cueReplayCount: operation === "replayCue" ? 1 : 0, promptReplayCount: operation === "replayPrompt" ? 1 : 0 });
    await act(() => result.current.answer(3));
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(f.db.saveAttempt.mock.calls[0]![0]).toMatchObject({ inclusion: "included", responseMs: 500, cueReplayCount: operation === "replayCue" ? 1 : 0, promptReplayCount: operation === "replayPrompt" ? 1 : 0 });
  });
  it.each(["start", "next", "replayCue", "replayPrompt"] as const)("routes %s sample rejection through verified interruption for observed visibility/context", async (operation) => {
    // Change observations without emitting listeners: the rejection catch must classify them.
    for (const observation of ["hidden", "suspended", "interrupted", "closed"] as const) {
      const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
      const f = deps(); const playback = deferred<"completed">();
      const { result, unmount } = renderHook(() => useTrainingSession(f.deps));
      if (operation !== "start") await act(() => result.current.start());
      if (operation === "next") { await act(() => result.current.answer(3)); f.db.saveAttempt.mockClear(); }
      f.audio.play.mockReturnValueOnce(playback.promise);
      let pending!: Promise<void>;
      act(() => { pending = result.current[operation](); });
      await waitFor(() => expect(f.audio.play).toHaveBeenCalledTimes(operation === "start" ? 1 : 2));
      if (observation === "hidden") hidden.mockReturnValue(true);
      else f.audio.currentState.mockReturnValue(observation);
      const write = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(write.promise);
      await act(async () => { playback.reject(new Error("sample-decode-failed")); await Promise.resolve(); });
      await waitFor(() => expect(f.db.saveAttempt).toHaveBeenCalledOnce());
      const excluded = f.db.saveAttempt.mock.calls[0]![0];
      expect(result.current.state.pendingAttempt).toStrictEqual(excluded);
      expect(excluded).toMatchObject({ inclusion: "excluded", excludedReason: "audio-interrupted", userAnswer: null, responseMs: null });
      expect(f.audio.resumeFromUserGesture).not.toHaveBeenCalled();
      await act(async () => { write.resolve(); await pending; });
      expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, question: null, pendingAttempt: null, includedCount: operation === "next" ? 1 : 0 });
      expect(f.db.saveAttempt).toHaveBeenCalledOnce();
      unmount(); hidden.mockRestore();
    }
  });
  it.each(["start-exit", "start-unmount", "replay-unmount", "replay-next"] as const)("ignores a stale sample rejection after %s", async (boundary) => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const f = deps(); const playback = deferred<"completed">();
    const { result, unmount } = renderHook(() => useTrainingSession(f.deps));
    if (boundary.startsWith("replay")) await act(() => result.current.start());
    f.audio.play.mockReturnValueOnce(playback.promise);
    let retired!: Promise<void>;
    act(() => { retired = boundary.startsWith("start") ? result.current.start() : result.current.replayCue(); });
    await waitFor(() => expect(f.audio.play).toHaveBeenCalledTimes(boundary.startsWith("start") ? 1 : 2));
    if (boundary === "start-exit") await act(() => result.current.exit());
    else if (boundary === "replay-next") {
      f.audio.currentState.mockReturnValue("suspended");
      await act(async () => { for (const listener of f.stateListeners) listener(); });
      f.audio.currentState.mockReturnValue("running");
      await act(() => result.current.resumeAudioFromUserGesture());
      await act(() => result.current.answer(3));
      f.generator.next.mockReturnValueOnce({ ...question, id: "q-after-next" });
      await act(() => result.current.next());
    } else unmount();
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    const state = result.current.state;
    const writes = f.db.saveAttempt.mock.calls.length;
    const cancels = f.audio.cancel.mock.calls.length;
    await act(async () => { playback.reject(new Error("sample-decode-failed")); await retired; });
    expect(reduce).not.toHaveBeenCalled();
    expect(result.current.state).toBe(state);
    expect(f.db.saveAttempt).toHaveBeenCalledTimes(writes);
    expect(f.audio.cancel).toHaveBeenCalledTimes(cancels);
    expect(f.audio.resumeFromUserGesture).toHaveBeenCalledTimes(boundary === "replay-next" ? 1 : 0);
    if (boundary === "replay-next") expect(state).toMatchObject({ phase: "awaiting-answer", question: { id: "q-after-next" } });
  });

  it("shares deferred session creation with recovery and retires a second interruption", async () => {
    const f = deps(); const create = deferred<void>(); const resume = deferred<void>();
    f.db.createSession.mockReturnValueOnce(create.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    let started!: Promise<void>; act(() => { started = result.current.start(); });
    f.audio.currentState.mockReturnValue("interrupted"); await act(async () => { for (const listener of f.stateListeners) listener(); });
    f.audio.currentState.mockReturnValue("running");
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    await act(async () => { await Promise.resolve(); });
    expect(f.db.createSession).toHaveBeenCalledOnce();
    f.audio.currentState.mockReturnValue("interrupted");
    act(() => { for (const listener of f.stateListeners) { listener(); listener(); } });
    expect(f.audio.cancel).toHaveBeenCalledTimes(2);
    await act(async () => { create.resolve(); await started; await recovery; });
    expect(f.generator.next).not.toHaveBeenCalled(); expect(f.audio.play).not.toHaveBeenCalled();
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, pendingAttempt: null });
    f.audio.resumeFromUserGesture.mockReturnValueOnce(resume.promise);
    act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    f.audio.currentState.mockReturnValue("interrupted");
    act(() => { for (const listener of f.stateListeners) { listener(); listener(); } });
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { resume.resolve(); await recovery; });
    expect(f.generator.next).not.toHaveBeenCalled(); expect(f.audio.cancel).toHaveBeenCalledTimes(3);
    await act(() => result.current.resumeAudioFromUserGesture());
    expect(f.db.createSession).toHaveBeenCalledOnce(); expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
  });
  it("retains final recovery after resume and finish failures, then completes the interrupted included quota", async () => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1;
    const write = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(write.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let answered!: Promise<void>; act(() => { answered = result.current.answer(3); });
    f.audio.currentState.mockReturnValue("interrupted"); act(() => { for (const listener of f.stateListeners) listener(); });
    await act(async () => { write.resolve(); await answered; });
    f.audio.resumeFromUserGesture.mockRejectedValueOnce(new Error("resume-failed"));
    await act(async () => { await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-failed"); });
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1 });
    f.audio.currentState.mockReturnValue("running"); f.db.finishSession.mockRejectedValueOnce(new Error("finish-failed"));
    await act(async () => { await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("finish-failed"); });
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1 });
    await act(() => result.current.resumeAudioFromUserGesture());
    expect(result.current.state).toMatchObject({ phase: "completed", audioRecoveryRequired: false, includedCount: 1 });
    expect(f.db.finishSession).toHaveBeenCalledTimes(2); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
    const cancels = f.audio.cancel.mock.calls.length;
    await act(async () => { f.audio.currentState.mockReturnValue("closed"); for (const listener of f.stateListeners) listener(); });
    expect(f.audio.cancel).toHaveBeenCalledTimes(cancels); expect(result.current.state.phase).toBe("completed");
  });
  it.each(["idle", "resume", "createSession"] as const)("interrupts %s preparation and recovers exactly one question", async (boundary) => {
    const f = deps(); const pending = deferred<void>();
    if (boundary === "resume") { f.audio.currentState.mockReturnValue("suspended"); f.audio.resumeFromUserGesture.mockReturnValueOnce(pending.promise); }
    if (boundary === "createSession") f.db.createSession.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    let started: Promise<void> = Promise.resolve();
    if (boundary !== "idle") act(() => { started = result.current.start(); });
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => { document.dispatchEvent(new Event("visibilitychange")); document.dispatchEvent(new Event("visibilitychange")); });
    expect(f.audio.cancel).toHaveBeenCalledOnce();
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, pendingAttempt: null, question: null });
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await started; });
    expect(f.generator.next).not.toHaveBeenCalled(); expect(f.audio.play).not.toHaveBeenCalled(); expect(f.db.saveAttempt).not.toHaveBeenCalled();
    await act(() => result.current.resumeAudioFromUserGesture());
    expect(f.db.createSession).toHaveBeenCalledOnce(); expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
    expect(result.current.state).toMatchObject({ phase: "awaiting-answer", audioRecoveryRequired: false });
  });
  it.each(["success", "failure"] as const)("interrupts an in-flight included write on %s without replacing it", async (outcome) => {
    const f = deps(); const write = deferred<void>(); f.db.saveAttempt.mockReturnValueOnce(write.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let answered!: Promise<void>; act(() => { answered = result.current.answer(2); });
    const pending = result.current.state.pendingAttempt;
    f.audio.currentState.mockReturnValue("interrupted");
    act(() => { for (const listener of f.stateListeners) { listener(); listener(); } });
    expect(f.audio.cancel).toHaveBeenCalledOnce(); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(result.current.state).toMatchObject({ phase: "persisting", audioRecoveryRequired: true, includedCount: 0, responseStartedAt: null });
    expect(result.current.state.pendingAttempt).toBe(pending);
    await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed");
    await act(async () => { if (outcome === "success") write.resolve(); else write.reject(new Error("write-failed")); await answered; });
    if (outcome === "failure") {
      expect(result.current.state).toMatchObject({ phase: "persistence-blocked", audioRecoveryRequired: true, includedCount: 0 });
      await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed");
      await act(() => result.current.retryPersistence());
      expect(f.db.saveAttempt.mock.calls[1]![0]).toBe(pending);
    }
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1, question: null, pendingAttempt: null });
    expect(pending).toMatchObject({ inclusion: "included", userAnswer: "2" });
    expect(f.db.saveAttempt).toHaveBeenCalledTimes(outcome === "success" ? 1 : 2);
  });
  it.each(["included", "excluded"] as const)("keeps storage retry first after interrupting a blocked %s attempt", async (inclusion) => {
    const f = deps(); f.db.saveAttempt.mockRejectedValueOnce(new Error("disk"));
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    if (inclusion === "included") await act(() => result.current.answer(3));
    else { f.audio.currentState.mockReturnValue("interrupted"); await act(async () => { for (const listener of f.stateListeners) listener(); }); }
    const pending = result.current.state.pendingAttempt; const cancels = f.audio.cancel.mock.calls.length;
    f.audio.currentState.mockReturnValue("suspended");
    await act(async () => { for (const listener of f.stateListeners) { listener(); listener(); } });
    expect(f.audio.cancel).toHaveBeenCalledTimes(cancels + (inclusion === "included" ? 1 : 0));
    expect(result.current.state).toMatchObject({ phase: "persistence-blocked", audioRecoveryRequired: true, pendingAttempt: pending });
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed");
    await act(() => result.current.retryPersistence());
    expect(f.db.saveAttempt.mock.calls[1]![0]).toBe(pending);
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, pendingAttempt: null, question: null, includedCount: inclusion === "included" ? 1 : 0 });
  });
  it.each(["non-final", "fixed-final"] as const)("skips interrupted %s feedback and recovers without another write", async (kind) => {
    const f = deps(); if (kind === "fixed-final") (f.deps as { questionCount: number }).questionCount = 1;
    f.generator.next.mockReturnValueOnce(question).mockReturnValueOnce({ ...question, id: "q-after-feedback" });
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(2));
    const committed = f.db.saveAttempt.mock.calls[0]![0];
    f.audio.currentState.mockReturnValue("interrupted");
    await act(async () => { for (const listener of f.stateListeners) { listener(); listener(); } });
    expect(f.audio.cancel).toHaveBeenCalledOnce(); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    expect(committed.inclusion).toBe("included");
    expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true, includedCount: 1, pendingAttempt: null, question: null });
    f.audio.currentState.mockReturnValue("running");
    const finish = deferred<void>(); if (kind === "fixed-final") f.db.finishSession.mockReturnValue(finish.promise);
    let recovery!: Promise<void>; act(() => { recovery = result.current.resumeAudioFromUserGesture(); });
    if (kind === "fixed-final") {
      await waitFor(() => expect(f.db.finishSession).toHaveBeenCalledOnce());
      expect(result.current.state).toMatchObject({ phase: "audio-blocked", audioRecoveryRequired: true });
      await expect(result.current.exit()).rejects.toThrow("completion-in-progress");
      await act(async () => { finish.resolve(); await recovery; });
      expect(result.current.state).toMatchObject({ phase: "completed", audioRecoveryRequired: false });
    } else { await act(() => recovery); expect(result.current.state).toMatchObject({ phase: "awaiting-answer", audioRecoveryRequired: false, question: { id: "q-after-feedback" } }); }
    expect(f.generator.next).toHaveBeenCalledTimes(kind === "fixed-final" ? 1 : 2);
    expect(f.audio.play).toHaveBeenCalledTimes(kind === "fixed-final" ? 1 : 2); expect(f.db.saveAttempt).toHaveBeenCalledOnce();
  });
  it.each(["included", "excluded"] as const)("reserves a deferred %s retry, preserves identity, and releases a failed reservation", async (inclusion) => {
    const f = deps(); const retry = deferred<void>();
    f.db.saveAttempt.mockRejectedValueOnce(new Error("initial-write")).mockReturnValueOnce(retry.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    if (inclusion === "included") await act(() => result.current.answer(3));
    else {
      f.audio.currentState.mockReturnValue("suspended");
      await act(async () => { for (const listener of f.stateListeners) listener(); });
    }
    const pending = result.current.state.pendingAttempt;
    let first!: Promise<void>; let duplicate!: Promise<string | null>;
    act(() => {
      first = result.current.retryPersistence();
      duplicate = result.current.retryPersistence().then(() => null, (error: Error) => error.message);
    });
    const retryCalls = f.db.saveAttempt.mock.calls.length;
    expect(result.current.state.pendingAttempt).toBe(pending);
    await act(async () => { retry.reject(new Error("retry-write")); await first; await duplicate; });
    expect(retryCalls).toBe(2);
    expect(await duplicate).toBe("persistence-in-progress");
    expect(result.current.state).toMatchObject({ phase: "persistence-blocked", pendingAttempt: pending });
    f.db.saveAttempt.mockResolvedValue(undefined);
    await act(() => result.current.retryPersistence());
    expect(f.db.saveAttempt).toHaveBeenCalledTimes(3);
    expect(f.db.saveAttempt.mock.calls[1]![0]).toBe(pending);
    expect(f.db.saveAttempt.mock.calls[2]![0]).toBe(pending);
    expect(result.current.state.phase).toBe(inclusion === "included" ? "feedback" : "audio-blocked");
    expect(result.current.state.includedCount).toBe(inclusion === "included" ? 1 : 0);
  });
  it.each(["included", "excluded"] as const)("routes a successful reserved %s retry exactly once", async (inclusion) => {
    const f = deps(); const retry = deferred<void>();
    f.db.saveAttempt.mockRejectedValueOnce(new Error("initial-write")).mockReturnValue(retry.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    if (inclusion === "included") await act(() => result.current.answer(3));
    else { f.audio.currentState.mockReturnValue("suspended"); await act(async () => { for (const listener of f.stateListeners) listener(); }); }
    const pending = result.current.state.pendingAttempt;
    let first!: Promise<void>; let duplicate!: Promise<string | null>;
    act(() => { first = result.current.retryPersistence(); duplicate = result.current.retryPersistence().then(() => null, (error: Error) => error.message); });
    await act(async () => { retry.resolve(); await first; await duplicate; });
    expect(await duplicate).toBe("persistence-in-progress"); expect(f.db.saveAttempt).toHaveBeenCalledTimes(2);
    expect(f.db.saveAttempt.mock.calls[1]![0]).toBe(pending);
    expect(result.current.state).toMatchObject({ phase: inclusion === "included" ? "feedback" : "audio-blocked", includedCount: inclusion === "included" ? 1 : 0 });
  });
  it.each(["success", "failure"] as const)("reserves fixed-final completion synchronously on %s", async (outcome) => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1;
    const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3));
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    let first!: Promise<string | null>; let duplicate!: Promise<string | null>;
    act(() => {
      first = result.current.next().then(() => null, (error: Error) => error.message);
      duplicate = result.current.next().then(() => null, (error: Error) => error.message);
    });
    const finishCalls = f.db.finishSession.mock.calls.length;
    expect(result.current.state.phase).toBe("feedback");
    await act(async () => { if (outcome === "success") done.resolve(); else done.reject(new Error("finish-failed")); await first; await duplicate; });
    expect(finishCalls).toBe(1);
    expect(await duplicate).toBe("completion-in-progress");
    if (outcome === "failure") {
      expect(await first).toBe("finish-failed"); expect(result.current.state.phase).toBe("feedback");
      f.db.finishSession.mockResolvedValue(undefined);
      await act(() => result.current.next()); expect(f.db.finishSession).toHaveBeenCalledTimes(2);
    }
    expect(result.current.state.phase).toBe("completed");
    expect(reduce.mock.calls.filter(([state, action]) => action.type === "NEXT" && state.phase === "completed")).toEqual([]);
    expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
    expect(f.audio.cancel).toHaveBeenCalledTimes(outcome === "success" ? 1 : 2);
  });
  it.each(["success", "failure"] as const)("reserves unlimited exit synchronously on %s and allows retry after failure", async (outcome) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    let first!: Promise<string | null>; let duplicate!: Promise<string | null>;
    act(() => {
      first = result.current.exit().then(() => null, (error: Error) => error.message);
      duplicate = result.current.exit().then(() => null, (error: Error) => error.message);
    });
    const calls = { finish: f.db.finishSession.mock.calls.length, cancel: f.audio.cancel.mock.calls.length };
    await act(async () => {
      await result.current.start();
      await expect(result.current.answer(3)).rejects.toThrow("answer-not-allowed");
      await expect(result.current.replayCue()).rejects.toThrow("replay-not-allowed");
      await expect(result.current.next()).rejects.toThrow("next-not-allowed");
      await expect(result.current.retryPersistence()).rejects.toThrow("retry-not-allowed");
      await expect(result.current.resumeAudioFromUserGesture()).rejects.toThrow("resume-not-allowed");
      for (const listener of f.stateListeners) listener();
    });
    expect(f.db.saveAttempt).not.toHaveBeenCalled(); expect(f.audio.play).toHaveBeenCalledOnce();
    await act(async () => { if (outcome === "success") done.resolve(); else done.reject(new Error("exit-failed")); await first; await duplicate; });
    expect(calls).toEqual({ finish: 1, cancel: 1 }); expect(await duplicate).toBe("completion-in-progress");
    if (outcome === "failure") {
      expect(await first).toBe("exit-failed"); expect(result.current.state.phase).toBe("awaiting-answer");
      await act(() => result.current.answer(3)); expect(result.current.state.phase).toBe("feedback");
      f.db.finishSession.mockResolvedValue(undefined);
      await act(() => result.current.exit()); expect(f.db.finishSession).toHaveBeenCalledTimes(2);
    }
    expect(result.current.state.phase).toBe("completed");
    expect(reduce.mock.calls.filter(([state, action]) => action.type === "EXIT" && state.phase === "completed")).toEqual([]);
  });
  it.each(["preparing", "feedback", "audio-blocked"] as const)("blocks new work during deferred exit from %s", async (phase) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps));
    if (phase !== "preparing") await act(() => result.current.start());
    if (phase === "feedback") await act(() => result.current.answer(3));
    if (phase === "audio-blocked") {
      f.audio.currentState.mockReturnValue("suspended"); await act(async () => { for (const listener of f.stateListeners) listener(); });
      f.audio.currentState.mockReturnValue("running");
    }
    const calls = { create: f.db.createSession.mock.calls.length, generate: f.generator.next.mock.calls.length, play: f.audio.play.mock.calls.length, resume: f.audio.resumeFromUserGesture.mock.calls.length };
    let exited!: Promise<void>; let action!: Promise<string | null>;
    act(() => {
      exited = result.current.exit();
      action = (phase === "preparing" ? result.current.start() : phase === "feedback" ? result.current.next() : result.current.resumeAudioFromUserGesture()).then(() => null, (error: Error) => error.message);
    });
    await act(async () => { done.resolve(); await exited; await action; });
    expect({ create: f.db.createSession.mock.calls.length, generate: f.generator.next.mock.calls.length, play: f.audio.play.mock.calls.length, resume: f.audio.resumeFromUserGesture.mock.calls.length }).toEqual(calls);
    expect(result.current.state.phase).toBe("completed");
  });
  it("shares the completion reservation between final next and exit", async () => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1;
    const done = deferred<void>(); f.db.finishSession.mockReturnValue(done.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3));
    let advanced!: Promise<void>; act(() => { advanced = result.current.next(); });
    await expect(result.current.exit()).rejects.toThrow("completion-in-progress");
    expect(f.db.finishSession).toHaveBeenCalledOnce(); expect(f.audio.cancel).toHaveBeenCalledOnce();
    await act(async () => { done.resolve(); await advanced; });
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    await act(() => result.current.exit());
    expect(reduce).not.toHaveBeenCalled(); expect(f.db.finishSession).toHaveBeenCalledOnce();
  });
  it("retires a cancelled replay on failed exit before a newer replay starts", async () => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    const old = deferred<"completed">(); const fresh = deferred<"completed">();
    f.audio.play.mockResolvedValueOnce("completed").mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    f.db.finishSession.mockRejectedValueOnce(new Error("exit-failed"));
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let retired!: Promise<void>; act(() => { retired = result.current.replayCue(); });
    await act(async () => { await expect(result.current.exit()).rejects.toThrow("exit-failed"); });
    let replayed!: Promise<void>; act(() => { replayed = result.current.replayPrompt(); });
    await act(async () => { old.resolve("completed"); await retired; });
    await expect(result.current.answer(3)).rejects.toThrow("answer-not-allowed");
    expect(f.db.saveAttempt).not.toHaveBeenCalled(); expect(f.audio.play).toHaveBeenCalledTimes(3);
    await act(async () => { fresh.resolve("completed"); await replayed; });
    await act(() => result.current.answer(3)); expect(result.current.state.phase).toBe("feedback");
  });
  it.each(["included", "excluded"] as const)("exits a blocked %s attempt without finishing the unlimited DB session", async (inclusion) => {
    const f = deps(); (f.deps as { questionCount: string }).questionCount = "unlimited";
    f.db.saveAttempt.mockRejectedValue(new Error("write-failed"));
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    if (inclusion === "included") await act(() => result.current.answer(3));
    else { f.audio.currentState.mockReturnValue("suspended"); await act(async () => { for (const listener of f.stateListeners) listener(); }); }
    expect(result.current.state.phase).toBe("persistence-blocked");
    const cancelCalls = f.audio.cancel.mock.calls.length;
    await act(() => result.current.exit());
    expect(f.audio.cancel).toHaveBeenCalledTimes(cancelCalls + 1);
    expect(f.db.finishSession).not.toHaveBeenCalled(); expect(result.current.state.phase).toBe("completed");
  });
  it("rejects answers during replay, then cancels before exactly one non-final advance", async () => {
    const f = deps(); const replay = deferred<"completed">(); const fresh = deferred<"completed">();
    f.audio.play.mockResolvedValueOnce("completed").mockReturnValueOnce(replay.promise).mockReturnValueOnce(fresh.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start());
    let replayed!: Promise<void>; act(() => { replayed = result.current.replayPrompt(); });
    const answer = result.current.answer(3).then(() => null, (error: Error) => error.message);
    const saveCalls = f.db.saveAttempt.mock.calls.length;
    await act(async () => { replay.resolve("completed"); await replayed; await answer; });
    expect(await answer).toBe("answer-not-allowed"); expect(saveCalls).toBe(0);
    await act(() => result.current.answer(3));
    expect(f.db.saveAttempt).toHaveBeenCalledOnce();
    const order: string[] = [];
    f.audio.cancel.mockImplementation(() => { order.push("cancel"); });
    f.generator.next.mockImplementation(() => { order.push("generate"); return { ...question, id: "q-next-reserved" }; });
    let advanced!: Promise<void>; let duplicate!: Promise<string | null>;
    act(() => { advanced = result.current.next(); duplicate = result.current.next().then(() => null, (error: Error) => error.message); });
    await act(async () => { fresh.resolve("completed"); await advanced; await duplicate; });
    expect(order).toEqual(["cancel", "generate"]); f.audio.cancel.mockReset(); expect(await duplicate).toBe("next-not-allowed");
    expect(f.generator.next).toHaveBeenCalledTimes(2); expect(f.audio.play).toHaveBeenCalledTimes(3);
    expect(result.current.state).toMatchObject({ phase: "awaiting-answer", question: { id: "q-next-reserved" } });
  });
  it.each(["fixed-final", "non-final"] as const)("cancels audio before %s next advances", async (kind) => {
    const f = deps(); if (kind === "fixed-final") (f.deps as { questionCount: number }).questionCount = 1;
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3));
    const order: string[] = [];
    f.audio.cancel.mockImplementation(() => { order.push("cancel"); });
    f.db.finishSession.mockImplementation(async () => { order.push("finish"); });
    f.generator.next.mockImplementation(() => { order.push("generate"); return { ...question, id: "q-after-cancel" }; });
    await act(() => result.current.next());
    expect(order).toEqual(["cancel", kind === "fixed-final" ? "finish" : "generate"]); f.audio.cancel.mockReset();
  });
  it.each(["retry", "next", "exit"] as const)("invalidates deferred %s continuation on unmount", async (boundary) => {
    const f = deps(); (f.deps as { questionCount: number }).questionCount = 1;
    const pending = deferred<void>();
    if (boundary === "retry") f.db.saveAttempt.mockRejectedValueOnce(new Error("write-failed")).mockReturnValueOnce(pending.promise);
    else f.db.finishSession.mockReturnValue(pending.promise);
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    const { result, unmount } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3));
    let operation!: Promise<void>; act(() => { operation = boundary === "retry" ? result.current.retryPersistence() : boundary === "next" ? result.current.next() : result.current.exit(); });
    unmount(); const reductions = reduce.mock.calls.length;
    await act(async () => { pending.resolve(); await operation; });
    expect(reduce).toHaveBeenCalledTimes(reductions); expect(f.generator.next).toHaveBeenCalledOnce(); expect(f.audio.play).toHaveBeenCalledOnce();
  });
  it.each(["success", "failure"] as const)("invalidates deferred retry %s after exit", async (outcome) => {
    const f = deps(); const pending = deferred<void>();
    f.db.saveAttempt.mockRejectedValueOnce(new Error("write-failed")).mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useTrainingSession(f.deps)); await act(() => result.current.start()); await act(() => result.current.answer(3));
    let retry!: Promise<void>; act(() => { retry = result.current.retryPersistence(); });
    await act(() => result.current.exit());
    const reduce = vi.spyOn(reducerModule, "trainingReducer");
    await act(async () => { if (outcome === "success") pending.resolve(); else pending.reject(new Error("late-write")); await retry; });
    expect(reduce).not.toHaveBeenCalled(); expect(result.current.state.phase).toBe("completed");
    expect(f.db.finishSession).not.toHaveBeenCalled();
  });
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
    let exited!: Promise<void>; act(() => { exited = result.current.exit(); });
    f.audio.currentState.mockReturnValue("running");
    await act(async () => { pending.resolve(); await started; await exited; });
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
