/// <reference types="vite/client" />
import { AudioEngine } from "../audio/audio-engine";
import { createSampleLoader, createSampleProvider, PIANO_DEMO_MANIFEST } from "../audio/sample-loader";

// Called only inside a direct Start/diagnostic gesture. Decoding and scheduling
// deliberately share this one context; module import has no audio side effects.
export function createBrowserAudio(): AudioEngine {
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
