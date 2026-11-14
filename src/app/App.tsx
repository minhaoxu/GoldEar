import { useEffect, useRef, useState } from "react";
import type { AudioEngine } from "../audio/audio-engine";
import { PIANO_DEMO_MANIFEST } from "../audio/sample-loader";
import { createScaleDegreeExercise } from "../features/scale-degree/exercise";
import { validateScaleDegreeConfig, type ScaleDegreeConfig as Config } from "../features/scale-degree/model";
import { useTrainingSession } from "../session/use-training-session";
import { openGoldenEarDb, type GoldenEarDb } from "../storage/db";
import { DEFAULT_SCALE_DEGREE_CONFIG, loadLastConfig, saveLastConfig } from "../storage/preferences";
import { fingerprintConfig } from "../statistics/fingerprint";
import { summarizeFingerprint, type FingerprintSummary } from "../statistics/minimum-summary";
import { HomeScreen } from "../ui/HomeScreen";
import { ScaleDegreeConfig } from "../ui/ScaleDegreeConfig";
import { TrainingScreen } from "../ui/TrainingScreen";
import { MinimumStats } from "../ui/MinimumStats";
import { SettingsScreen } from "../ui/SettingsScreen";
import { createBrowserAudio } from "./browser-runtime";
import { registerPwaUpdates, type RegisterPwaUpdates, type UpdatePwa } from "./pwa-updates";
import "./app.css";

type View = "home" | "config" | "training" | "stats" | "settings";
type SessionDeps = Parameters<typeof useTrainingSession>[0];
const versions = { generatorVersion: "scale-degree-v1", scoringVersion: "scoring-v1" };
function readConfig() {
  try { return loadLastConfig(localStorage, "scale-degree") ?? DEFAULT_SCALE_DEGREE_CONFIG; }
  catch { return DEFAULT_SCALE_DEGREE_CONFIG; }
}
function remember(config: Config) {
  try { saveLastConfig(localStorage, "scale-degree", config); }
  catch { /* LocalStorage access itself can be denied; training still works. */ }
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
    void start().catch(() => { if (live) setError("操作未完成，无法开始训练，请重试。"); });
    return () => { live = false; };
  }, [start, deps.audio]);
  useEffect(() => { if (session.state.phase === "completed") onComplete(); }, [session.state.phase, onComplete]);
  return <TrainingScreen session={session} initialError={session.state.phase === "preparing" ? error : ""} onHome={onHome} onFeedback={feedback => deps.audio.play(feedback.plan)}/>;
}

