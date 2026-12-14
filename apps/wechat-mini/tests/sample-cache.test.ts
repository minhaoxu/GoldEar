import { describe, expect, it, vi } from "vitest";
import { sha256Hex, type SampleManifestV1 } from "@goldear/core";

import {
  createWechatAudioAssetIO,
  createWechatSampleCache,
} from "../miniprogram/platform/audio/sample-cache";

function buffer(bytes: readonly number[]): ArrayBuffer {
  return Uint8Array.from(bytes).buffer;
}

const goodBytes = buffer([1, 2, 3, 4]);
const manifest: SampleManifestV1 = {
  schemaVersion: 1,
  instrumentId: "piano",
  assetVersion: "piano-test-v1",
  sourceName: "test",
  sourceUrl: "test",
  licenseId: "test-only",
  licenseTextPath: "test",
  playableRange: { minMidi: 60, maxMidi: 60 },
  maxShiftSemitones: 3,
  samples: [{
    rootMidi: 60,
    path: "/audio/piano-demo-v2/tone-40.wav",
    sha256: sha256Hex(new Uint8Array(goodBytes)),
    tuningCents: 0,
  }],
};

function dependencies() {
  return {
    userDataPath: "/user",
    readFile: vi.fn<(path: string) => Promise<ArrayBuffer>>(),
    writeFile: vi.fn<(path: string, data: ArrayBuffer) => Promise<void>>().mockResolvedValue(undefined),
    download: vi.fn<(url: string) => Promise<ArrayBuffer>>(),
  };
}

describe("createWechatSampleCache", () => {
  it("loads and reports a verified bundled sample without network or user-data writes", async () => {
    const deps = dependencies();
    deps.readFile.mockImplementation(async (path) => {
      if (path === "assets/audio/piano-demo-v2/tone-40.wav") return goodBytes;
      throw new Error("file-not-found");
    });
    deps.download.mockRejectedValue(new Error("network-must-not-run"));
    const cache = createWechatSampleCache({
      manifest,
      bundledBasePath: "assets/audio/piano-demo-v2",
      ...deps,
    });

    await expect(cache.load(60)).resolves.toMatchObject({
      rootMidi: 60,
      shift: 0,
      tuningCents: 0,
      localPath: "assets/audio/piano-demo-v2/tone-40.wav",
    });
    await expect(cache.status()).resolves.toMatchObject({
      cachedRoots: [60],
      cachedRootCount: 1,
      totalRootCount: 1,
      cachedBytes: 4,
    });
    expect(deps.download).not.toHaveBeenCalled();
    expect(deps.writeFile).not.toHaveBeenCalled();
    expect(deps.readFile).toHaveBeenCalledTimes(2);
    expect(deps.readFile).toHaveBeenNthCalledWith(1, "assets/audio/piano-demo-v2/tone-40.wav");
    expect(deps.readFile).toHaveBeenNthCalledWith(2, "assets/audio/piano-demo-v2/tone-40.wav");
  });

  it("rejects corrupt bundled bytes without network fallback", async () => {
    const deps = dependencies();
    deps.readFile.mockImplementation(async (path) => {
      if (path === "assets/audio/piano-demo-v2/tone-40.wav") return buffer([9, 9, 9]);
      throw new Error("file-not-found");
    });
    const cache = createWechatSampleCache({
      manifest,
      bundledBasePath: "assets/audio/piano-demo-v2",
      ...deps,
    });

    await expect(cache.load(60)).rejects.toThrow("sample-integrity-failed");
    expect(deps.download).not.toHaveBeenCalled();
  });

  it("returns a verified versioned cache hit without network", async () => {
    const deps = dependencies();
    deps.readFile.mockResolvedValue(goodBytes);
    const cache = createWechatSampleCache({
      manifest,
      baseUrl: "https://assets.example.test",
      ...deps,
    });

    const result = await cache.load(60);

    expect(result).toMatchObject({ rootMidi: 60, shift: 0, localPath: "/user/golden-ear-audio/piano-test-v1/tone-40.wav" });
    expect(new Uint8Array(result.data)).toEqual(new Uint8Array(goodBytes));
    expect(deps.download).not.toHaveBeenCalled();
  });

  it("downloads, verifies, and stores one cache miss", async () => {
    const deps = dependencies();
    deps.readFile.mockRejectedValue(new Error("file-not-found"));
    deps.download.mockResolvedValue(goodBytes);
    const cache = createWechatSampleCache({
      manifest,
      baseUrl: "https://assets.example.test/",
      ...deps,
    });

    const result = await cache.load(60);

    expect(result.localPath).toContain("/piano-test-v1/tone-40.wav");
    expect(deps.download).toHaveBeenCalledWith("https://assets.example.test/audio/piano-demo-v2/tone-40.wav");
    expect(deps.writeFile).toHaveBeenCalledWith(result.localPath, goodBytes);
  });

  it("rejects corrupt downloads and retries an offline miss", async () => {
    const deps = dependencies();
    deps.readFile.mockRejectedValue(new Error("file-not-found"));
    deps.download
      .mockResolvedValueOnce(buffer([9, 9, 9]))
      .mockRejectedValueOnce(new Error("offline"));
    const cache = createWechatSampleCache({
      manifest,
      baseUrl: "https://assets.example.test",
      ...deps,
    });

    await expect(cache.load(60)).rejects.toThrow("sample-integrity-failed");
    await expect(cache.load(60)).rejects.toThrow("offline");
    expect(deps.download).toHaveBeenCalledTimes(2);
    expect(deps.writeFile).not.toHaveBeenCalled();
  });

  it("reports only hash-verified roots as offline-ready", async () => {
    const deps = dependencies();
    deps.readFile.mockResolvedValue(goodBytes);
    const cache = createWechatSampleCache({
      manifest,
      baseUrl: "https://assets.example.test",
      ...deps,
    });

    await expect(cache.status()).resolves.toEqual({
      assetVersion: "piano-test-v1",
      cachedRoots: [60],
      cachedRootCount: 1,
      totalRootCount: 1,
      cachedBytes: 4,
    });

    deps.readFile.mockResolvedValue(buffer([9, 9, 9]));
    await expect(cache.status()).resolves.toMatchObject({
      cachedRoots: [],
      cachedRootCount: 0,
      cachedBytes: 0,
    });
  });
});

