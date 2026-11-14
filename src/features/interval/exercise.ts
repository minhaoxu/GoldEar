import type { MidiRange } from "../../domain/music";
import type { TrainingExercise } from "../../session/exercise";
import type { QuestionV1, SessionV1 } from "../../session/types";

import { buildIntervalFeedback } from "./feedback";
import {
  INTERVAL_LABELS,
  IntervalGenerator,
  type IntervalConfig,
  type IntervalQuestion,
} from "./model";

function snapshot(question: IntervalQuestion, session: SessionV1): QuestionV1 {
  return {
    schemaVersion: 1,
    id: question.id,
    exerciseKind: "interval",
    generatorVersion: session.normalizedConfig.generatorVersion,
    configFingerprintPayload: session.normalizedConfig,
    cuePlan: null,
    promptPlan: question.promptPlan,
    correctAnswer: question.correctAnswer,
    musicMetadata: {
      form: question.form,
      firstMidi: question.firstMidi,
      secondMidi: question.secondMidi,
      questionRange: [question.questionRange.minMidi, question.questionRange.maxMidi],
    },
  };
}

function restore(question: QuestionV1): IntervalQuestion {
  const questionRange = question.musicMetadata.questionRange as readonly number[];
  return {
    id: question.id,
    correctAnswer: question.correctAnswer as IntervalQuestion["correctAnswer"],
    form: question.musicMetadata.form as IntervalQuestion["form"],
    firstMidi: question.musicMetadata.firstMidi as number,
    secondMidi: question.musicMetadata.secondMidi as number,
    questionRange: {
      minMidi: questionRange[0] as number,
      maxMidi: questionRange[1] as number,
    },
    cuePlan: null,
    promptPlan: question.promptPlan,
  };
}

export function createIntervalExercise(
  config: IntervalConfig,
  playableRange: MidiRange,
  rng: () => number,
  id: () => string,
): TrainingExercise {
  const generator = new IntervalGenerator(config, playableRange, rng, id);
  const answerOptions = config.candidateSet.map((intervalId) => ({
    value: intervalId,
    label: INTERVAL_LABELS[intervalId],
  }));
  const validAnswers = new Set<string>(answerOptions.map((option) => option.value));

  return {
    kind: "interval",
    title: "音程",
    awaitingAnswerText: "请选择你听到的音程",
    promptReplayLabel: "重播整道音程",
    answerOptions,
    answerLabel: (answer) => INTERVAL_LABELS[answer as keyof typeof INTERVAL_LABELS] ?? answer,
    nextQuestion: (session) => snapshot(generator.next(), session),
    buildFeedback: (question, selected) => {
      if (!validAnswers.has(selected)) throw new Error("invalid-answer");
      return buildIntervalFeedback(
        restore(question),
        selected as IntervalQuestion["correctAnswer"],
        playableRange,
      );
    },
  };
}
