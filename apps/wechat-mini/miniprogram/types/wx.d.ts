declare function App(options: Record<string, unknown>): void;

declare const wx: {
  getSystemInfoSync(): {
    SDKVersion: string;
  };
  getUpdateManager(): {
    onCheckForUpdate(listener: (result: { hasUpdate: boolean }) => void): void;
    onUpdateReady(listener: () => void): void;
    onUpdateFailed(listener: () => void): void;
    applyUpdate(): void;
  };
};
