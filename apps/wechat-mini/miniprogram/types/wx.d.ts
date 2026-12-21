declare function App<Options extends object>(options: Options): void;
declare function Page(options: Record<string, unknown>): void;
declare function Component(options: Record<string, unknown>): void;

declare const wx: {
  env: {
    USER_DATA_PATH: string;
  };
  getSystemInfoSync(): {
    SDKVersion: string;
    windowWidth?: number;
    statusBarHeight?: number;
  };
  getWindowInfo?(): {
    windowWidth?: number;
    statusBarHeight?: number;
  };
  getMenuButtonBoundingClientRect?(): {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    width?: number;
    height?: number;
  };
  getAccountInfoSync?(): {
    miniProgram?: {
      envVersion?: string;
    };
  };
  reportEvent?(eventId: string, data: Record<string, string | number>): void;
  getStorage(options: unknown): void;
  setStorage(options: unknown): void;
  removeStorage(options: unknown): void;
  getStorageInfo(options: unknown): void;
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
  getStorageInfoSync(): { currentSize: number; limitSize: number; keys: string[] };
  getFileSystemManager(): unknown;
  downloadFile(options: unknown): void;
  createWebAudioContext(): unknown;
  createInnerAudioContext?(options?: {
    useWebAudioImplement?: boolean;
  }): unknown;
  navigateTo(options: { url: string; fail?(error: unknown): void }): void;
  navigateBack(options?: { delta?: number }): void;
  switchTab(options: {
    url: string;
    success?(): void;
    fail?(error: unknown): void;
  }): void;
  showModal(options: {
    title: string;
    content: string;
    confirmText?: string;
    confirmColor?: string;
    success(result: { confirm: boolean; cancel: boolean }): void;
    fail?(error: unknown): void;
  }): void;
  showToast(options: { title: string; icon: "none" | "success"; duration?: number }): void;
  getUpdateManager(): {
    onCheckForUpdate(listener: (result: { hasUpdate: boolean }) => void): void;
    onUpdateReady(listener: () => void): void;
    onUpdateFailed(listener: () => void): void;
    applyUpdate(): void;
  };
};
