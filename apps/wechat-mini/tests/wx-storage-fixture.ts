type Success<T> = (result: T) => void;
type Failure = (error: { errMsg: string }) => void;

export function createWxStorageFixture(initial: Readonly<Record<string, unknown>> = {}) {
  const values = new Map<string, unknown>(Object.entries(initial));
  const removeFailures = new Map<string, number>();

  const api = {
    getStorage(options: { key: string; success: Success<{ data: unknown }>; fail: Failure }) {
      if (!values.has(options.key)) {
        options.fail({ errMsg: "getStorage:fail data not found" });
        return;
      }
      options.success({ data: structuredClone(values.get(options.key)) });
    },
    setStorage(options: { key: string; data: unknown; success: Success<Record<string, never>>; fail: Failure }) {
      values.set(options.key, structuredClone(options.data));
      options.success({});
    },
    removeStorage(options: { key: string; success: Success<Record<string, never>>; fail: Failure }) {
      const remaining = removeFailures.get(options.key) ?? 0;
      if (remaining > 0) {
        removeFailures.set(options.key, remaining - 1);
        options.fail({ errMsg: "removeStorage:fail injected" });
        return;
      }
      values.delete(options.key);
      options.success({});
    },
    getStorageInfo(options: { success: Success<{ keys: string[] }>; fail: Failure }) {
      options.success({ keys: Array.from(values.keys()) });
    },
    getStorageSync(key: string) {
      return structuredClone(values.get(key));
    },
    setStorageSync(key: string, data: unknown) {
      values.set(key, structuredClone(data));
    },
  };

  return {
    api,
    values,
    failNextRemove(key: string) {
      removeFailures.set(key, (removeFailures.get(key) ?? 0) + 1);
    },
  };
}
