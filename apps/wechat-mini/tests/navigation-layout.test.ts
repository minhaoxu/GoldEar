import { describe, expect, it } from "vitest";

import {
  buildNavigationMetrics,
  readNavigationMetrics,
} from "../miniprogram/view-models/navigation";

describe("custom navigation geometry", () => {
  it("keeps the title clear of a valid capsule", () => {
    expect(buildNavigationMetrics(
      { windowWidth: 375, statusBarHeight: 47 },
      { top: 51, bottom: 83, left: 288, right: 363, width: 75, height: 32 },
    )).toEqual({
      statusBarHeight: 47,
      navigationRowHeight: 44,
      titleSidePadding: 99,
    });
  });

  it("uses the same geometry on a narrow screen without overlapping the capsule", () => {
    expect(buildNavigationMetrics(
      { windowWidth: 327, statusBarHeight: 44 },
      { top: 48, bottom: 80, left: 240, right: 315, width: 75, height: 32 },
    )).toEqual({
      statusBarHeight: 44,
      navigationRowHeight: 44,
      titleSidePadding: 99,
    });
  });

  it("uses conservative finite fallback geometry", () => {
    expect(buildNavigationMetrics({}, {})).toEqual({
      statusBarHeight: 20,
      navigationRowHeight: 44,
      titleSidePadding: 56,
    });
    expect(buildNavigationMetrics(
      { windowWidth: Number.NaN, statusBarHeight: -1 },
      { top: 1, bottom: 0, left: -2, right: 0, width: 0, height: 0 },
    )).toEqual({
      statusBarHeight: 20,
      navigationRowHeight: 44,
      titleSidePadding: 56,
    });
  });

  it("falls back when platform measurement APIs throw", () => {
    expect(readNavigationMetrics({
      getWindowInfo: () => {
        throw new Error("window-info-failed");
      },
      getSystemInfoSync: () => ({ windowWidth: 375, statusBarHeight: 47 }),
      getMenuButtonBoundingClientRect: () => {
        throw new Error("capsule-failed");
      },
    })).toEqual({
      statusBarHeight: 20,
      navigationRowHeight: 44,
      titleSidePadding: 56,
    });
  });
});
