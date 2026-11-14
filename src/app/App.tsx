import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { AudioEngine } from "../audio/audio-engine";
import { PIANO_DEMO_MANIFEST } from "../audio/sample-loader";
import { createIntervalExercise } from "../features/interval/exercise";
import { validateIntervalConfig, type IntervalConfig as IntervalConfigModel } from "../features/interval/model";
import { createScaleDegreeExercise } from "../features/scale-degree/exercise";
import { validateScaleDegreeConfig, type ScaleDegreeConfig } from "../features/scale-degree/model";
import type { TrainingExercise } from "../session/exercise";
import type { AttemptV1, ExerciseKind, SessionV1 } from "../session/types";
import { useTrainingSession } from "../session/use-training-session";
import { openGoldenEarDb, type GoldenEarDb } from "../storage/db";
import { DEFAULT_SCALE_DEGREE_CONFIG, loadLastConfig, saveLastConfig } from "../storage/preferences";
import { fingerprintConfig } from "../statistics/fingerprint";
import { buildTrainingTypeStats, type TrainingTypeStats } from "../statistics/recent-training";
import { HomeScreen } from "../ui/HomeScreen";
import { DEFAULT_INTERVAL_CONFIG, IntervalConfig as IntervalConfigScreen } from "../ui/IntervalConfig";
import { ScaleDegreeConfig as ScaleDegreeConfigScreen } from "../ui/ScaleDegreeConfig";
import { StatisticsScreen } from "../ui/StatisticsScreen";
import { TrainingScreen } from "../ui/TrainingScreen";
import { SettingsScreen } from "../ui/SettingsScreen";
import { createBrowserAudio } from "./browser-runtime";
import { registerPwaUpdates, type RegisterPwaUpdates, type UpdatePwa } from "./pwa-updates";
import "./app.css";

type View = "home" | "scale-config" | "interval-config" | "training" | "stats" | "settings";
type SessionDeps = Parameters<typeof useTrainingSession>[0];
type StatsByKind = Readonly<Record<ExerciseKind, TrainingTypeStats>>;
type StartSpec<Config> = {
  exerciseKind: ExerciseKind;
  config: Config;
  isValid: (config: Config) => boolean;
  fingerprintSource: Parameters<typeof fingerprintConfig>[0];
  createExercise: () => TrainingExercise;
  remember: (config: Config) => void;
  questionCount: NonNullable<SessionV1["questionCount"]>;
};

const scaleDegreeVersions = { generatorVersion: "scale-degree-v1", scoringVersion: "scoring-v1" };

function readScaleDegreeConfig() {
  try { return loadLastConfig(localStorage, "scale-degree") ?? DEFAULT_SCALE_DEGREE_CONFIG; }
  catch { return DEFAULT_SCALE_DEGREE_CONFIG; }
}

function readIntervalConfig() {
  try { return loadLastConfig(localStorage, "interval") ?? DEFAULT_INTERVAL_CONFIG; }
  catch { return DEFAULT_INTERVAL_CONFIG; }
}

function rememberScaleDegree(config: ScaleDegreeConfig) {
  try { saveLastConfig(localStorage, "scale-degree", config); }
  catch { /* LocalStorage access itself can be denied; training still works. */ }
}

function rememberInterval(config: IntervalConfigModel) {
  try { saveLastConfig(localStorage, "interval", config); }
  catch { /* LocalStorage access itself can be denied; training still works. */ }
}

function buildStatsByKind(sessions: readonly SessionV1[], attempts: readonly AttemptV1[]): StatsByKind {
  return {
    "scale-degree": buildTrainingTypeStats({ exerciseKind: "scale-degree", sessions, attempts }),
    interval: buildTrainingTypeStats({ exerciseKind: "interval", sessions, attempts }),
  };
}

async function readStatsByKind(database: GoldenEarDb): Promise<StatsByKind> {
  const [sessions, attempts] = await Promise.all([database.listSessions(), database.listAttempts()]);
  return buildStatsByKind(sessions, attempts);
}

