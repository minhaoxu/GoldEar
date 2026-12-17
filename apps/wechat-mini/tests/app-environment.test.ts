import { describe, expect, it } from "vitest";

import { readMiniProgramEnvVersion } from "../miniprogram/platform/runtime/app-environment";

describe("readMiniProgramEnvVersion", () => {
  it.each(["develop", "trial", "release"] as const)("normalizes %s", (envVersion) => {
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => ({ miniProgram: { envVersion } }),
    })).toBe(envVersion);
  });

  it("fails closed to unknown when the account API is absent", () => {
    expect(readMiniProgramEnvVersion({})).toBe("unknown");
  });

  it("fails closed to unknown for an unsupported value", () => {
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => ({ miniProgram: { envVersion: "preview" } }),
    })).toBe("unknown");
  });

  it("fails closed to unknown when the account API throws", () => {
    expect(readMiniProgramEnvVersion({
      getAccountInfoSync: () => {
        throw new Error("account-info-failed");
      },
    })).toBe("unknown");
  });
});
