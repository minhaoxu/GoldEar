import {
  createTrainingSessionController,
  type AudioPort,
  type LifecyclePort,
  type QuestionCount,
  type SessionV1,
  type TrainingExercise,
  type TrainingRepository,
  type TrainingSessionController,
} from "../shared-generated/index.js";

export function withRememberedTrainingConfig(
  repository: TrainingRepository,
  remember: () => void,
): TrainingRepository {
  return {
    ...repository,
    async createSession(session) {
      await repository.createSession(session);
      try {
        remember();
      } catch {
        // Preferences are best effort after the durable session commit.
      }
    },
  };
}

export type TrainingRuntime = Readonly<{
  controller: TrainingSessionController;
  dispose(): void;
}>;

export function createTrainingRuntime(dependencies: Readonly<{
  audio: AudioPort;
  repository: TrainingRepository;
  lifecycle: LifecyclePort;
  exercise: TrainingExercise;
  now: () => number;
  session: SessionV1;
  questionCount: QuestionCount;
  onActiveChange(active: boolean): void;
}>): TrainingRuntime {
  const controller = createTrainingSessionController(dependencies);
  let active = true;
  dependencies.onActiveChange(true);
  const unsubscribe = controller.subscribe(() => {
    if (active && controller.getState().phase === "completed") {
      active = false;
      dependencies.onActiveChange(false);
    }
  });

  return {
    controller,
    dispose() {
      unsubscribe();
      controller.dispose();
      if (active) {
        active = false;
        dependencies.onActiveChange(false);
      }
    },
  };
}