function SessionView({ deps, onHome, onComplete }: { deps: SessionDeps; onHome: () => void; onComplete: () => void }) {
  const session = useTrainingSession(deps);
  const [error, setError] = useState("");
  const start = session.start;

  useEffect(() => {
    let live = true;
    if (deps.audio.currentState() !== "running") {
      setError("音频已暂停，请点按重试开始以恢复音频。");
      return;
    }
    void start().catch(() => {
      if (live) setError("操作未完成，无法开始训练，请重试。");
    });
    return () => { live = false; };
  }, [start, deps.audio]);

  useEffect(() => {
    if (session.state.phase === "completed") onComplete();
  }, [session.state.phase, onComplete]);

  return <TrainingScreen
    session={session}
    exercise={deps.exercise}
    initialError={session.state.phase === "preparing" ? error : ""}
    onHome={onHome}
    onFeedback={feedback => deps.audio.play(feedback.plan)}
  />;
}

export function App({
  createAudio = createBrowserAudio,
  openDb = openGoldenEarDb,
  registerUpdates = registerPwaUpdates,
  random = Math.random,
  now = () => Date.now(),
  randomUUID = () => crypto.randomUUID(),
}: {
  createAudio?: () => AudioEngine;
  openDb?: () => Promise<GoldenEarDb>;
  registerUpdates?: RegisterPwaUpdates;
  random?: () => number;
  now?: () => number;
  randomUUID?: () => string;
} = {}) {
  const [view, setView] = useState<View>("home");
  const [scaleConfig, setScaleConfig] = useState(readScaleDegreeConfig);
  const [intervalConfig, setIntervalConfig] = useState(readIntervalConfig);
  const [deps, setDeps] = useState<SessionDeps | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [audioState, setAudioState] = useState("尚未启用");
  const [audioInstance, setAudioInstance] = useState<AudioEngine | null>(null);
  const [storageState, setStorageState] = useState("正在检查持久存储能力…");
  const [statsByKind, setStatsByKind] = useState<StatsByKind | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsResetting, setStatsResetting] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateRequested, setUpdateRequested] = useState(false);
  const audio = useRef<AudioEngine | null>(null);
  const db = useRef<Promise<GoldenEarDb> | null>(null);
  const starting = useRef(false);
  const statsRequest = useRef(0);
  const updateSW = useRef<UpdatePwa | null>(null);
  const updating = useRef(false);

  useEffect(() => {
    let live = true;
    updateSW.current = registerUpdates(() => {
      if (live) setUpdateAvailable(true);
    });
    return () => {
      live = false;
      updateSW.current = null;
    };
  }, [registerUpdates]);

  const getAudio = () => {
    if (!audio.current) {
      audio.current = createAudio();
      setAudioInstance(audio.current);
    }
    return audio.current;
  };

  const getDb = () => {
    if (!db.current) {
      db.current = openDb().catch(openError => {
        db.current = null;
        throw openError;
      });
    }
    return db.current;
  };

  useEffect(() => {
    if (!audioInstance) return;
    const update = () => setAudioState(audioInstance.currentState());
    update();
    return audioInstance.subscribeState(update);
  }, [audioInstance]);

  useEffect(() => () => {
    audio.current?.cancel();
  }, []);

  useEffect(() => {
    let live = true;
    const storage = navigator.storage;
    if (!storage?.persisted || !storage.persist) {
      setStorageState("浏览器不支持持久存储，本地数据可能被清除");
    } else {
      void storage.persisted()
        .then(value => {
          if (live) {
            setStorageState(value ? "已获得持久存储" : "尚未获得持久存储，本地数据可能被清除");
          }
        })
        .catch(() => {
          if (live) setStorageState("无法检查持久存储，本地数据可能被清除");
        });
    }
    return () => { live = false; };
  }, []);

  function navigate(next: View) {
    audio.current?.cancel();
    setError("");
    setView(next);
    if (next !== "training") {
      setDeps(null);
      setActive(false);
    }
  }

  async function start<Config>(spec: StartSpec<Config>) {
    if (starting.current || updating.current || !spec.isValid(spec.config)) return;
    starting.current = true;
    setBusy(true);
    setError("");
    try {
      const engine = getAudio();
      // This is the first awaited audio operation in this direct click handler.
      await engine.resumeFromUserGesture();
      if (engine.currentState() !== "running") throw new Error("audio-context-blocked");
      const database = await getDb();
      const fingerprint = await fingerprintConfig(spec.fingerprintSource);
      const session = {
        schemaVersion: 1 as const,
        id: randomUUID(),
        exerciseKind: spec.exerciseKind,
        normalizedConfig: fingerprint.payload,
        configFingerprint: fingerprint.hash,
        questionCount: spec.questionCount,
        startedAt: now(),
        endedAt: null,
      };
      const sessionDb: GoldenEarDb = {
        ...database,
        async createSession(value) {
          await database.createSession(value);
          spec.remember(spec.config);
        },
      };
      setDeps({
        audio: engine,
        db: sessionDb,
        exercise: spec.createExercise(),
        now,
        session,
        questionCount: spec.questionCount,
      });
      setActive(true);
      setView("training");
    } catch {
      setError("无法开始训练，请检查音频和本地存储后重试。");
    } finally {
      starting.current = false;
      setBusy(false);
    }
  }

  const startScaleDegree = (nextConfig: ScaleDegreeConfig) => {
    void start({
      exerciseKind: "scale-degree",
      config: nextConfig,
      isValid: config => validateScaleDegreeConfig(config, PIANO_DEMO_MANIFEST.playableRange).ok,
      fingerprintSource: { ...nextConfig, ...scaleDegreeVersions, exerciseKind: "scale-degree" as const },
      createExercise: () => createScaleDegreeExercise(nextConfig, PIANO_DEMO_MANIFEST.playableRange, random, randomUUID),
      remember: config => {
        rememberScaleDegree(config);
        setScaleConfig(config);
      },
      questionCount: nextConfig.questionCount,
    });
  };

  const startInterval = (nextConfig: IntervalConfigModel) => {
    void start({
      exerciseKind: "interval",
      config: nextConfig,
      isValid: config => validateIntervalConfig(config, PIANO_DEMO_MANIFEST.playableRange).ok,
      fingerprintSource: { ...nextConfig, exerciseKind: "interval" as const },
      createExercise: () => createIntervalExercise(nextConfig, PIANO_DEMO_MANIFEST.playableRange, random, randomUUID),
      remember: config => {
        rememberInterval(config);
        setIntervalConfig(config);
      },
      questionCount: nextConfig.questionCount,
    });
  };

  async function diagnostic() {
    setBusy(true);
    setError("");
    try {
      const engine = getAudio();
      await engine.resumeFromUserGesture();
      await engine.play({
        version: 1,
        instrumentId: "piano",
        assetVersion: "piano-demo-v1",
        events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: 0.8 }],
      });
      setAudioState(engine.currentState());
    } catch {
      setError("诊断音播放失败，请检查音频后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function applyUpdate() {
    if (active || busy || statsModalOpen || starting.current || updating.current || !updateAvailable || !updateSW.current) return;
    updating.current = true;
    setUpdateRequested(true);
    setBusy(true);
    setError("");
    try {
      await updateSW.current(true);
      // The plugin sends SKIP_WAITING before its promise resolves. Keep new
      // sessions blocked until its subsequent controlling/reload flow finishes.
    } catch {
      updating.current = false;
      setUpdateRequested(false);
      setBusy(false);
      setError("更新失败，请重试。");
    }
  }

  async function requestPersistence() {
    if (!navigator.storage?.persist) {
      setStorageState("浏览器不支持持久存储，本地数据可能被清除");
      return;
    }
    try {
      const granted = await navigator.storage.persist();
      setStorageState(granted ? "已获得持久存储" : "浏览器未授予持久存储，本地数据可能被清除");
    } catch {
      setStorageState("持久存储请求未成功，本地数据可能被清除");
    }
  }

  const loadStats = useEffectEvent(async (preserveVisible = true) => {
    const requestId = ++statsRequest.current;
    setStatsLoading(true);
    setError("");
    if (!preserveVisible) setStatsByKind(null);
    try {
      const database = await getDb();
      const nextStatsByKind = await readStatsByKind(database);
      if (requestId !== statsRequest.current) return;
      setStatsByKind(nextStatsByKind);
    } catch {
      if (requestId !== statsRequest.current) return;
      if (!preserveVisible) setStatsByKind(null);
      setError("无法读取已保存记录，请重试。");
    } finally {
      if (requestId === statsRequest.current) setStatsLoading(false);
    }
  });

  async function resetStats() {
    const requestId = ++statsRequest.current;
    setStatsResetting(true);
    setStatsLoading(true);
    setError("");
    let database: GoldenEarDb;
    try {
      database = await getDb();
      await database.resetTrainingData();
    } catch (cause) {
      if (requestId === statsRequest.current) {
        setError("重置失败，现有统计数据未删除，请重试。");
        setStatsLoading(false);
      }
      setStatsResetting(false);
      throw cause;
    }

    if (requestId === statsRequest.current) setStatsByKind(null);
    try {
      const nextStatsByKind = await readStatsByKind(database);
      if (requestId !== statsRequest.current) return;
      setStatsByKind(nextStatsByKind);
    } catch {
      if (requestId !== statsRequest.current) return;
      setError("统计数据已删除，但刷新失败，请重试。");
    } finally {
      setStatsResetting(false);
      if (requestId === statsRequest.current) setStatsLoading(false);
    }
  }

  useEffect(() => {
    if (view !== "stats") return;
    void loadStats(true);
    return () => {
      statsRequest.current += 1;
    };
  }, [view]);

  return <div className="app-shell" inert={statsModalOpen ? true : undefined}>
    <header className="brand">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M34 68 C13 39 28 15 52 15 C78 15 85 39 67 56 C57 66 66 81 48 85 C40 88 34 81 34 75 M39 45 C35 27 62 25 63 43 C64 53 48 50 47 63"/>
      </svg>
      <span>金耳朵</span>
    </header>
    <main>
      {view === "home" ? <HomeScreen
        onConfigureScaleDegree={() => {
          setScaleConfig(readScaleDegreeConfig());
          navigate("scale-config");
        }}
        onConfigureInterval={() => {
          setIntervalConfig(readIntervalConfig());
          navigate("interval-config");
        }}
      /> : null}
      {view === "scale-config" ? <>
        <button className="back" disabled={busy} onClick={() => navigate("home")}>← 返回</button>
        <ScaleDegreeConfigScreen initialConfig={scaleConfig} busy={busy} onStart={startScaleDegree} />
      </> : null}
      {view === "interval-config" ? <>
        <button className="back" disabled={busy} onClick={() => navigate("home")}>← 返回</button>
        <IntervalConfigScreen initialConfig={intervalConfig} busy={busy} onStart={startInterval} />
      </> : null}
      {view === "training" && deps ? <SessionView
        deps={deps}
        onHome={() => navigate("home")}
        onComplete={() => setActive(false)}
      /> : null}
      {view === "stats" ? <StatisticsScreen
        statsByKind={statsByKind}
        loading={statsLoading}
        resetting={statsResetting}
        error={error}
        onRetry={() => { void loadStats(false); }}
        onReset={resetStats}
        onModalOpenChange={setStatsModalOpen}
      /> : null}
      {view === "settings" ? <SettingsScreen
        audioState={audioState}
        storageState={storageState}
        busy={busy}
        onDiagnostic={() => { void diagnostic(); }}
        onPersist={() => { void requestPersistence(); }}
      /> : null}
      {updateAvailable && !active ? <div className="update-prompt">
        <p role="status" aria-live="polite">{updateRequested ? "正在更新，请稍候…" : "有新版本可用"}</p>
        <button disabled={busy || statsModalOpen} onClick={() => { void applyUpdate(); }}>刷新以更新</button>
      </div> : null}
      {error && view !== "stats" ? <p role="alert" className="error">{error}</p> : null}
    </main>
    <nav className="bottom-nav" aria-label="主导航" style={{ zIndex: 2 }}>
      {([["home", "训练"], ["stats", "统计"], ["settings", "设置"]] as const).map(([target, label]) => <button
        key={target}
        disabled={active || busy || statsModalOpen}
        aria-current={(target === "home" ? ["home", "scale-config", "interval-config", "training"].includes(view) : view === target) ? "page" : undefined}
        onClick={() => navigate(target)}
      >{label}</button>)}
    </nav>
  </div>;
}
