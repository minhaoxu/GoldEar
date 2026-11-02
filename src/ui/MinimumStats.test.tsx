import {render,screen,cleanup} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {MinimumStats} from "./MinimumStats";
afterEach(cleanup);
it("shows only saved exact-fingerprint practice totals",()=>{render(<MinimumStats summary={{includedCount:4,correctCount:3,accuracy:.75}}/>);expect(screen.getByText("已保存有效题数：4")).toBeVisible();expect(screen.getByText("答对题数：3")).toBeVisible();expect(screen.getByText("相同配置正确率：75%" )).toBeVisible();expect(screen.queryByText(/趋势|听力水平/)).toBeNull();});
it("has an empty state without an accuracy claim",()=>{render(<MinimumStats summary={null}/>);expect(screen.getByText("尚无此配置的已保存练习记录")).toBeVisible();});
