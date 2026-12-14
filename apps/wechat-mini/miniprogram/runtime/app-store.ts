import type { AppLifecycle } from "../platform/lifecycle/app-lifecycle";
import type {
  UpdateCoordinator,
  UpdateSafetyState,
} from "../platform/updates/update-coordinator";

export interface AppStore {
  readonly lifecycle: AppLifecycle;
  readonly updates: UpdateCoordinator;
  setActiveTraining(active: boolean): void;
  setOperationBusy(busy: boolean): void;
  setConfirmationOpen(open: boolean): void;
  getSafetyState(): UpdateSafetyState;
}

let installed: AppStore | null = null;

export function createAppStore(
  lifecycle: AppLifecycle,
  updates: UpdateCoordinator,
): AppStore {
  let safety: UpdateSafetyState = {
    activeTraining: false,
    operationBusy: false,
    confirmationOpen: false,
  };
  const update = (next: Partial<UpdateSafetyState>) => {
    safety = {
      activeTraining: next.activeTraining ?? safety.activeTraining,
      operationBusy: next.operationBusy ?? safety.operationBusy,
      confirmationOpen: next.confirmationOpen ?? safety.confirmationOpen,
    };
    updates.setSafetyState(safety);
  };
  return {
    lifecycle,
    updates,
    setActiveTraining: (active) => update({ activeTraining: active }),
    setOperationBusy: (busy) => update({ operationBusy: busy }),
    setConfirmationOpen: (open) => update({ confirmationOpen: open }),
    getSafetyState: () => safety,
  };
}

export function installAppStore(store: AppStore): void {
  installed = store;
}

export function getAppStore(): AppStore {
  if (!installed) throw new Error("wechat-app-store-not-installed");
  return installed;
}
