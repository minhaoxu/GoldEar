import { describe, expect, it } from "vitest";

import { assertWebAudioCompatibility } from "../miniprogram/platform/audio/compatibility";

describe("assertWebAudioCompatibility", () => {
  it("accepts 2.19.0 and rejects older base libraries", () => {
    expect(() => assertWebAudioCompatibility("2.19.0")).not.toThrow();
    expect(() => assertWebAudioCompatibility("3.0.1")).not.toThrow();
    expect(() => assertWebAudioCompatibility("2.18.9")).toThrow(
      "wechat-base-library-web-audio-unsupported",
    );
  });
});
