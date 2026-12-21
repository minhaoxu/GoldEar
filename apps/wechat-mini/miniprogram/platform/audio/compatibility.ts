// 2.19.0 is the floor for both wx.createWebAudioContext and the
// createInnerAudioContext({ useWebAudioImplement: true }) driver used by the
// current InnerAudio playback engine.
const WEB_AUDIO_MINIMUM = [2, 19, 0] as const;

function versionParts(version: string): readonly number[] {
  const parts = version.split(".").map((part) => Number(part));
  if (parts.length < 2 || parts.some((part) => !Number.isInteger(part) || part < 0)) {
    throw new Error("wechat-base-library-version-invalid");
  }
  return [parts[0] as number, parts[1] as number, parts[2] ?? 0];
}

export function assertWebAudioCompatibility(version: string): void {
  const actual = versionParts(version);
  for (let index = 0; index < WEB_AUDIO_MINIMUM.length; index += 1) {
    const value = actual[index] as number;
    const minimum = WEB_AUDIO_MINIMUM[index];
    if (value > minimum) return;
    if (value < minimum) throw new Error("wechat-base-library-web-audio-unsupported");
  }
}