describe("createWechatAudioAssetIO", () => {
  it("maps WeChat download and file-system callbacks to verified byte operations", async () => {
    const files = new Map<string, ArrayBuffer>([["/tmp/download.wav", goodBytes]]);
    const fileSystem = {
      readFile: vi.fn((options: { filePath: string; success(result: { data: ArrayBuffer }): void; fail(error: { errMsg: string }): void }) => {
        const data = files.get(options.filePath);
        if (data) options.success({ data });
        else options.fail({ errMsg: "readFile:fail no such file" });
      }),
      mkdir: vi.fn((options: { success(): void }) => options.success()),
      writeFile: vi.fn((options: { filePath: string; data: ArrayBuffer; success(): void }) => {
        files.set(options.filePath, options.data);
        options.success();
      }),
    };
    const api = {
      env: { USER_DATA_PATH: "/user" },
      getFileSystemManager: () => fileSystem,
      downloadFile: vi.fn((options: { success(result: { statusCode: number; tempFilePath: string }): void }) => {
        options.success({ statusCode: 200, tempFilePath: "/tmp/download.wav" });
      }),
    };
    const io = createWechatAudioAssetIO(api);

    expect(new Uint8Array(await io.download("https://assets.example.test/tone.wav"))).toEqual(new Uint8Array(goodBytes));
    await io.writeFile("/user/golden-ear-audio/v1/tone.wav", goodBytes);
    expect(files.get("/user/golden-ear-audio/v1/tone.wav")).toBe(goodBytes);
    expect(fileSystem.mkdir).toHaveBeenCalled();
  });
});
