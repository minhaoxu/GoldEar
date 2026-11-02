import {expect,it,beforeEach} from "vitest";
import {loadLastConfig,saveLastConfig} from "./preferences";
import {validConfig} from "../test/ui-fixtures";
beforeEach(()=>localStorage.clear());
it("loads the last valid config on the next visit",()=>{saveLastConfig(localStorage,"scale-degree",validConfig);expect(loadLastConfig(localStorage,"scale-degree")).toEqual(validConfig);});
it.each(["bad json",JSON.stringify({schemaVersion:2,config:validConfig}),JSON.stringify({schemaVersion:1,config:{...validConfig,tonicPitchClass:12}}),JSON.stringify({schemaVersion:1,config:{...validConfig,candidateSet:[1]}}),JSON.stringify({schemaVersion:1,config:{...validConfig,questionRange:{minMidi:47,maxMidi:84}}})])("ignores invalid stored data %s",data=>{localStorage.setItem("golden-ear:last-config:scale-degree",data);expect(loadLastConfig(localStorage,"scale-degree")).toBeNull();});
it("survives unavailable localStorage",()=>{const storage={getItem:()=>{throw Error();},setItem:()=>{throw Error();}};expect(loadLastConfig(storage,"scale-degree")).toBeNull();expect(()=>saveLastConfig(storage,"scale-degree",validConfig)).not.toThrow();});
it.each([
  ["single-item array", ["tonic"]],
  ["object", { hint: "tonic" }],
])("rejects malformed hintKind stored as %s", (_label, hintKind) => {
  localStorage.setItem("golden-ear:last-config:scale-degree", JSON.stringify({
    schemaVersion: 1, config: { ...validConfig, hintKind },
  }));
  expect(loadLastConfig(localStorage, "scale-degree")).toBeNull();
});
