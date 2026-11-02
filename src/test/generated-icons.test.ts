// @vitest-environment node
// @ts-expect-error Node fs runs only in Vitest node; this browser project has no @types/node.
import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
it.each([192,512])("has a valid PNG signature and exact %i IHDR size",size=>{const bytes=readFileSync(new URL(`../../public/icons/icon-${size}.png`,import.meta.url));expect([...bytes.subarray(0,8)]).toEqual([137,80,78,71,13,10,26,10]);expect(bytes.toString("ascii",12,16)).toBe("IHDR");expect(bytes.readUInt32BE(16)).toBe(size);expect(bytes.readUInt32BE(20)).toBe(size);expect(bytes[24]).toBe(8);expect(bytes[25]).toBe(6);});
