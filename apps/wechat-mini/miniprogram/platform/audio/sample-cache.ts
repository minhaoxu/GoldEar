import {
  selectPianoDemoSample,
  sha256Hex,
  type ResolvedSampleV1,
  type SampleManifestV1,
} from "../../shared-generated/index.js";

export type CachedSample = Readonly<{
  data: ArrayBuffer;
  rootMidi: number;
  shift: number;
  tuningCents?: number;
  localPath: string;
}>;

export interface WechatSampleCache {
  load(targetMidi: number): Promise<CachedSample>;
  status(): Promise<{
    assetVersion: string;
    cachedRoots: number[];
    cachedRootCount: number;
    totalRootCount: number;
    cachedBytes: number;
  }>;
  clearMemory(): void;
}

type SampleCacheDependencies = Readonly<{
  manifest: SampleManifestV1;
  baseUrl?: string;
  bundledBasePath?: string;
  userDataPath: string;
  readFile(path: string): Promise<ArrayBuffer>;
  writeFile(path: string, data: ArrayBuffer): Promise<void>;
  download(url: string): Promise<ArrayBuffer>;
}>;

type WxFailure = Readonly<{ errMsg: string }>;

export type WechatAudioAssetApi = Readonly<{
  env: Readonly<{ USER_DATA_PATH: string }>;
  getFileSystemManager(): {
    readFile(options: {
      filePath: string;
      success(result: { data: ArrayBuffer }): void;
      fail(error: WxFailure): void;
    }): void;
    mkdir(options: {
      dirPath: string;
      recursive: boolean;
      success(): void;
      fail(error: WxFailure): void;
    }): void;
    writeFile(options: {
      filePath: string;
      data: ArrayBuffer;
      success(): void;
      fail(error: WxFailure): void;
    }): void;
  };
  downloadFile(options: {
    url: string;
    success(result: { statusCode: number; tempFilePath: string }): void;
    fail(error: WxFailure): void;
  }): void;
}>;

function callbackError(error: WxFailure): Error {
  return new Error(error.errMsg || "wechat-audio-asset-operation-failed");
}

export function createWechatAudioAssetIO(api: WechatAudioAssetApi) {
  const fileSystem = api.getFileSystemManager();

  function readFile(path: string): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      fileSystem.readFile({
        filePath: path,
        success: ({ data }) => resolve(data),
        fail: (error) => reject(callbackError(error)),
      });
    });
  }

  return {
    userDataPath: api.env.USER_DATA_PATH,
    readFile,
    async writeFile(path: string, data: ArrayBuffer): Promise<void> {
      const separator = path.lastIndexOf("/");
      const directory = separator > 0 ? path.slice(0, separator) : api.env.USER_DATA_PATH;
      await new Promise<void>((resolve, reject) => {
        fileSystem.mkdir({
          dirPath: directory,
          recursive: true,
          success: () => resolve(),
          fail: (error) => reject(callbackError(error)),
        });
      });
      await new Promise<void>((resolve, reject) => {
        fileSystem.writeFile({
          filePath: path,
          data,
          success: () => resolve(),
          fail: (error) => reject(callbackError(error)),
        });
      });
    },
    async download(url: string): Promise<ArrayBuffer> {
      const temporaryPath = await new Promise<string>((resolve, reject) => {
        api.downloadFile({
          url,
          success: ({ statusCode, tempFilePath }) => {
            if (statusCode >= 200 && statusCode < 300) resolve(tempFilePath);
            else reject(new Error(`sample-download-http-status:${statusCode}`));
          },
          fail: (error) => reject(callbackError(error)),
        });
      });
      return readFile(temporaryPath);
    },
  };
}

function selectSample(manifest: SampleManifestV1, targetMidi: number): ResolvedSampleV1 {
  if (manifest.assetVersion === "piano-demo-v2") return selectPianoDemoSample(targetMidi);
  if (targetMidi < manifest.playableRange.minMidi || targetMidi > manifest.playableRange.maxMidi) {
    throw new Error("target-outside-playable-range");
  }
  const nearest = Array.from(manifest.samples).sort((left, right) => {
    const distance = Math.abs(targetMidi - left.rootMidi) - Math.abs(targetMidi - right.rootMidi);
    return distance || left.rootMidi - right.rootMidi;
  })[0];
  if (!nearest) throw new Error("sample-gap-exceeds-3-semitones");
  const shift = targetMidi - nearest.rootMidi;
  if (Math.abs(shift) > manifest.maxShiftSemitones) throw new Error("sample-gap-exceeds-3-semitones");
  return { url: nearest.path, rootMidi: nearest.rootMidi, shift, tuningCents: nearest.tuningCents };
}

