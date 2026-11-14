import {render, screen, cleanup} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach,expect,it,vi} from "vitest";
import {HomeScreen} from "./HomeScreen";
afterEach(cleanup);
it("shows both modules and opens each configuration",async()=>{const openScaleDegree=vi.fn();const openInterval=vi.fn();render(<HomeScreen onConfigureScaleDegree={openScaleDegree} onConfigureInterval={openInterval}/>);await userEvent.click(screen.getByRole("button",{name:/调内音级/}));expect(openScaleDegree).toHaveBeenCalledOnce();await userEvent.click(screen.getByRole("button",{name:/音程/}));expect(openInterval).toHaveBeenCalledOnce();});
