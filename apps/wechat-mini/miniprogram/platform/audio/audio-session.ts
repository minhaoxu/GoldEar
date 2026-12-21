export type WechatAudioSessionApi = Readonly<{
  setInnerAudioOption?: (options: {
    obeyMuteSwitch: boolean;
    speakerOn: boolean;
  }) => void;
}>;

export type AudioSessionConfiguration = "configured" | "unsupported" | "failed";

// iOS WeChat routes the mini program audio session through the same category
// as InnerAudioContext. The default follows the hardware mute switch and can
// route WebAudio to the earpiece; setting the global options once at startup
// makes both the diagnostic tone and training playback use the speaker.
export function configureWechatAudioSession(
  api: WechatAudioSessionApi,
): AudioSessionConfiguration {
  const configure = api.setInnerAudioOption;
  if (typeof configure !== "function") return "unsupported";
  try {
    configure.call(api, { obeyMuteSwitch: false, speakerOn: true });
    return "configured";
  } catch {
    return "failed";
  }
}
