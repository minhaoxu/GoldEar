import { describe, expect, it, vi } from "vitest";

import {
  createTabSwitch,
  syncCustomTabBar,
} from "../miniprogram/platform/navigation/tab-bar";

describe("custom tab switching", () => {
  it("does nothing for the selected tab", () => {
    const switchTab = vi.fn();
    const commit = vi.fn();
    createTabSwitch({ switchTab }, commit)(1, 1, "/pages/statistics/statistics");
    expect(switchTab).not.toHaveBeenCalled();
    expect(commit).not.toHaveBeenCalled();
  });

  it("commits only after a successful switch", () => {
    const commit = vi.fn();
    const switchTab = vi.fn((options: { success(): void }) => options.success());
    createTabSwitch({ switchTab }, commit)(0, 2, "/pages/settings/settings");
    expect(commit).toHaveBeenCalledWith(2);
  });

  it("retains selection after a failed switch", () => {
    const commit = vi.fn();
    const switchTab = vi.fn((options: { fail(error: unknown): void }) => {
      options.fail(new Error("switch-failed"));
    });
    createTabSwitch({ switchTab }, commit)(0, 2, "/pages/settings/settings");
    expect(commit).not.toHaveBeenCalled();
  });

  it("synchronizes the custom component from a tab page", () => {
    const setData = vi.fn();
    syncCustomTabBar({ getTabBar: () => ({ setData }) }, 2);
    expect(setData).toHaveBeenCalledWith({ selected: 2 });
    expect(() => syncCustomTabBar({}, 1)).not.toThrow();
  });
});
