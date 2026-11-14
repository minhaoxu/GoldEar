import {expect,it,beforeEach} from "vitest";
import {loadLastConfig,saveLastConfig} from "./preferences";
import {validConfig} from "../test/ui-fixtures";
import type { IntervalConfig } from "../features/interval/model";
beforeEach(()=>localStorage.clear());
const validIntervalConfig: IntervalConfig = { candidateSet:["P1","m3","P5"], forms:["melodicAscending","harmonic"], questionRange:{minMidi:48,maxMidi:84}, instrumentId:"piano", assetVersion:"piano-demo-v1", questionCount:20 };
it("loads the last valid config on the next visit",()=>{saveLastConfig(localStorage,"scale-degree",validConfig);expect(loadLastConfig(localStorage,"scale-degree")).toEqual(validConfig);});
it("round-trips the last valid interval config",()=>{saveLastConfig(localStorage,"interval",validIntervalConfig);expect(loadLastConfig(localStorage,"interval")).toEqual(validIntervalConfig);});
it.each(["bad json",JSON.stringify({schemaVersion:2,config:validConfig}),JSON.stringify({schemaVersion:1,config:{...validConfig,tonicPitchClass:12}}),JSON.stringify({schemaVersion:1,config:{...validConfig,candidateSet:[1]}}),JSON.stringify({schemaVersion:1,config:{...validConfig,questionRange:{minMidi:47,maxMidi:84}}})])("ignores invalid stored data %s",data=>{localStorage.setItem("golden-ear:last-config:scale-degree",data);expect(loadLastConfig(localStorage,"scale-degree")).toBeNull();});
it.each(["bad json",JSON.stringify({schemaVersion:2,config:validIntervalConfig}),JSON.stringify({schemaVersion:1,config:{...validIntervalConfig,candidateSet:["P1"]}}),JSON.stringify({schemaVersion:1,config:{...validIntervalConfig,forms:[]}}),JSON.stringify({schemaVersion:1,config:{...validIntervalConfig,questionRange:{minMidi:84,maxMidi:48}}})])("ignores invalid stored interval data %s",data=>{localStorage.setItem("golden-ear:last-config:interval",data);expect(loadLastConfig(localStorage,"interval")).toBeNull();});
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
it.each([
  ["non-array candidates", { candidateSet: "P1,m3" }],
  ["candidate with wrong element type", { candidateSet: ["P1", 3] }],
  ["non-array forms", { forms: "harmonic" }],
  ["form with wrong element type", { forms: ["harmonic", 1] }],
  ["string question count", { questionCount: "20" }],
  ["unsupported question count", { questionCount: 5 }],
  ["non-finite question count", { questionCount: Number.NaN }],
  ["null range", { questionRange: null }],
  ["array range", { questionRange: [48, 84] }],
  ["string range bound", { questionRange: { minMidi: "48", maxMidi: 84 } }],
  ["fractional range bound", { questionRange: { minMidi: 48.5, maxMidi: 84 } }],
  ["range below playable notes", { questionRange: { minMidi: 47, maxMidi: 84 } }],
  ["range above playable notes", { questionRange: { minMidi: 48, maxMidi: 85 } }],
])("rejects malformed interval preference field: %s", (_label, malformedField) => {
  localStorage.setItem("golden-ear:last-config:interval", JSON.stringify({
    schemaVersion: 1,
    config: { ...validIntervalConfig, ...malformedField },
  }));
  expect(loadLastConfig(localStorage, "interval")).toBeNull();
});
it("does not overwrite a saved interval config when a later save is invalid",()=>{saveLastConfig(localStorage,"interval",validIntervalConfig);saveLastConfig(localStorage,"interval",{...validIntervalConfig,candidateSet:["P1"]} as IntervalConfig);expect(loadLastConfig(localStorage,"interval")).toEqual(validIntervalConfig);});
