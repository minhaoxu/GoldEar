import type { ExerciseKind, PreferencesPort } from "@goldear/core";

import { INTERVAL_CONFIG_KEY, SCALE_CONFIG_KEY } from "./keys";
import type { WxStorageApi } from "./wx-promises";

type PreferenceEnvelope = Readonly<{
  schemaVersion: 1;
  config: unknown;
}>;

function keyFor(kind: ExerciseKind): string {
  return kind === "scale-degree" ? SCALE_CONFIG_KEY : INTERVAL_CONFIG_KEY;
}

function isEnvelope(value: unknown): value is PreferenceEnvelope {
  return typeof value === "object"
    && value !== null
    && (value as { schemaVersion?: unknown }).schemaVersion === 1
    && Object.prototype.hasOwnProperty.call(value, "config");
}

export function createWechatPreferences(api: WxStorageApi): PreferencesPort {
  return {
    loadLastConfig(kind) {
      const value = api.getStorageSync(keyFor(kind));
      return isEnvelope(value) ? value.config : null;
    },
    saveLastConfig(kind, config) {
      api.setStorageSync(keyFor(kind), { schemaVersion: 1, config });
    },
  };
}
