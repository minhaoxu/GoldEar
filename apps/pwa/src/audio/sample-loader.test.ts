import { describe, expect, it, vi } from "vitest";

import type { SampleManifestV1 } from "@goldear/core";
import { PIANO_DEMO_MANIFEST, createSampleLoader, createSampleProvider, selectSample } from "./sample-loader";

function responseWithArrayBuffer(bytes: Uint8Array): Pick<Response, "arrayBuffer"> {
  return {
    arrayBuffer: async () => {
      const copied = new Uint8Array(bytes.byteLength);
      copied.set(bytes);
      return copied.buffer;
    },
  };
}

describe("createSampleLoader", () => {
  it("fetches and decodes a sample exactly once per URL", async () => {
    const wavFixture = new Uint8Array([1, 2, 3, 4]);
    const decodedBuffer = { id: "decoded" } as unknown as AudioBuffer;
    const fetcher = vi.fn().mockResolvedValue(responseWithArrayBuffer(wavFixture));
    const decoder = vi.fn().mockResolvedValue(decodedBuffer);
    const loader = createSampleLoader({ fetcher, decoder });

    await loader.load("/audio/piano-demo-v2/tone-28.wav");
    await loader.load("/audio/piano-demo-v2/tone-28.wav");

    expect(fetcher).toHaveBeenCalledOnce();
    expect(decoder).toHaveBeenCalledOnce();
  });

  it("does not cache a failed decode", async () => {
    const wavFixture = new Uint8Array([5, 6, 7, 8]);
    const decodedBuffer = { id: "decoded" } as unknown as AudioBuffer;
    const fetcher = vi.fn().mockResolvedValue(responseWithArrayBuffer(wavFixture));
    const decoder = vi
      .fn()
      .mockRejectedValueOnce(new Error("decode exploded"))
      .mockResolvedValueOnce(decodedBuffer);
    const loader = createSampleLoader({ fetcher, decoder });

    await expect(loader.load("/audio/piano-demo-v2/tone-28.wav")).rejects.toThrow(
      "sample-decode-failed",
    );
    await expect(loader.load("/audio/piano-demo-v2/tone-28.wav")).resolves.toBe(decodedBuffer);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(decoder).toHaveBeenCalledTimes(2);
  });
});

describe("selectSample", () => {
  it("resolves every playable MIDI note to an approved root within three semitones", () => {
    const approvedRoots = new Set([48, 54, 60, 66, 72, 78, 84]);
    const approvedPaths = new Set([
      "/audio/piano-demo-v2/tone-28.wav",
      "/audio/piano-demo-v2/tone-34.wav",
      "/audio/piano-demo-v2/tone-40.wav",
      "/audio/piano-demo-v2/tone-46.wav",
      "/audio/piano-demo-v2/tone-52.wav",
      "/audio/piano-demo-v2/tone-58.wav",
      "/audio/piano-demo-v2/tone-64.wav",
    ]);

    for (let midi = 48; midi <= 84; midi += 1) {
      const selection = selectSample(PIANO_DEMO_MANIFEST, midi);
      expect(approvedRoots.has(selection.rootMidi)).toBe(true);
      expect(approvedPaths.has(selection.url)).toBe(true);
      expect(Math.abs(selection.shift)).toBeLessThanOrEqual(3);
    }
  });

  it("breaks equal-distance ties toward the lower root", () => {
    expect(selectSample(PIANO_DEMO_MANIFEST, 51)).toEqual({
      url: "/audio/piano-demo-v2/tone-28.wav",
      rootMidi: 48,
      shift: 3,
      tuningCents: 7.735026,
    });
  });

  it("rejects targets outside the playable range", () => {
    expect(() => selectSample(PIANO_DEMO_MANIFEST, 47)).toThrow("target-outside-playable-range");
  });

  it("rejects manifest gaps that exceed the max shift bound", () => {
    const gappedManifest: SampleManifestV1 = {
      ...PIANO_DEMO_MANIFEST,
      playableRange: { minMidi: 48, maxMidi: 60 },
      samples: [
        PIANO_DEMO_MANIFEST.samples[0] as SampleManifestV1["samples"][number],
        PIANO_DEMO_MANIFEST.samples[2] as SampleManifestV1["samples"][number],
      ],
    };

    expect(() => selectSample(gappedManifest, 54)).toThrow("sample-gap-exceeds-3-semitones");
  });
});

describe("createSampleProvider", () => {
  it("loads through the shared loader and resolves via the manifest", async () => {
    const decodedBuffer = { id: "decoded" } as unknown as AudioBuffer;
    const loader = {
      load: vi.fn().mockResolvedValue(decodedBuffer),
      clear: vi.fn(),
    };
    const provider = createSampleProvider({
      loader,
      manifest: PIANO_DEMO_MANIFEST,
    });

    expect(provider.resolveUrl(63)).toEqual({
      url: "/audio/piano-demo-v2/tone-40.wav",
      rootMidi: 60,
      shift: 3,
      tuningCents: 6.02616,
    });
    await expect(provider.load("/audio/piano-demo-v2/tone-40.wav")).resolves.toBe(decodedBuffer);
    expect(loader.load).toHaveBeenCalledWith("/audio/piano-demo-v2/tone-40.wav");
  });
});
