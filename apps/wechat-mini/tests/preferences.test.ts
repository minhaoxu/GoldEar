import { describe, expect, it } from "vitest";

import { createWechatPreferences } from "../miniprogram/platform/storage/preferences";
import { INTERVAL_CONFIG_KEY, SCALE_CONFIG_KEY } from "../miniprogram/platform/storage/keys";
import { createWxStorageFixture } from "./wx-storage-fixture";

describe("createWechatPreferences", () => {
  it("round-trips each exercise config under its exact schema key", () => {
    const fixture = createWxStorageFixture();
    const preferences = createWechatPreferences(fixture.api);
    const scale = { tonicPitchClass: 0, questionCount: 20 };
    const interval = { forms: ["melodicAscending"], questionCount: 10 };

    preferences.saveLastConfig("scale-degree", scale);
    preferences.saveLastConfig("interval", interval);

    expect(fixture.values.get(SCALE_CONFIG_KEY)).toEqual({ schemaVersion: 1, config: scale });
    expect(fixture.values.get(INTERVAL_CONFIG_KEY)).toEqual({ schemaVersion: 1, config: interval });
    expect(preferences.loadLastConfig("scale-degree")).toEqual(scale);
    expect(preferences.loadLastConfig("interval")).toEqual(interval);
  });

  it("returns null for missing or unsupported preference envelopes", () => {
    const fixture = createWxStorageFixture({
      [SCALE_CONFIG_KEY]: { schemaVersion: 2, config: { tonicPitchClass: 0 } },
      [INTERVAL_CONFIG_KEY]: "invalid",
    });
    const preferences = createWechatPreferences(fixture.api);

    expect(preferences.loadLastConfig("scale-degree")).toBeNull();
    expect(preferences.loadLastConfig("interval")).toBeNull();
  });
});
