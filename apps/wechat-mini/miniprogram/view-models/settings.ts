import type { MiniProgramEnvVersion } from "../platform/runtime/app-environment";

type StorageInfo = Readonly<{
  currentSize: number;
  limitSize: number;
}>;

export type StorageDiagnostics = Readonly<{
  showStorageDiagnostics: boolean;
  storageState: string;
}>;

export function loadStorageDiagnostics(
  envVersion: MiniProgramEnvVersion,
  readStorage: () => StorageInfo,
): StorageDiagnostics {
  if (envVersion !== "develop" && envVersion !== "trial") {
    return {
      showStorageDiagnostics: false,
      storageState: "",
    };
  }
  const storage = readStorage();
  return {
    showStorageDiagnostics: true,
    storageState: `微信本地存储：${storage.currentSize} KB / ${storage.limitSize} KB`,
  };
}
