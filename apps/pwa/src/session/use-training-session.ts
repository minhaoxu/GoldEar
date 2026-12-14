import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  createTrainingSessionController,
  type LifecyclePort,
  type QuestionCount,
  type SessionV1,
  type TrainingExercise,
  type TrainingSessionController,
} from "@goldear/core";

import type { AudioEngine } from "../audio/audio-engine";
import type { GoldenEarDb } from "../storage/db";

export type TrainingSessionDependencies = Readonly<{
  audio: AudioEngine;
  db: GoldenEarDb;
  exercise: TrainingExercise;
  now: () => number;
  session: SessionV1;
  questionCount: QuestionCount;
}>;

function createBrowserLifecycle(): LifecyclePort {
  return {
    isHidden: () => document.hidden,
    subscribeHidden(listener) {
      const onVisibilityChange = () => listener();
      document.addEventListener("visibilitychange", onVisibilityChange);
      return () => document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}

export function useTrainingSession(dependencies: TrainingSessionDependencies) {
  const lifecycle = useMemo(createBrowserLifecycle, []);
  const controller = useMemo(() => createTrainingSessionController({
    audio: dependencies.audio,
    repository: dependencies.db,
    lifecycle,
    exercise: dependencies.exercise,
    now: dependencies.now,
    session: dependencies.session,
    questionCount: dependencies.questionCount,
  }), [dependencies, lifecycle]);

  useEffect(() => () => controller.dispose(), [controller]);

  const subscribe = useCallback(
    (listener: () => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback(() => controller.getState(), [controller]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => bindController(controller, state), [controller, state]);
}

function bindController(
  controller: TrainingSessionController,
  state: ReturnType<TrainingSessionController["getState"]>,
) {
  return {
    state,
    start: () => controller.start(),
    answer: (selected: string) => controller.answer(selected),
    replayCue: () => controller.replayCue(),
    replayPrompt: () => controller.replayPrompt(),
    next: () => controller.next(),
    resumeAudioFromUserGesture: () => controller.resumeAudioFromUserGesture(),
    retryPersistence: () => controller.retryPersistence(),
    exit: () => controller.exit(),
  };
}
