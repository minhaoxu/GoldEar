import {
  buildTrainingTypeStats,
  type ExerciseKind,
  type TrainingRepository,
  type TrainingTypeStats,
} from "../shared-generated/index.js";

export type StatisticsPageModel = Readonly<Record<ExerciseKind, TrainingTypeStats>>;

export async function loadStatisticsPage(repository: TrainingRepository): Promise<StatisticsPageModel> {
  const [sessions, attempts] = await Promise.all([
    repository.listSessions(),
    repository.listAttempts(),
  ]);
  return {
    "scale-degree": buildTrainingTypeStats({ exerciseKind: "scale-degree", sessions, attempts }),
    interval: buildTrainingTypeStats({ exerciseKind: "interval", sessions, attempts }),
  };
}

export async function resetStatisticsPage(repository: TrainingRepository): Promise<StatisticsPageModel> {
  await repository.resetTrainingData();
  return loadStatisticsPage(repository);
}

export function createStatisticsRequestCoordinator(repository: TrainingRepository) {
  let generation = 0;
  return {
    async load(): Promise<StatisticsPageModel | null> {
      const request = ++generation;
      try {
        const next = await loadStatisticsPage(repository);
        return request === generation ? next : null;
      } catch (error) {
        if (request !== generation) return null;
        throw error;
      }
    },
    async reset(): Promise<StatisticsPageModel | null> {
      const request = ++generation;
      try {
        const next = await resetStatisticsPage(repository);
        return request === generation ? next : null;
      } catch (error) {
        if (request !== generation) return null;
        throw error;
      }
    },
    invalidate(): void {
      generation += 1;
    },
  };
}

function completionLabel(completedAt: number): string {
  const date = new Date(completedAt);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function selectStatisticsKind(model: StatisticsPageModel, selectedKind: ExerciseKind) {
  const selected = model[selectedKind];
  const selectedTitle = selectedKind === "scale-degree" ? "调内音级" : "音程";
  const totalPointCount = model["scale-degree"].points.length + model.interval.points.length;
  return {
    selectedKind,
    selectedTitle,
    savedAttemptCount: selected.savedAttemptCount,
    emptyMessage: selected.points.length > 0
      ? ""
      : totalPointCount === 0
        ? "完成一次训练后将在这里看到趋势"
        : `最近还没有完成的${selectedTitle}训练记录`,
    points: selected.points.map((point) => ({
      ...point,
      percent: Math.round(point.score * 100),
      scoreLabel: `${point.correctCount}/${point.questionCount} · ${Math.round(point.score * 100)}%`,
      completedLabel: completionLabel(point.completedAt),
    })),
  };
}
