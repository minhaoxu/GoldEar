import {render,screen,cleanup} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,expect,it,vi} from "vitest";
import {TrainingScreen} from "./TrainingScreen";
import {controlledSession} from "../test/ui-fixtures";
afterEach(cleanup);
it("keeps answers hidden until playback completes",()=>{const session=controlledSession("playing");const {rerender}=render(<TrainingScreen session={session}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByRole("button",{name:"退出训练"})).toBeVisible();rerender(<TrainingScreen session={controlledSession("awaiting-answer")}/>);expect(screen.getByRole("button",{name:"1级"})).toBeVisible();});
it("answers and replays through the session API",async()=>{const session=controlledSession("awaiting-answer");render(<TrainingScreen session={session}/>);await userEvent.click(screen.getByRole("button",{name:"2级"}));expect(session.answer).toHaveBeenCalledWith(2);await userEvent.click(screen.getByRole("button",{name:"重播提示"}));expect(session.replayCue).toHaveBeenCalledOnce();});
it("replaces answers with committed feedback and saved audio plans",async()=>{const play=vi.fn().mockResolvedValue(undefined);render(<TrainingScreen session={controlledSession("feedback")} onFeedback={play}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByText("你的答案：2级")).toBeVisible();expect(screen.getByText("正确答案：1级")).toBeVisible();expect(screen.getByText("答案已保存")).toBeVisible();await userEvent.click(screen.getByRole("button",{name:"交替播放"}));expect(play).toHaveBeenCalledWith(expect.objectContaining({kind:"alternating"}));});
it("does not claim an unsaved answer is saved and retries persistence",async()=>{const session=controlledSession("persistence-blocked");render(<TrainingScreen session={session}/>);expect(screen.queryByText("答案已保存")).toBeNull();expect(screen.getByRole("button",{name:"下一题"})).toBeDisabled();await userEvent.click(screen.getByRole("button",{name:"重试保存"}));expect(session.retryPersistence).toHaveBeenCalledOnce();});
it("recovers blocked audio through the public API",async()=>{const session=controlledSession("audio-blocked");session.state={...session.state,pendingAttempt:null};render(<TrainingScreen session={session}/>);await userEvent.click(screen.getByRole("button",{name:"点按恢复音频"}));expect(session.resumeAudioFromUserGesture).toHaveBeenCalledOnce();});
it.each(["preparing","persisting","completed"] as const)("renders the %s body without answers",phase=>{render(<TrainingScreen session={controlledSession(phase)}/>);expect(screen.queryByRole("button",{name:"1级"})).toBeNull();expect(screen.getByRole("status")).toBeVisible();});
it("keeps operation errors accessible and exit retryable",async()=>{const session=controlledSession("feedback");session.exit.mockRejectedValue(new Error("finish-failed"));render(<TrainingScreen session={session}/>);await userEvent.click(screen.getByRole("button",{name:"退出训练"}));expect(await screen.findByRole("alert")).toHaveTextContent("操作未完成");expect(screen.getByRole("button",{name:"退出训练"})).toBeEnabled();});

it.each(["下一题", "退出训练"])("allows %s while saved feedback audio is still playing", async name => {
  const session = controlledSession("feedback");
  let finish!: () => void;
  const play = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  render(<TrainingScreen session={session} onFeedback={play}/>);
  await userEvent.click(screen.getByRole("button", { name: "交替播放" }));
  await userEvent.click(screen.getByRole("button", { name }));
  expect(name === "下一题" ? session.next : session.exit).toHaveBeenCalledOnce();
  finish();
});
