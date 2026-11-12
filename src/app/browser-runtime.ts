/// <reference types="vite/client" />
import { AudioEngine } from "../audio/audio-engine";
import { createSampleLoader, createSampleProvider, PIANO_DEMO_MANIFEST } from "../audio/sample-loader";

type NavigatorWithAudioSession = Navigator & {
  audioSession?: {
    type: string;
  };
};

function preferPlaybackAudioSession(): void {
  const audioSession = (navigator as NavigatorWithAudioSession).audioSession;
  if (!audioSession) return;

  try {
    audioSession.type = "playback";
  } catch {
    // This optional WebKit API must not block browsers that can already play.
  }
}

// Called only inside a direct Start/diagnostic gesture. Decoding and scheduling
// deliberately share this one context; module import has no audio side effects.
export function createBrowserAudio(): AudioEngine {
  preferPlaybackAudioSession();
  const context = new AudioContext();
  const loader = createSampleLoader({
    fetcher: (input, init) => fetch(input, init).then(response => {
      if (!response.ok) throw new Error("sample-decode-failed");
      return response;
    }),
    decoder: data => context.decodeAudioData(data),
  });
  return new AudioEngine({ createContext: () => context, sampleProvider: createSampleProvider({ loader, manifest: PIANO_DEMO_MANIFEST }) });
}
