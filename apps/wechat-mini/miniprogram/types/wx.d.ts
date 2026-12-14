declare function App(options: Record<string, unknown>): void;

declare const wx: {
  getSystemInfoSync(): {
    SDKVersion: string;
  };
};
