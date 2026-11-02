import { describe, expect, it, vi } from "vitest";

import { createSampleLoader } from "./sample-loader";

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

    await loader.load("/audio/piano-demo/tone-28.wav");
    await loader.load("/audio/piano-demo/tone-28.wav");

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

    await expect(loader.load("/audio/piano-demo/tone-28.wav")).rejects.toThrow(
      "sample-decode-failed",
    );
    await expect(loader.load("/audio/piano-demo/tone-28.wav")).resolves.toBe(decodedBuffer);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(decoder).toHaveBeenCalledTimes(2);
  });
});
