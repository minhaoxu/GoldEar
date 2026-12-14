import {render,screen,cleanup,act} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,expect,it,vi} from "vitest";
import {createIntervalExercise} from "../features/interval/exercise";
import {TrainingScreen} from "./TrainingScreen";
import {controlledSession, controlledIntervalSession, validIntervalConfig, scaleDegreeExerciseFixture} from "../test/ui-fixtures";
afterEach(cleanup);
const intervalProductionExercise = createIntervalExercise(validIntervalConfig, {minMidi:48,maxMidi:84}, () => 0, () => "interval-q");
it("keeps answers hidden until playback completes",()=>{const session=controlledSession("playing");const {rerender}=render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByRole("button",{name:"退出训练"})).toBeVisible();rerender(<TrainingScreen session={controlledSession("awaiting-answer")} exercise={scaleDegreeExerciseFixture}/>);expect(screen.getByRole("button",{name:"1级"})).toBeVisible();});
it("answers and replays through the session API",async()=>{const session=controlledSession("awaiting-answer");render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);await userEvent.click(screen.getByRole("button",{name:"2级"}));expect(session.answer).toHaveBeenCalledWith("2");await userEvent.click(screen.getByRole("button",{name:"重播提示"}));expect(session.replayCue).toHaveBeenCalledOnce();});
it("renders interval answer labels and only whole-question replay",async()=>{const session=controlledIntervalSession("awaiting-answer");render(<TrainingScreen session={session} exercise={intervalProductionExercise}/>);expect(screen.getByRole("heading",{name:"音程"})).toBeVisible();expect(screen.getByRole("status")).toHaveTextContent("请选择你听到的音程");await userEvent.click(screen.getByRole("button",{name:"小三度"}));expect(session.answer).toHaveBeenCalledWith("m3");expect(screen.getByRole("button",{name:"重播整道音程"})).toBeVisible();expect(screen.queryByRole("button",{name:"重播提示"})).not.toBeInTheDocument();});
it("scopes compact answer grid markup to interval exercises",()=>{const {container: intervalContainer}=render(<TrainingScreen session={controlledIntervalSession("awaiting-answer")} exercise={intervalProductionExercise}/>);expect(intervalContainer.querySelector(".answer-grid")).toHaveClass("answer-grid-interval");cleanup();const {container: scaleContainer}=render(<TrainingScreen session={controlledSession("awaiting-answer")} exercise={scaleDegreeExerciseFixture}/>);expect(scaleContainer.querySelector(".answer-grid")).not.toHaveClass("answer-grid-interval");});
it("replaces answers with committed feedback and saved audio plans",async()=>{const play=vi.fn().mockResolvedValue(undefined);render(<TrainingScreen session={controlledSession("feedback")} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByText("你的答案：2级")).toBeVisible();expect(screen.getByText("正确答案：1级")).toBeVisible();expect(screen.getByText("答案已保存")).toBeVisible();await userEvent.click(screen.getByRole("button",{name:"交替播放"}));expect(play).toHaveBeenCalledWith(expect.objectContaining({kind:"alternating"}));});
it("renders interval feedback labels and optional plan notes accessibly",async()=>{const play=vi.fn().mockResolvedValue(undefined);const session=controlledIntervalSession("feedback",[{kind:"selected-answer",plan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},note:"起点已从 74 调整到 72 以适配可播放音域。"}]);render(<TrainingScreen session={session} exercise={intervalProductionExercise} onFeedback={play}/>);expect(screen.getByText("你的答案：小三度")).toBeVisible();expect(screen.getByText("正确答案：纯一度")).toBeVisible();expect(screen.getByText("起点已从 74 调整到 72 以适配可播放音域。")).toBeVisible();await userEvent.click(screen.getByRole("button",{name:"播放你的答案"}));expect(play).toHaveBeenCalledWith(expect.objectContaining({note:expect.stringContaining("起点")}));});
it("does not claim an unsaved answer is saved and retries persistence",async()=>{const session=controlledSession("persistence-blocked");render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);expect(screen.queryByText("答案已保存")).toBeNull();expect(screen.getByRole("button",{name:"下一题"})).toBeDisabled();await userEvent.click(screen.getByRole("button",{name:"重试保存"}));expect(session.retryPersistence).toHaveBeenCalledOnce();});
it("recovers blocked audio through the public API",async()=>{const session=controlledSession("audio-blocked");session.state={...session.state,pendingAttempt:null};render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);await userEvent.click(screen.getByRole("button",{name:"点按恢复音频"}));expect(session.resumeAudioFromUserGesture).toHaveBeenCalledOnce();});
it.each(["preparing","persisting","completed"] as const)("renders the %s body without answers",phase=>{render(<TrainingScreen session={controlledSession(phase)} exercise={scaleDegreeExerciseFixture}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByRole("status")).toBeVisible();});
it("keeps operation errors accessible and exit retryable",async()=>{const session=controlledSession("feedback");session.exit.mockRejectedValue(new Error("finish-failed"));render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);await userEvent.click(screen.getByRole("button",{name:"退出训练"}));expect(await screen.findByRole("alert")).toHaveTextContent("操作未完成");expect(screen.getByRole("button",{name:"退出训练"})).toBeEnabled();});

