import {render, screen, cleanup} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,expect,it,vi} from "vitest";
import {HomeScreen} from "./HomeScreen";
afterEach(cleanup);
it("shows both modules and opens scale degree only",async()=>{const open=vi.fn();render(<HomeScreen onConfigure={open}/>);expect(screen.getByRole("button",{name:/音程.*闸门1后开放/})).toBeDisabled();await userEvent.click(screen.getByRole("button",{name:/调内音级/}));expect(open).toHaveBeenCalledOnce();});
