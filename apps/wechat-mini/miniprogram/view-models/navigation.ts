export type NavigationWindowInfo = Readonly<{
  windowWidth?: number;
  statusBarHeight?: number;
}>;

export type MenuButtonRect = Readonly<{
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  width?: number;
  height?: number;
}>;

export type NavigationMetrics = Readonly<{
  statusBarHeight: number;
  navigationRowHeight: number;
  titleSidePadding: number;
}>;

export type NavigationMeasurementApi = Readonly<{
  getWindowInfo?: () => NavigationWindowInfo;
  getSystemInfoSync: () => NavigationWindowInfo;
  getMenuButtonBoundingClientRect?: () => MenuButtonRect;
}>;

const FALLBACK: NavigationMetrics = {
  statusBarHeight: 20,
  navigationRowHeight: 44,
  titleSidePadding: 56,
};

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function buildNavigationMetrics(
  windowInfo: NavigationWindowInfo,
  capsule: MenuButtonRect,
): NavigationMetrics {
  const { windowWidth, statusBarHeight } = windowInfo;
  const { top, bottom, left, right, width, height } = capsule;
  if (!finite(windowWidth) || windowWidth <= 0
    || !finite(statusBarHeight) || statusBarHeight < 0
    || !finite(top) || top < statusBarHeight
    || !finite(bottom) || bottom <= top
    || !finite(left) || left < 0
    || !finite(right) || right <= left || right > windowWidth
    || !finite(width) || width <= 0
    || !finite(height) || height <= 0) return FALLBACK;

  const topGap = Math.max(0, top - statusBarHeight);
  return {
    statusBarHeight,
    navigationRowHeight: Math.max(44, height + topGap * 2),
    titleSidePadding: Math.max(56, windowWidth - left + 12),
  };
}

export function readNavigationMetrics(api: NavigationMeasurementApi): NavigationMetrics {
  try {
    const windowInfo = api.getWindowInfo?.() ?? api.getSystemInfoSync();
    const capsule = api.getMenuButtonBoundingClientRect?.() ?? {};
    return buildNavigationMetrics(windowInfo, capsule);
  } catch {
    return FALLBACK;
  }
}
