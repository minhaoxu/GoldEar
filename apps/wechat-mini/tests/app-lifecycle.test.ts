import { describe, expect, it, vi } from "vitest";

import { createAppLifecycle } from "../miniprogram/platform/lifecycle/app-lifecycle";

describe("createAppLifecycle", () => {
  it("emits one hidden event and requires an explicit show transition", () => {
    const lifecycle = createAppLifecycle();
    const hidden = vi.fn();
    const unsubscribe = lifecycle.subscribeHidden(hidden);

    lifecycle.hide();
    lifecycle.hide();
    expect(lifecycle.isHidden()).toBe(true);
    expect(hidden).toHaveBeenCalledOnce();

    lifecycle.show();
    lifecycle.show();
    expect(lifecycle.isHidden()).toBe(false);
    expect(hidden).toHaveBeenCalledOnce();

    unsubscribe();
    lifecycle.hide();
    expect(hidden).toHaveBeenCalledOnce();
  });
});
