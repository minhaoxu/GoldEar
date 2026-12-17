export type CustomTabBarHandle = Readonly<{
  setData(update: Readonly<{ selected: number }>): void;
}>;

export type TabPageHandle = Readonly<{
  getTabBar?: () => CustomTabBarHandle | undefined;
}>;

type TabSwitchApi = Readonly<{
  switchTab(options: Readonly<{
    url: string;
    success(): void;
    fail(error: unknown): void;
  }>): void;
}>;

export function createTabSwitch(
  api: TabSwitchApi,
  commit: (index: number) => void,
) {
  return (current: number, next: number, url: string): void => {
    if (current === next) return;
    api.switchTab({
      url,
      success: () => commit(next),
      fail: () => undefined,
    });
  };
}

export function syncCustomTabBar(page: TabPageHandle, selected: number): void {
  page.getTabBar?.()?.setData({ selected });
}
