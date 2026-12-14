export type UpdateSafetyState = Readonly<{
  activeTraining: boolean;
  operationBusy: boolean;
  confirmationOpen: boolean;
}>;

export type UpdateCoordinatorState = Readonly<{
  available: boolean;
  requested: boolean;
  error: string;
}>;

export interface UpdateManagerLike {
  onCheckForUpdate(listener: (result: { hasUpdate: boolean }) => void): void;
  onUpdateReady(listener: () => void): void;
  onUpdateFailed(listener: () => void): void;
  applyUpdate(): void;
}

export interface UpdateCoordinator {
  getState(): UpdateCoordinatorState;
  subscribe(listener: () => void): () => void;
  setSafetyState(state: UpdateSafetyState): void;
  apply(): Promise<void>;
}

const SAFE: UpdateSafetyState = {
  activeTraining: false,
  operationBusy: false,
  confirmationOpen: false,
};

export function createUpdateCoordinator(manager: UpdateManagerLike): UpdateCoordinator {
  const listeners = new Set<() => void>();
  let safety = SAFE;
  let applying = false;
  let state: UpdateCoordinatorState = { available: false, requested: false, error: "" };

  const publish = (next: UpdateCoordinatorState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  manager.onCheckForUpdate(({ hasUpdate }) => {
    if (!hasUpdate && !state.requested) publish({ ...state, available: false });
  });
  manager.onUpdateReady(() => publish({ available: true, requested: false, error: "" }));
  manager.onUpdateFailed(() => {
    applying = false;
    publish({ available: true, requested: false, error: "更新失败，请重试。" });
  });

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setSafetyState(next) {
      safety = next;
    },
    async apply() {
      if (!state.available) throw new Error("update-not-available");
      if (applying) throw new Error("update-application-in-progress");
      if (safety.activeTraining || safety.operationBusy || safety.confirmationOpen) {
        throw new Error("update-application-blocked");
      }
      applying = true;
      publish({ available: true, requested: true, error: "" });
      try {
        manager.applyUpdate();
      } catch (error) {
        applying = false;
        publish({ available: true, requested: false, error: "更新失败，请重试。" });
        throw error;
      }
    },
  };
}
