export type WxStorageFailure = Readonly<{ errMsg: string }>;

type Success<T> = (result: T) => void;
type Failure = (error: WxStorageFailure) => void;

export interface WxStorageApi {
  getStorage(options: { key: string; success: Success<{ data: unknown }>; fail: Failure }): void;
  setStorage(options: { key: string; data: unknown; success: Success<Record<string, never>>; fail: Failure }): void;
  removeStorage(options: { key: string; success: Success<Record<string, never>>; fail: Failure }): void;
  getStorageInfo(options: { success: Success<{ keys: string[] }>; fail: Failure }): void;
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
}

function failure(error: WxStorageFailure): Error {
  return new Error(error.errMsg || "wechat-storage-failed");
}

export function getStorage<T>(api: WxStorageApi, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    api.getStorage({
      key,
      success: ({ data }) => resolve(data as T),
      fail: (error) => {
        if (error.errMsg.includes("data not found")) resolve(undefined);
        else reject(failure(error));
      },
    });
  });
}

export function setStorage(api: WxStorageApi, key: string, data: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    api.setStorage({
      key,
      data,
      success: () => resolve(),
      fail: (error) => reject(failure(error)),
    });
  });
}

export function removeStorage(api: WxStorageApi, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    api.removeStorage({
      key,
      success: () => resolve(),
      fail: (error) => reject(failure(error)),
    });
  });
}

export function getStorageKeys(api: WxStorageApi): Promise<string[]> {
  return new Promise((resolve, reject) => {
    api.getStorageInfo({
      success: ({ keys }) => resolve(keys.slice()),
      fail: (error) => reject(failure(error)),
    });
  });
}
