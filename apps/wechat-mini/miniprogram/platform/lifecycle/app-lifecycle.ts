import type { LifecyclePort } from "@goldear/core";

export interface AppLifecycle extends LifecyclePort {
  hide(): void;
  show(): void;
}

export function createAppLifecycle(): AppLifecycle {
  const hiddenListeners = new Set<() => void>();
  let hidden = false;

  return {
    isHidden: () => hidden,
    subscribeHidden(listener) {
      hiddenListeners.add(listener);
      return () => hiddenListeners.delete(listener);
    },
    hide() {
      if (hidden) return;
      hidden = true;
      for (const listener of hiddenListeners) listener();
    },
    show() {
      hidden = false;
    },
  };
}
