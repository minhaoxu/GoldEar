import {
  PIANO_DEMO_MANIFEST,
  type AudioPort,
  type IntervalConfig,
  type ScaleDegreeConfig,
  type TrainingRepository,
} from "../shared-generated/index.js";
import { MINI_PROGRAM_BASE_LIBRARY } from "../config/runtime";
import {
  getAnalytics,
  type AnalyticsReporter,
} from "../platform/analytics/analytics";
import {
  configureWechatAudioSession,
  type WechatAudioSessionApi,
} from "../platform/audio/audio-session";
import { assertWebAudioCompatibility } from "../platform/audio/compatibility";
import {
  createWechatAudioAssetIO,
  createWechatSampleCache,
  type WechatAudioAssetApi,
  type WechatSampleCache,
} from "../platform/audio/sample-cache";
import {
  createWechatInnerAudioEngine,
  type InnerAudioContextLike,
} from "../platform/audio/inner-audio-engine";
import { createWechatPreferences } from "../platform/storage/preferences";
import { openWechatTrainingRepository } from "../platform/storage/training-repository";
import type { WxStorageApi } from "../platform/storage/wx-promises";
import { getAppStore, type AppStore } from "./app-store";

export type PendingTraining =
  | Readonly<{ kind: "scale-degree"; config: ScaleDegreeConfig }>
  | Readonly<{ kind: "interval"; config: IntervalConfig }>;

export type WechatServices = Readonly<{
  appStore: AppStore;
  analytics: AnalyticsReporter;
  audio: AudioPort;
  audioCache: WechatSampleCache;
  preferences: ReturnType<typeof createWechatPreferences>;
  repository: TrainingRepository;
  randomUUID(): string;
}>;

let servicesPromise: Promise<WechatServices> | null = null;
let readyServices: WechatServices | null = null;
let pendingTraining: PendingTraining | null = null;
let sequence = 0;

function randomUUID(): string {
  sequence += 1;
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 0x1_0000_0000).toString(36)}-${sequence.toString(36)}`;
}

async function createServices(): Promise<WechatServices> {
  const system = wx.getSystemInfoSync();
  assertWebAudioCompatibility(system.SDKVersion || MINI_PROGRAM_BASE_LIBRARY);
  configureWechatAudioSession(wx as unknown as WechatAudioSessionApi);
  const appStore = getAppStore();
  const analytics = getAnalytics();
  const preferences = createWechatPreferences(wx as unknown as WxStorageApi);
  const repository = await openWechatTrainingRepository(wx as unknown as WxStorageApi, randomUUID);
  const io = createWechatAudioAssetIO(wx as unknown as WechatAudioAssetApi);
  const sampleCache = createWechatSampleCache({
    manifest: PIANO_DEMO_MANIFEST,
    bundledBasePath: "assets/audio/piano-demo-v2",
    ...io,
  });
  const audio = createWechatInnerAudioEngine({
    createAudio: () => {
      if (typeof wx.createInnerAudioContext !== "function") {
        throw new Error("wechat-inner-audio-unsupported");
      }
      return wx.createInnerAudioContext({
        useWebAudioImplement: true,
      }) as unknown as InnerAudioContextLike;
    },
    sampleCache,
  });
  return { appStore, analytics, audio, audioCache: sampleCache, preferences, repository, randomUUID };
}

export function initializeWechatServices(): Promise<WechatServices> {
  if (!servicesPromise) {
    servicesPromise = createServices().then((services) => {
      readyServices = services;
      return services;
    }).catch((error) => {
      servicesPromise = null;
      throw error;
    });
  }
  return servicesPromise;
}

export function getWechatServices(): Promise<WechatServices> {
  return initializeWechatServices();
}

export function getReadyWechatServices(): WechatServices | null {
  return readyServices;
}

export function setPendingTraining(value: PendingTraining): void {
  pendingTraining = value;
}

export function consumePendingTraining(): PendingTraining | null {
  const value = pendingTraining;
  pendingTraining = null;
  return value;
}
