import { describe, expect, it, vi } from "vitest";

import { loadStorageDiagnostics } from "../miniprogram/view-models/settings";

describe("release Settings diagnostics", () => {
  it.each(["release", "unknown"] as const)("hides storage in %s", (envVersion) => {
    const readStorage = vi.fn();
    expect(loadStorageDiagnostics(envVersion, readStorage)).toEqual({
      showStorageDiagnostics: false,
      storageState: "",
    });
    expect(readStorage).not.toHaveBeenCalled();
  });

  it.each(["develop", "trial"] as const)("keeps storage in %s", (envVersion) => {
    const readStorage = vi.fn(() => ({ currentSize: 12, limitSize: 10240 }));
    expect(loadStorageDiagnostics(envVersion, readStorage)).toEqual({
      showStorageDiagnostics: true,
      storageState: "微信本地存储：12 KB / 10240 KB",
    });
    expect(readStorage).toHaveBeenCalledOnce();
  });
});