export function App({ createAudio = createBrowserAudio, openDb = openGoldenEarDb, registerUpdates = registerPwaUpdates, random = Math.random, now = () => Date.now(), randomUUID = () => crypto.randomUUID() }: {
  createAudio?: () => AudioEngine;
  openDb?: () => Promise<GoldenEarDb>;
  registerUpdates?: RegisterPwaUpdates;
  random?: () => number;
  now?: () => number;
  randomUUID?: () => string;
} = {}) {
  const [view, setView] = useState<View>("home");
  const [config, setConfig] = useState(readConfig);
  const [deps, setDeps] = useState<SessionDeps | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [audioState, setAudioState] = useState("尚未启用");
  const [audioInstance, setAudioInstance] = useState<AudioEngine | null>(null);
  const [storageState, setStorageState] = useState("正在检查持久存储能力…");
  const [summary, setSummary] = useState<FingerprintSummary | null>(null);
  const audio = useRef<AudioEngine | null>(null);
  const db = useRef<Promise<GoldenEarDb> | null>(null);
  const starting = useRef(false);
  const updateSW = useRef<UpdatePwa | null>(null);
  const updating = useRef(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateRequested, setUpdateRequested] = useState(false);
  useEffect(() => {
    let live = true;
    updateSW.current = registerUpdates(() => { if (live) setUpdateAvailable(true); });
    return () => { live = false; updateSW.current = null; };
  }, [registerUpdates]);
  const getAudio = () => {
    if (!audio.current) { audio.current = createAudio(); setAudioInstance(audio.current); }
    return audio.current;
  };
  const getDb = () => {
    if (!db.current) db.current = openDb().catch(error => { db.current = null; throw error; });
    return db.current;
  };
  useEffect(() => {
    if (!audioInstance) return;
    const update = () => setAudioState(audioInstance.currentState());
    update();
    return audioInstance.subscribeState(update);
  }, [audioInstance]);
  useEffect(() => () => { audio.current?.cancel(); }, []);
  useEffect(() => {
    let live = true;
    const storage = navigator.storage;
    if (!storage?.persisted || !storage.persist) setStorageState("浏览器不支持持久存储，本地数据可能被清除");
    else void storage.persisted().then(value => { if (live) setStorageState(value ? "已获得持久存储" : "尚未获得持久存储，本地数据可能被清除"); }).catch(() => { if (live) setStorageState("无法检查持久存储，本地数据可能被清除"); });
    return () => { live = false; };
  }, []);
  function navigate(next: View) {
    audio.current?.cancel(); setError(""); setView(next);
    if (next !== "training") { setDeps(null); setActive(false); }
  }
  async function start(nextConfig: Config) {
    if (starting.current || updating.current || !validateScaleDegreeConfig(nextConfig, PIANO_DEMO_MANIFEST.playableRange).ok) return;
    starting.current = true; setBusy(true); setError("");
    try {
      const engine = getAudio();
      // This is the first awaited audio operation in this direct click handler.
      await engine.resumeFromUserGesture();
      if (engine.currentState() !== "running") throw new Error("audio-context-blocked");
      const database = await getDb();
      const fingerprint = await fingerprintConfig({ ...nextConfig, ...versions, exerciseKind: "scale-degree" });
      const session = { schemaVersion: 1 as const, id: randomUUID(), exerciseKind: "scale-degree" as const, normalizedConfig: fingerprint.payload, configFingerprint: fingerprint.hash, questionCount: nextConfig.questionCount, startedAt: now(), endedAt: null };
      const sessionDb: GoldenEarDb = {
        ...database,
        async createSession(value) { await database.createSession(value); remember(nextConfig); },
      };
      setConfig(nextConfig);
      setDeps({
        audio: engine,
        db: sessionDb,
        exercise: createScaleDegreeExercise(nextConfig, PIANO_DEMO_MANIFEST.playableRange, random, randomUUID),
        now,
        session,
        questionCount: nextConfig.questionCount,
      });
      setActive(true); setView("training");
    } catch { setError("无法开始训练，请检查音频和本地存储后重试。"); }
    finally { starting.current = false; setBusy(false); }
  }
  async function diagnostic() {
    setBusy(true); setError("");
    try {
      const engine = getAudio();
      await engine.resumeFromUserGesture();
      await engine.play({ version: 1, instrumentId: "piano", assetVersion: "piano-demo-v1", events: [{ midi: 60, startMs: 0, durationMs: 900, velocity: .8 }] });
      setAudioState(engine.currentState());
    } catch { setError("诊断音播放失败，请检查音频后重试。"); }
    finally { setBusy(false); }
  }
  async function applyUpdate() {
    if (active || busy || starting.current || updating.current || !updateAvailable || !updateSW.current) return;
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
    if (!navigator.storage?.persist) { setStorageState("浏览器不支持持久存储，本地数据可能被清除"); return; }
    try { const granted = await navigator.storage.persist(); setStorageState(granted ? "已获得持久存储" : "浏览器未授予持久存储，本地数据可能被清除"); }
    catch { setStorageState("持久存储请求未成功，本地数据可能被清除"); }
  }
  useEffect(() => {
    if (view !== "stats") return;
    let live = true;
    setSummary(null);
    void (async () => {
      const database = await getDb();
      const fingerprint = await fingerprintConfig({ ...config, ...versions, exerciseKind: "scale-degree" });
      const attempts = await database.listAttempts(fingerprint.hash);
      if (live) setSummary(summarizeFingerprint(attempts));
    })().catch(() => { if (live) setError("无法读取已保存记录，请重试。"); });
    return () => { live = false; };
    // getDb is an app-local lazy boundary backed by a ref, not view state.
  }, [view, config]);
  return <div className="app-shell"><header className="brand"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M34 68 C13 39 28 15 52 15 C78 15 85 39 67 56 C57 66 66 81 48 85 C40 88 34 81 34 75 M39 45 C35 27 62 25 63 43 C64 53 48 50 47 63"/></svg><span>金耳朵</span></header><main>
    {view === "home" && <HomeScreen onConfigure={() => { setConfig(readConfig()); navigate("config"); }}/ >}
    {view === "config" && <><button className="back" disabled={busy} onClick={() => navigate("home")}>← 返回</button><ScaleDegreeConfig initialConfig={config} busy={busy} onStart={next => { void start(next); }}/></>}
    {view === "training" && deps && <SessionView deps={deps} onHome={() => navigate("home")} onComplete={() => setActive(false)}/>}
    {view === "stats" && <MinimumStats summary={summary}/>}
    {view === "settings" && <SettingsScreen audioState={audioState} storageState={storageState} busy={busy} onDiagnostic={() => { void diagnostic(); }} onPersist={() => { void requestPersistence(); }}/>}
    {updateAvailable && !active && <div className="update-prompt">
      <p role="status" aria-live="polite">{updateRequested ? "正在更新，请稍候…" : "有新版本可用"}</p>
      <button disabled={busy} onClick={() => { void applyUpdate(); }}>刷新以更新</button>
    </div>}
    {error && <p role="alert" className="error">{error}</p>}
  </main><nav className="bottom-nav" aria-label="主导航">{([["home","训练"],["stats","统计"],["settings","设置"]] as const).map(([target,label]) => <button key={target} disabled={active || busy} aria-current={(target === "home" ? ["home","config","training"].includes(view) : view === target) ? "page" : undefined} onClick={() => navigate(target)}>{label}</button>)}</nav></div>;
}
