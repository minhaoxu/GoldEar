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
