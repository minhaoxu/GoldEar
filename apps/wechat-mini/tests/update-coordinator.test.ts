import { describe, expect, it, vi } from "vitest";

import { createUpdateCoordinator } from "../miniprogram/platform/updates/update-coordinator";

function manager() {
  let ready = () => undefined;
  let failed = () => undefined;
  return {
    api: {
      onCheckForUpdate: vi.fn(),
      onUpdateReady: vi.fn((listener: () => void) => { ready = listener; }),
      onUpdateFailed: vi.fn((listener: () => void) => { failed = listener; }),
      applyUpdate: vi.fn(),
    },
    ready: () => ready(),
    failed: () => failed(),
  };
}

describe("createUpdateCoordinator", () => {
  it("defers a ready update until training, operations, and confirmations are safe", async () => {
    const current = manager();
    const coordinator = createUpdateCoordinator(current.api);
    current.ready();
    expect(coordinator.getState()).toMatchObject({ available: true, requested: false, error: "" });

    for (const safety of [
      { activeTraining: true, operationBusy: false, confirmationOpen: false },
      { activeTraining: false, operationBusy: true, confirmationOpen: false },
      { activeTraining: false, operationBusy: false, confirmationOpen: true },
    ]) {
      coordinator.setSafetyState(safety);
      await expect(coordinator.apply()).rejects.toThrow("update-application-blocked");
    }

    coordinator.setSafetyState({ activeTraining: false, operationBusy: false, confirmationOpen: false });
    await coordinator.apply();
    expect(current.api.applyUpdate).toHaveBeenCalledOnce();
    expect(coordinator.getState().requested).toBe(true);
  });

  it("publishes an update failure and releases the apply lock for retry", async () => {
    const current = manager();
    current.api.applyUpdate.mockImplementationOnce(() => { throw new Error("apply-failed"); });
    const coordinator = createUpdateCoordinator(current.api);
    current.ready();

    await expect(coordinator.apply()).rejects.toThrow("apply-failed");
    expect(coordinator.getState()).toMatchObject({ requested: false, error: "更新失败，请重试。" });

    await coordinator.apply();
    expect(current.api.applyUpdate).toHaveBeenCalledTimes(2);
  });
});
