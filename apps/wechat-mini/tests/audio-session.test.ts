import { describe, expect, it, vi } from "vitest";

import { configureWechatAudioSession } from "../miniprogram/platform/audio/audio-session";

describe("configureWechatAudioSession", () => {
  it("opts out of the iOS mute switch and forces speaker output globally", () => {
    const setInnerAudioOption = vi.fn();
    const result = configureWechatAudioSession({ setInnerAudioOption });

    expect(result).toBe("configured");
    expect(setInnerAudioOption).toHaveBeenCalledTimes(1);
    expect(setInnerAudioOption).toHaveBeenCalledWith({
      obeyMuteSwitch: false,
      speakerOn: true,
    });
  });

  it("reports unsupported without throwing when the API is absent", () => {
    expect(configureWechatAudioSession({})).toBe("unsupported");
    expect(configureWechatAudioSession({ setInnerAudioOption: undefined })).toBe("unsupported");
  });

  it("isolates a throwing platform API and reports failed", () => {
    const setInnerAudioOption = vi.fn(() => {
      throw new Error("audio-session-unavailable");
    });

    expect(() => configureWechatAudioSession({ setInnerAudioOption })).not.toThrow();
    expect(configureWechatAudioSession({ setInnerAudioOption })).toBe("failed");
  });
});
