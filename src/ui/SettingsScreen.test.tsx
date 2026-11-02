import {render,screen,cleanup} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,expect,it,vi} from "vitest";
import {SettingsScreen} from "./SettingsScreen";
afterEach(cleanup);
it("reports best effort storage risk without blocking audio diagnostic",async()=>{const diagnostic=vi.fn();render(<SettingsScreen audioState="尚未启用" storageState="浏览器未授予持久存储，本地数据可能被清除" onDiagnostic={diagnostic} onPersist={vi.fn()}/>);expect(screen.getByRole("status")).toHaveTextContent("本地数据可能被清除");await userEvent.click(screen.getByRole("button",{name:"播放诊断音"}));expect(diagnostic).toHaveBeenCalledOnce();});