it.each(["下一题", "退出训练"])("allows %s while saved feedback audio is still playing", async name => {
  const session = controlledSession("feedback");
  let finish!: () => void;
  const play = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);
  await userEvent.click(screen.getByRole("button", { name: "交替播放" }));
  await userEvent.click(screen.getByRole("button", { name }));
  expect(name === "下一题" ? session.next : session.exit).toHaveBeenCalledOnce();
  finish();
});

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const completions = [
  { label: "结束训练", method: "next", count: 10 },
  { label: "退出训练", method: "exit", count: 10 },
] as const;
it.each(completions)("keeps $method completion locked after cancelled feedback settles", async ({ label, method, count }) => {
  const session = controlledSession("feedback");
  session.state = { ...session.state, questionCount: count, includedCount: 10 };
  const feedback = deferred();
  const completion = deferred();
  session[method].mockImplementation(() => completion.promise);
  const play = vi.fn(() => feedback.promise);
  const { rerender } = render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);
  await userEvent.click(screen.getByRole("button", { name: "交替播放" }));
  await userEvent.click(screen.getByRole("button", { name: label }));
  expect(session[method]).toHaveBeenCalledOnce();
  await act(async () => { feedback.resolve(); await feedback.promise; });
  for (const name of ["播放你的答案", "播放正确答案", "交替播放", "播放主音与正确音级"]) {
    expect(screen.getByRole("button", { name })).toBeDisabled();
  }
  await userEvent.click(screen.getByRole("button", { name: "交替播放" }));
  await userEvent.click(screen.getByRole("button", { name: label }));
  expect(play).toHaveBeenCalledOnce();
  expect(session[method]).toHaveBeenCalledOnce();
  await act(async () => { completion.resolve(); await completion.promise; });
  session.state = { ...session.state, phase: "completed" };
  rerender(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);
  expect(screen.queryByRole("button", { name: "交替播放" })).toBeNull();
});
it.each(completions)("ignores late feedback rejection after $method completed", async ({ label, method, count }) => {
  const session = controlledSession("feedback");
  session.state = { ...session.state, questionCount: count, includedCount: 10 };
  const feedback = deferred();
  const completion = deferred();
  session[method].mockImplementation(() => completion.promise);
  const play = vi.fn(() => feedback.promise);
  const { rerender } = render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);
  await userEvent.click(screen.getByRole("button", { name: "交替播放" }));
  await userEvent.click(screen.getByRole("button", { name: label }));
  await act(async () => { completion.resolve(); await completion.promise; });
  session.state = { ...session.state, phase: "completed" };
  rerender(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture} onFeedback={play}/>);
  await act(async () => { feedback.reject(new Error("retired-feedback")); await feedback.promise.catch(() => {}); });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "交替播放" })).toBeNull();
  expect(session[method]).toHaveBeenCalledOnce();
});
it("allows exit while a nonfinal next question is still playing", async () => {
  const session = controlledSession("feedback");
  const nextPlayback = deferred();
  session.next.mockImplementation(() => nextPlayback.promise);
  render(<TrainingScreen session={session} exercise={scaleDegreeExerciseFixture}/>);
  await userEvent.click(screen.getByRole("button", { name: "下一题" }));
  expect(session.next).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "退出训练" }));
  expect(session.exit).toHaveBeenCalledOnce();
  await act(async () => { nextPlayback.resolve(); await nextPlayback.promise; });
});
