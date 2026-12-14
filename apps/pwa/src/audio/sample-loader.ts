import {
  PIANO_DEMO_MANIFEST,
  selectPianoDemoSample,
  type ResolvedSampleV1,
  type SampleManifestV1,
} from "@goldear/core";

export { PIANO_DEMO_MANIFEST } from "@goldear/core";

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
  if (manifest === PIANO_DEMO_MANIFEST) return selectPianoDemoSample(targetMidi);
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
    tuningCents: nearest.tuningCents,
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
