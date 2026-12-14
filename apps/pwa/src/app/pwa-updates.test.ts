/// <reference types="vite-plugin-pwa/client" />
import { beforeEach, expect, it, vi } from "vitest";
import { registerSW } from "virtual:pwa-register";
import { registerPwaUpdates } from "./pwa-updates";

vi.mock("virtual:pwa-register", () => ({
  registerSW: vi.fn(() => vi.fn(async () => {})),
}));
beforeEach(() => vi.clearAllMocks());
it("uses the plugin prompt API and returns its update action unchanged", () => {
  const notify = vi.fn();
  const update = registerPwaUpdates(notify);
  expect(registerSW).toHaveBeenCalledExactlyOnceWith({ immediate: true, onNeedRefresh: notify });
  expect(update).toBe(vi.mocked(registerSW).mock.results[0].value);
});
