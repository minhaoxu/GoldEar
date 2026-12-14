import { describe, expect, it } from "vitest";
import { fingerprintConfig as sourceFingerprint } from "@goldear/core";
import { fingerprintConfig as generatedFingerprint } from "../../../apps/wechat-mini/miniprogram/shared-generated/index.js";

import { readFixture } from "./fixture-reader";

type Fixture = {
  fingerprintSource: Parameters<typeof sourceFingerprint>[0];
  expectedHash: string;
};

describe.each(["scale-degree-session.json", "interval-session.json"])("fingerprint parity: %s", (name) => {
  it("matches source, generated core, and the locked hash", async () => {
    const fixture = await readFixture<Fixture>(name);
    const source = await sourceFingerprint(fixture.fingerprintSource);
    const generated = await generatedFingerprint(fixture.fingerprintSource);
    expect(generated).toEqual(source);
    expect(source.hash).toBe(fixture.expectedHash);
  });
});
