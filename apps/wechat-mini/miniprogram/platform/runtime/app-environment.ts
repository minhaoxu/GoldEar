export type MiniProgramEnvVersion = "develop" | "trial" | "release" | "unknown";

export type AccountInfoApi = Readonly<{
  getAccountInfoSync?: () => Readonly<{
    miniProgram?: Readonly<{
      envVersion?: string;
    }>;
  }>;
}>;

export function readMiniProgramEnvVersion(api: AccountInfoApi): MiniProgramEnvVersion {
  try {
    const value = api.getAccountInfoSync?.().miniProgram?.envVersion;
    return value === "develop" || value === "trial" || value === "release"
      ? value
      : "unknown";
  } catch {
    return "unknown";
  }
}
