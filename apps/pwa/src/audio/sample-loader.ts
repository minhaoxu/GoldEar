import type { ResolvedSampleV1, SampleManifestV1 } from "@goldear/core";

export const PIANO_DEMO_MANIFEST: SampleManifestV1 = {
  schemaVersion: 1,
  instrumentId: "piano",
  assetVersion: "piano-demo-v1",
  sourceName: "Local demo piano subset",
  sourceUrl: "resource/piano/",
  licenseId: "local-demo-only",
  licenseTextPath: "docs/assets/sample-baseline.md",
  playableRange: {
    minMidi: 48,
    maxMidi: 84,
  },
  maxShiftSemitones: 3,
  samples: [
    {
      rootMidi: 48,
      path: "/audio/piano-demo/tone-28.wav",
      sha256: "2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538",
    },
    {
      rootMidi: 54,
      path: "/audio/piano-demo/tone-34.wav",
      sha256: "14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34",
    },
    {
      rootMidi: 60,
      path: "/audio/piano-demo/tone-40.wav",
      sha256: "a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d",
    },
    {
      rootMidi: 66,
      path: "/audio/piano-demo/tone-46.wav",
      sha256: "e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c",
    },
    {
      rootMidi: 72,
      path: "/audio/piano-demo/tone-52.wav",
      sha256: "fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f",
    },
    {
      rootMidi: 78,
      path: "/audio/piano-demo/tone-58.wav",
      sha256: "1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694",
    },
    {
      rootMidi: 84,
      path: "/audio/piano-demo/tone-64.wav",
      sha256: "189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb",
    },
  ],
};

export function createSampleLoader(deps: {
  fetcher: typeof fetch;
  decoder: (data: ArrayBuffer) => Promise<AudioBuffer>;
}): { load(url: string): Promise<AudioBuffer>; clear(): void } {
  const cache = new Map<string, Promise<AudioBuffer>>();

  return {
    load(url) {
      const cached = cache.get(url);
      if (cached) {
        return cached;
      }

      const pending = deps
        .fetcher(url)
        .then((response) => response.arrayBuffer())
        .then((data) => deps.decoder(data))
        .catch((error) => {
          cache.delete(url);
          if (error instanceof Error && error.message === "sample-decode-failed") {
            throw error;
          }
          throw new Error("sample-decode-failed");
        });

      cache.set(url, pending);
      return pending;
    },
    clear() {
      cache.clear();
    },
  };
}

export function selectSample(manifest: SampleManifestV1, targetMidi: number): ResolvedSampleV1 {
  if (targetMidi < manifest.playableRange.minMidi || targetMidi > manifest.playableRange.maxMidi) {
    throw new Error("target-outside-playable-range");
  }

  const nearest = [...manifest.samples].sort((a, b) => {
    const aDistance = Math.abs(targetMidi - a.rootMidi);
    const bDistance = Math.abs(targetMidi - b.rootMidi);
    if (aDistance !== bDistance) {
      return aDistance - bDistance;
    }
    return a.rootMidi - b.rootMidi;
  })[0];

  if (!nearest) {
    throw new Error("sample-gap-exceeds-3-semitones");
  }

  const shift = targetMidi - nearest.rootMidi;
  if (Math.abs(shift) > manifest.maxShiftSemitones) {
    throw new Error("sample-gap-exceeds-3-semitones");
  }

  return {
    url: nearest.path,
    rootMidi: nearest.rootMidi,
    shift,
  };
}

export function createSampleProvider(deps: {
  loader: ReturnType<typeof createSampleLoader>;
  manifest: SampleManifestV1;
}): {
  load(url: string): Promise<AudioBuffer>;
  resolveUrl(targetMidi: number): ResolvedSampleV1;
  clear(): void;
} {
  return {
    load(url) {
      return deps.loader.load(url);
    },
    resolveUrl(targetMidi) {
      return selectSample(deps.manifest, targetMidi);
    },
    clear() {
      deps.loader.clear();
    },
  };
}
