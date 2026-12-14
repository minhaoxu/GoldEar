/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from "virtual:pwa-register";

export type UpdatePwa = ReturnType<typeof registerSW>;
export type RegisterPwaUpdates = (onNeedRefresh: () => void) => UpdatePwa;

// Registration is explicit on App mount. Tests can inject this same narrow
// notification/update boundary without browser Service Worker objects.
export const registerPwaUpdates: RegisterPwaUpdates = onNeedRefresh =>
  registerSW({ immediate: true, onNeedRefresh });