function normalizedBaseUrl(baseUrl: string): string {
  if (!baseUrl.startsWith("https://")) throw new Error("sample-base-url-must-use-https");
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function normalizedBundledBasePath(path: string): string {
  const value = path.replace(/^\/+|\/+$/g, "");
  if (!value || value.split("/").includes("..")) throw new Error("sample-bundled-path-invalid");
  return value;
}

function fileName(path: string): string {
  const segments = path.split("/");
  const name = segments[segments.length - 1];
  if (!name || !name.endsWith(".wav")) throw new Error("sample-path-invalid");
  return name;
}

function validHash(data: ArrayBuffer, expected: string): boolean {
  return sha256Hex(new Uint8Array(data)) === expected;
}

export function createWechatSampleCache(dependencies: SampleCacheDependencies): WechatSampleCache {
  const pending = new Map<number, Promise<CachedSample>>();
  const baseUrl = dependencies.baseUrl ? normalizedBaseUrl(dependencies.baseUrl) : null;
  const bundledBasePath = dependencies.bundledBasePath
    ? normalizedBundledBasePath(dependencies.bundledBasePath)
    : null;
  if (!baseUrl && !bundledBasePath) throw new Error("sample-source-required");

  const localPathFor = (path: string) =>
    `${dependencies.userDataPath}/golden-ear-audio/${dependencies.manifest.assetVersion}/${fileName(path)}`;
  const bundledPathFor = (path: string) => `${bundledBasePath}/${fileName(path)}`;

  async function loadFresh(targetMidi: number): Promise<CachedSample> {
    const selection = selectSample(dependencies.manifest, targetMidi);
    const sample = dependencies.manifest.samples.find((entry) => entry.rootMidi === selection.rootMidi);
    if (!sample) throw new Error("sample-manifest-root-missing");
    const localPath = localPathFor(sample.path);

    try {
      const cached = await dependencies.readFile(localPath);
      if (validHash(cached, sample.sha256)) {
        return { data: cached, rootMidi: selection.rootMidi, shift: selection.shift, tuningCents: selection.tuningCents, localPath };
      }
    } catch {
      // A missing or unreadable cache is a normal first-use path.
    }

    if (bundledBasePath) {
      const bundledPath = bundledPathFor(sample.path);
      let bundled: ArrayBuffer;
      try {
        bundled = await dependencies.readFile(bundledPath);
      } catch {
        throw new Error("bundled-sample-read-failed");
      }
      if (!validHash(bundled, sample.sha256)) throw new Error("sample-integrity-failed");
      return {
        data: bundled,
        rootMidi: selection.rootMidi,
        shift: selection.shift,
        tuningCents: selection.tuningCents,
        localPath: bundledPath,
      };
    }

    const downloaded = await dependencies.download(`${baseUrl}${sample.path}`);
    if (!validHash(downloaded, sample.sha256)) throw new Error("sample-integrity-failed");
    await dependencies.writeFile(localPath, downloaded);
    return { data: downloaded, rootMidi: selection.rootMidi, shift: selection.shift, tuningCents: selection.tuningCents, localPath };
  }

  return {
    load(targetMidi) {
      const existing = pending.get(targetMidi);
      if (existing) return existing;
      const operation = loadFresh(targetMidi).finally(() => {
        if (pending.get(targetMidi) === operation) pending.delete(targetMidi);
      });
      pending.set(targetMidi, operation);
      return operation;
    },
    async status() {
      const cachedRoots: number[] = [];
      let cachedBytes = 0;
      for (const sample of dependencies.manifest.samples) {
        try {
          let data: ArrayBuffer;
          try {
            data = await dependencies.readFile(localPathFor(sample.path));
            if (!validHash(data, sample.sha256) && bundledBasePath) {
              data = await dependencies.readFile(bundledPathFor(sample.path));
            }
          } catch (error) {
            if (!bundledBasePath) throw error;
            data = await dependencies.readFile(bundledPathFor(sample.path));
          }
          if (!validHash(data, sample.sha256)) continue;
          cachedRoots.push(sample.rootMidi);
          cachedBytes += data.byteLength;
        } catch {
          // Missing roots are expected until the matching range is used online.
        }
      }
      return {
        assetVersion: dependencies.manifest.assetVersion,
        cachedRoots,
        cachedRootCount: cachedRoots.length,
        totalRootCount: dependencies.manifest.samples.length,
        cachedBytes,
      };
    },
    clearMemory() {
      pending.clear();
    },
  };
}
