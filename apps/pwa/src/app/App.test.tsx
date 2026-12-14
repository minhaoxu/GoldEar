import {render,screen,cleanup,waitFor,act} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import type {AudioEngine} from "../audio/audio-engine";
import {App} from "./App";
import {openGoldenEarDb, type GoldenEarDb} from "../storage/db";
import {
  trainingAttemptsFixture,
  trainingSessionFixture,
  validConfig,
} from "../test/ui-fixtures";
import {loadLastConfig} from "../storage/preferences";
import {DEFAULT_INTERVAL_CONFIG} from "../ui/IntervalConfig";
beforeEach(()=>localStorage.clear());afterEach(cleanup);
function fakeAudio() {return {currentState:vi.fn(()=>"running"),subscribeState:vi.fn(()=>()=>{}),resumeFromUserGesture:vi.fn().mockResolvedValue(undefined),play:vi.fn().mockResolvedValue("completed"),cancel:vi.fn()} as unknown as AudioEngine;}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("delete-db-failed"));
    request.onblocked = () => reject(new Error("delete-db-blocked"));
  });
}
it("unlocks App navigation after fixed-session creation fails and exits locally", async () => {
  const name = `app-create-exit-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const finish = vi.spyOn(db, "finishSession");
  const create = vi.spyOn(db, "createSession").mockRejectedValueOnce(new Error("create-failed"));
  const audio = fakeAudio();
  const { unmount } = render(<App createAudio={() => audio} openDb={async () => db} registerUpdates={() => async () => {}} randomUUID={() => "failed-session"}/>);
  try {
    await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
    await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("无法开始训练");
    expect(screen.getByRole("status")).toHaveTextContent("正在准备训练");
    expect(screen.getByRole("button", { name: "统计" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "退出训练" }));
    expect(await screen.findByRole("heading", { name: "训练结束" })).toBeVisible();
    expect(screen.getByRole("button", { name: "训练" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "设置" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "统计" }));
    expect(await screen.findByRole("heading", { name: "练习表现" })).toBeVisible();
    expect(create).toHaveBeenCalledOnce();
    expect(finish).not.toHaveBeenCalled();
    expect(await db.getSession("failed-session")).toBeUndefined();
    expect(audio.play).not.toHaveBeenCalled();
  } finally {
    unmount(); db.close();
    await new Promise<void>(resolve => { indexedDB.deleteDatabase(name).onsuccess = () => resolve(); });
  }
});
it("persists the selected target on every newly created session", async () => {
  const name = `app-session-target-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const createSession = vi.spyOn(db, "createSession");
  const { unmount } = render(<App createAudio={() => fakeAudio()} openDb={async () => db} randomUUID={() => "session-10"}/>);
  try {
    await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
    await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
    await screen.findByRole("button", { name: "1级" });
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ id: "session-10", questionCount: 10 }));
  } finally {
    unmount(); db.close();
    await new Promise<void>(resolve => { indexedDB.deleteDatabase(name).onsuccess = () => resolve(); });
  }
});
it("imports and navigates without constructing browser audio",async()=>{const create=vi.fn(()=>fakeAudio());render(<App createAudio={create}/>);await userEvent.click(screen.getByRole("button",{name:"统计"}));expect(await screen.findByRole("heading",{name:"练习表现"})).toBeVisible();await userEvent.click(screen.getByRole("button",{name:"设置"}));expect(screen.getByRole("button",{name:"播放诊断音"})).toBeVisible();expect(create).not.toHaveBeenCalled();});
it("opens the enabled interval configuration from home", async () => {
  const db = await openGoldenEarDb(`app-interval-config-${crypto.randomUUID()}`);
  render(<App createAudio={() => fakeAudio()} openDb={async () => db} />);
  await userEvent.click(screen.getByRole("button", { name: /音程/ }));
  expect(screen.getByRole("heading", { name: "配置音程训练" })).toBeVisible();
  db.close();
});
it("resumes inside Start before opening DB and starts a real controller once",async()=>{const db=await openGoldenEarDb("app-start");const audio=fakeAudio();const order:string[]=[];let release!:()=>void;audio.resumeFromUserGesture=vi.fn(()=>{order.push("resume");return new Promise<void>(resolve=>{release=resolve;});});const open=vi.fn(async()=>{order.push("db");return db;});render(<App createAudio={()=>audio} openDb={open}/>);await userEvent.click(screen.getByRole("button",{name:/调内音级/}));await userEvent.click(screen.getByRole("button",{name:"开始训练"}));expect(order).toEqual(["resume"]);expect(localStorage.length).toBe(0);await act(async()=>release());expect(await screen.findByRole("button",{name:"1级"})).toBeVisible();expect(order).toEqual(["resume","db"]);expect(loadLastConfig(localStorage,"scale-degree")).toEqual(validConfig);expect(audio.play).toHaveBeenCalledOnce();await userEvent.click(screen.getByRole("button",{name:"1级"}));expect(await screen.findByText("答案已保存")).toBeVisible();await waitFor(async()=>expect(await db.listAttempts()).toHaveLength(1));await userEvent.click(screen.getByRole("button",{name:"退出训练"}));expect(await screen.findByRole("heading",{name:"训练结束"})).toBeVisible();db.close();});
it("starts an interval session and persists interval metadata", async () => {
  const db = await openGoldenEarDb(`app-interval-start-${crypto.randomUUID()}`);
  const createSession = vi.spyOn(db, "createSession");
  const saveAttempt = vi.spyOn(db, "saveAttempt");
  render(<App createAudio={() => fakeAudio()} openDb={async () => db} random={() => 0} randomUUID={() => "interval-session"} />);
  await userEvent.click(screen.getByRole("button", { name: /音程/ }));
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  const firstAnswer = await screen.findByRole("button", { name: "纯一度" });
  await userEvent.click(firstAnswer);
  expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
    id: "interval-session",
    exerciseKind: "interval",
    questionCount: 10,
    normalizedConfig: expect.objectContaining({
      exerciseKind: "interval",
      candidateSet: DEFAULT_INTERVAL_CONFIG.candidateSet,
      intervalForms: ["melodicAscending"],
    }),
    configFingerprint: expect.any(String),
  }));
  await waitFor(() => expect(saveAttempt).toHaveBeenCalledWith(expect.objectContaining({
    userAnswer: "P1",
    question: expect.objectContaining({
      exerciseKind: "interval",
      correctAnswer: expect.any(String),
      cuePlan: null,
      musicMetadata: expect.objectContaining({
        form: "melodicAscending",
        firstMidi: expect.any(Number),
        secondMidi: expect.any(Number),
      }),
    }),
  })));
  expect(loadLastConfig(localStorage, "interval")).toEqual(DEFAULT_INTERVAL_CONFIG);
  db.close();
});
it("does not remember config if session creation fails",async()=>{const db=await openGoldenEarDb("app-failed-start");db.createSession=vi.fn().mockRejectedValue(new Error("disk-full"));render(<App createAudio={()=>fakeAudio()} openDb={async()=>db}/>);await userEvent.click(screen.getByRole("button",{name:/调内音级/}));await userEvent.click(screen.getByRole("button",{name:"开始训练"}));expect(await screen.findByRole("alert")).toHaveTextContent("操作未完成");expect(loadLastConfig(localStorage,"scale-degree")).toBeNull();expect(await screen.findByRole("button",{name:"重试开始"})).toBeVisible();db.close();});
it("does not remember interval config if interval session creation fails",async()=>{const db=await openGoldenEarDb(`app-failed-interval-start-${crypto.randomUUID()}`);db.createSession=vi.fn().mockRejectedValue(new Error("disk-full"));render(<App createAudio={()=>fakeAudio()} openDb={async()=>db}/>);await userEvent.click(screen.getByRole("button",{name:/音程/}));await userEvent.click(screen.getByRole("button",{name:"开始训练"}));expect(await screen.findByRole("alert")).toHaveTextContent("操作未完成");expect(loadLastConfig(localStorage,"interval")).toBeNull();expect(await screen.findByRole("button",{name:"重试开始"})).toBeVisible();db.close();});
it("diagnostic resumes before playing and tolerates persist false",async()=>{const audio=fakeAudio();const order:string[]=[];audio.resumeFromUserGesture=vi.fn(async()=>{order.push("resume");});audio.play=vi.fn(async()=>{order.push("play");return "completed" as const;});vi.stubGlobal("navigator",{...navigator,storage:{persisted:async()=>false,persist:async()=>false}});render(<App createAudio={()=>audio}/>);await userEvent.click(screen.getByRole("button",{name:"设置"}));await userEvent.click(screen.getByRole("button",{name:"播放诊断音"}));expect(order).toEqual(["resume","play"]);await userEvent.click(screen.getByRole("button",{name:"请求持久存储"}));expect(await screen.findByText(/浏览器未授予持久存储/)).toBeVisible();vi.unstubAllGlobals();});
it("requires a fresh gesture if audio suspends during session preparation",async()=>{
  const db=await openGoldenEarDb("app-suspended-preparation");
  const audio=fakeAudio();let state="running";
  audio.currentState=vi.fn(()=>state as ReturnType<AudioEngine["currentState"]>);
  render(<App createAudio={()=>audio} openDb={async()=>{state="suspended";return db;}}/>);
  await userEvent.click(screen.getByRole("button",{name:/调内音级/}));
  await userEvent.click(screen.getByRole("button",{name:"开始训练"}));
  expect(await screen.findByRole("heading",{name:"调内音级"})).toBeVisible();
  expect(audio.resumeFromUserGesture).toHaveBeenCalledOnce();
  expect(await screen.findByRole("button",{name:"重试开始"})).toBeVisible();
  expect(loadLastConfig(localStorage,"scale-degree")).toBeNull();
  db.close();
});
it("uses the default piano provider and the same lazy native context for decode and playback",async()=>{
  const contexts: DemoContext[]=[];
  class DemoContext extends EventTarget {
    state="suspended";currentTime=0;destination={};
    constructor(){super();contexts.push(this);}
    resume=vi.fn(async()=>{this.state="running";});
    decodeAudioData=vi.fn(async()=>({}) as AudioBuffer);
    createGain=()=>({connect:vi.fn(),disconnect:vi.fn(),gain:{setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn()}});
    createBufferSource=()=>{
      const node={buffer:null,onended:null as (()=>void)|null,playbackRate:{value:1},connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(()=>{queueMicrotask(()=>node.onended?.());})};
      return node;
    };
  }
  vi.stubGlobal("AudioContext",DemoContext);
  const fetcher=vi.fn(async()=>new Response(new ArrayBuffer(8)));
  vi.stubGlobal("fetch",fetcher);
  const db=await openGoldenEarDb("app-native-boundary");
  render(<App openDb={async()=>db}/>);
  expect(contexts).toHaveLength(0);
  await userEvent.click(screen.getByRole("button",{name:/调内音级/}));
  expect(contexts).toHaveLength(0);
  await userEvent.click(screen.getByRole("button",{name:"开始训练"}));
  expect(await screen.findByRole("button",{name:"1级"})).toBeVisible();
  expect(contexts).toHaveLength(1);
  expect(contexts[0].resume).toHaveBeenCalledOnce();
  expect(fetcher).toHaveBeenCalledWith("/audio/piano-demo-v2/tone-40.wav",undefined);
  expect(contexts[0].decodeAudioData).toHaveBeenCalledTimes(fetcher.mock.calls.length);
  await userEvent.click(screen.getByRole("button",{name:"退出训练"}));
  await userEvent.click(screen.getByRole("button",{name:"设置"}));
  await userEvent.click(screen.getByRole("button",{name:"播放诊断音"}));
  expect(contexts).toHaveLength(1);
  vi.unstubAllGlobals();db.close();
});
function controlledRegistration() {
  let notify: (() => void) | undefined;
  const update = vi.fn<(reloadPage?: boolean) => Promise<void>>().mockResolvedValue(undefined);
  const register = vi.fn((onNeedRefresh: () => void) => { notify = onNeedRefresh; return update; });
  return { register, update, notify: () => notify?.() };
}
it("registers PWA updates explicitly and offers an actionable inactive-session prompt", async () => {
  const pwa = controlledRegistration();
  render(<App registerUpdates={pwa.register}/>);
  expect(pwa.register).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "刷新以更新" })).toBeNull();
  await act(async () => pwa.notify());
  expect(screen.getByRole("status")).toHaveTextContent("有新版本可用");
  await userEvent.click(screen.getByRole("button", { name: "刷新以更新" }));
  expect(pwa.update).toHaveBeenCalledExactlyOnceWith(true);
});
it("shows a pending update after an early fixed-session exit completes locally", async () => {
  const pwa = controlledRegistration();
  const db = await openGoldenEarDb("app-pwa-exit");
  const finish = vi.spyOn(db, "finishSession");
  render(<App registerUpdates={pwa.register} createAudio={() => fakeAudio()} openDb={async () => db}/>);
  await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  await screen.findByRole("button", { name: "1级" });
  await act(async () => pwa.notify());
  expect(screen.queryByRole("button", { name: "刷新以更新" })).toBeNull();
  expect(pwa.update).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "退出训练" }));
  await screen.findByRole("heading", { name: "训练结束" });
  expect(finish).not.toHaveBeenCalled();
  expect(await screen.findByRole("button", { name: "刷新以更新" })).toBeVisible();
  await userEvent.click(await screen.findByRole("button", { name: "刷新以更新" }));
  expect(pwa.update).toHaveBeenCalledExactlyOnceWith(true);
  db.close();
});
it("keeps an update pending through the last fixed-session finish transaction", async () => {
  const pwa = controlledRegistration();
  const db = await openGoldenEarDb("app-pwa-fixed-completion");
  let finish!: () => void;
  const savedFinish = db.finishSession;
  db.finishSession = vi.fn(async (id, endedAt) => {
    await new Promise<void>(resolve => { finish = resolve; });
    await savedFinish(id, endedAt);
  });
  render(<App registerUpdates={pwa.register} createAudio={() => fakeAudio()} openDb={async () => db}/>);
  await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));
  await screen.findByRole("button", { name: "1级" });
  await act(async () => pwa.notify());
  for (let i = 0; i < 10; i++) {
    await userEvent.click(await screen.findByRole("button", { name: "1级" }));
    await screen.findByText("答案已保存");
    expect(screen.queryByRole("button", { name: "刷新以更新" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: i === 9 ? "结束训练" : "下一题" }));
  }
  expect(db.finishSession).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "刷新以更新" })).toBeNull();
  expect(pwa.update).not.toHaveBeenCalled();
  await act(async () => finish());
  await screen.findByRole("heading", { name: "训练结束" });
  expect(await screen.findByRole("button", { name: "刷新以更新" })).toBeVisible();
  expect(pwa.update).not.toHaveBeenCalled();
  db.close();
});
it("keeps new training blocked after requesting the update until reload takes over", async () => {
  const pwa = controlledRegistration();
  const audio = fakeAudio();
  render(<App registerUpdates={pwa.register} createAudio={() => audio}/>);
  await act(async () => pwa.notify());
  await userEvent.click(screen.getByRole("button", { name: "刷新以更新" }));
  await userEvent.click(screen.getByRole("button", { name: /调内音级/ }));
  expect(screen.getByRole("button", { name: "正在准备…" })).toBeDisabled();
  expect(audio.resumeFromUserGesture).not.toHaveBeenCalled();
  expect(pwa.update).toHaveBeenCalledExactlyOnceWith(true);
});
it("reports update failure and allows a direct retry", async () => {
  const pwa = controlledRegistration();
  pwa.update.mockRejectedValueOnce(new Error("update-failed"));
  render(<App registerUpdates={pwa.register}/>);
  await act(async () => pwa.notify());
  await userEvent.click(screen.getByRole("button", { name: "刷新以更新" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("更新失败，请重试");
  await userEvent.click(screen.getByRole("button", { name: "刷新以更新" }));
  expect(pwa.update).toHaveBeenCalledTimes(2);
  expect(pwa.update).toHaveBeenLastCalledWith(true);
});
it("shows only complete fixed sessions in type-level trends", async () => {
  const name = `app-stats-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const completeScale = trainingSessionFixture({ id: "scale-complete", endedAt: 10 });
  const incompleteScale = trainingSessionFixture({ id: "scale-open", endedAt: null });
  const completeInterval = trainingSessionFixture({
    id: "interval-complete",
    exerciseKind: "interval",
    questionCount: 20,
    endedAt: 20,
  });
  try {
    await db.createSession(completeScale);
    await db.createSession(incompleteScale);
    await db.createSession(completeInterval);
    for (const attempt of [
      ...trainingAttemptsFixture({ sessionId: completeScale.id, count: 10, correct: 7 }),
      ...trainingAttemptsFixture({ sessionId: incompleteScale.id, count: 3, correct: 3 }),
      ...trainingAttemptsFixture({
        sessionId: completeInterval.id,
        count: 20,
        correct: 16,
        exerciseKind: "interval",
      }),
    ]) {
      await db.saveAttempt(attempt);
    }

    const { unmount } = render(<App openDb={async () => db} createAudio={() => fakeAudio()} />);
    try {
      await userEvent.click(screen.getByRole("button", { name: "统计" }));
      expect(await screen.findByText("7/10 · 70%")).toBeVisible();
      expect(screen.queryByText("3/10 · 30%")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "音程" }));
      expect(screen.getByText("16/20 · 80%")).toBeVisible();
    } finally {
      unmount();
    }
  } finally {
    db.close();
    await deleteDb(name);
  }
});
it("does not publish a stale stats read error after leaving statistics", async () => {
  const sessions = deferred<Awaited<ReturnType<GoldenEarDb["listSessions"]>>>();
  const db: GoldenEarDb = {
    createSession: vi.fn(async () => {}),
    saveAttempt: vi.fn(async () => {}),
    finishSession: vi.fn(async () => {}),
    getSession: vi.fn(async () => undefined),
    listSessions: vi.fn(() => sessions.promise),
    listAttempts: vi.fn(async () => []),
    resetTrainingData: vi.fn(async () => {}),
    close: vi.fn(),
  };
  render(<App openDb={async () => db} createAudio={() => fakeAudio()} />);

  await userEvent.click(screen.getByRole("button", { name: "统计" }));
  expect(await screen.findByText("正在加载统计数据…")).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "设置" }));
  expect(screen.getByRole("button", { name: "播放诊断音" })).toBeVisible();

  sessions.reject(new Error("read-failed"));
  await act(async () => {
    try { await sessions.promise; }
    catch { /* The app catches the stale read; the test only drives settlement. */ }
  });

  expect(screen.getByRole("button", { name: "播放诊断音" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
it("keeps data visible when reset rejects and clears it only after success", async () => {
  const name = `app-reset-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const completeScale = trainingSessionFixture({ id: "scale-complete", endedAt: 10 });
  try {
    await db.createSession(completeScale);
    for (const attempt of trainingAttemptsFixture({ sessionId: completeScale.id, count: 10, correct: 7 })) {
      await db.saveAttempt(attempt);
    }

    const reset = vi.spyOn(db, "resetTrainingData").mockRejectedValueOnce(new Error("transaction-aborted"));
    const { unmount } = render(<App openDb={async () => db} createAudio={() => fakeAudio()} />);
    try {
      await userEvent.click(screen.getByRole("button", { name: "统计" }));
      expect(await screen.findByText("7/10 · 70%")).toBeVisible();

      await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
      await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("重置失败，现有统计数据未删除，请重试。");
      expect(screen.getByText("7/10 · 70%")).toBeVisible();

      reset.mockRestore();
      await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
      await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
      expect(await screen.findByText("完成一次训练后将在这里看到趋势")).toBeVisible();
    } finally {
      unmount();
    }
  } finally {
    db.close();
    await deleteDb(name);
  }
});
it("treats reset as committed when the following statistics refresh fails", async () => {
  const name = `app-reset-refresh-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const completeScale = trainingSessionFixture({ id: "scale-complete", endedAt: 10 });
  try {
    await db.createSession(completeScale);
    for (const attempt of trainingAttemptsFixture({ sessionId: completeScale.id, count: 10, correct: 7 })) {
      await db.saveAttempt(attempt);
    }

    const { unmount } = render(<App openDb={async () => db} createAudio={() => fakeAudio()} />);
    try {
      await userEvent.click(screen.getByRole("button", { name: "统计" }));
      expect(await screen.findByText("7/10 · 70%")).toBeVisible();
      vi.spyOn(db, "listSessions").mockRejectedValueOnce(new Error("refresh-failed"));

      await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
      await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("统计数据已删除，但刷新失败，请重试。");
      expect(screen.getByRole("button", { name: "重试读取统计" })).toBeEnabled();
      expect(screen.queryByText("7/10 · 70%")).not.toBeInTheDocument();
      expect(screen.queryByRole("dialog", { name: "确认重置统计数据" })).not.toBeInTheDocument();
      expect(await db.listSessions()).toEqual([]);
      expect(await db.listAttempts()).toEqual([]);
    } finally {
      unmount();
    }
  } finally {
    db.close();
    await deleteDb(name);
  }
});
it("isolates a pending statistics reset modal from all application navigation and updates", async () => {
  const name = `app-modal-isolation-${crypto.randomUUID()}`;
  const db = await openGoldenEarDb(name);
  const completeScale = trainingSessionFixture({ id: "scale-complete", endedAt: 10 });
  const pendingReset = deferred<void>();
  const pwa = controlledRegistration();
  try {
    await db.createSession(completeScale);
    for (const attempt of trainingAttemptsFixture({ sessionId: completeScale.id, count: 10, correct: 7 })) {
      await db.saveAttempt(attempt);
    }
    vi.spyOn(db, "resetTrainingData").mockImplementation(() => pendingReset.promise);

    const { container, unmount } = render(
      <App
        openDb={async () => db}
        createAudio={() => fakeAudio()}
        registerUpdates={pwa.register}
      />,
    );
    try {
      await act(async () => pwa.notify());
      await userEvent.click(screen.getByRole("button", { name: "统计" }));
      expect(await screen.findByText("7/10 · 70%")).toBeVisible();
      await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));

      const appShell = container.querySelector(".app-shell");
      const dialog = screen.getByRole("dialog", { name: "确认重置统计数据" });
      const backdrop = dialog.closest(".statistics-dialog-backdrop");
      const bottomNav = container.querySelector<HTMLElement>(".bottom-nav");
      expect(appShell).toHaveAttribute("inert");
      expect(appShell).not.toContainElement(dialog);
      expect(backdrop).toHaveClass("statistics-dialog-backdrop");
      expect(bottomNav).toHaveClass("bottom-nav");
      expect(Number(getComputedStyle(backdrop!).zIndex))
        .toBeGreaterThan(Number(getComputedStyle(bottomNav!).zIndex));

      await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
      await waitFor(() => expect(db.resetTrainingData).toHaveBeenCalledOnce());

      const settings = container.querySelector<HTMLButtonElement>(".bottom-nav button:last-child");
      const update = [...container.querySelectorAll<HTMLButtonElement>("button")]
        .find((button) => button.textContent === "刷新以更新");
      expect(settings).toBeDisabled();
      expect(update).toBeDisabled();
      await userEvent.click(settings!);
      await userEvent.click(update!);
      expect(screen.getByRole("dialog", { name: "确认重置统计数据" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "播放诊断音" })).not.toBeInTheDocument();
      expect(pwa.update).not.toHaveBeenCalled();

      pendingReset.resolve();
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "确认重置统计数据" })).not.toBeInTheDocument());
      await waitFor(() => expect(appShell).not.toHaveAttribute("inert"));
      expect(settings).toBeEnabled();
      expect(update).toBeEnabled();
    } finally {
      unmount();
    }
  } finally {
    db.close();
    await deleteDb(name);
  }
});
