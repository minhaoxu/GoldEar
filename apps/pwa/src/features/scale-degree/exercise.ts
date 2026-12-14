import type { MidiRange } from "../../domain/music";
import type { TrainingExercise } from "../../session/exercise";
import type { QuestionV1, SessionV1 } from "../../session/types";

import { buildScaleDegreeFeedback } from "./feedback";
import {
  ScaleDegreeGenerator,
  type ScaleDegreeConfig,
  type ScaleDegreeQuestion,
} from "./model";

function snapshot(question: ScaleDegreeQuestion, session: SessionV1): QuestionV1 {
  return {
    schemaVersion: 1,
    id: question.id,
    exerciseKind: "scale-degree",
    generatorVersion: session.normalizedConfig.generatorVersion,
    configFingerprintPayload: session.normalizedConfig,
    cuePlan: question.cuePlan,
    promptPlan: question.promptPlan,
    correctAnswer: String(question.correctAnswer),
    musicMetadata: {
      tonicPitchClass: question.tonicPitchClass,
      targetMidi: question.targetMidi,
      questionRange: [question.questionRange.minMidi, question.questionRange.maxMidi],
    },
  };
}

function restore(question: QuestionV1): ScaleDegreeQuestion {
  const questionRange = question.musicMetadata.questionRange as readonly number[];
  return {
    id: question.id,
    tonicPitchClass: question.musicMetadata.tonicPitchClass as number as ScaleDegreeQuestion["tonicPitchClass"],
    correctAnswer: Number(question.correctAnswer) as ScaleDegreeQuestion["correctAnswer"],
    targetMidi: question.musicMetadata.targetMidi as number,
    questionRange: {
      minMidi: questionRange[0] as number,
      maxMidi: questionRange[1] as number,
    },
    cuePlan: question.cuePlan!,
    promptPlan: question.promptPlan,
  };
}

export function createScaleDegreeExercise(
  config: ScaleDegreeConfig,
  playableRange: MidiRange,
  rng: () => number,
  id: () => string,
): TrainingExercise {
  const generator = new ScaleDegreeGenerator(config, playableRange, rng, id);
  const answerOptions = config.candidateSet.map((degree) => ({
    value: String(degree),
    label: `${degree}级`,
  }));
  const validAnswers = new Set<string>(answerOptions.map((option) => option.value));

  return {
    kind: "scale-degree",
    title: "调内音级",
    awaitingAnswerText: "请选择你听到的音级",
    promptReplayLabel: "重播目标音",
    answerOptions,
    answerLabel: (answer) => `${answer}级`,
    nextQuestion: (session) => snapshot(generator.next(), session),
    buildFeedback: (question, selected) => {
      if (!validAnswers.has(selected)) throw new Error("invalid-answer");
      return buildScaleDegreeFeedback(
        restore(question),
        Number(selected) as ScaleDegreeQuestion["correctAnswer"],
        playableRange,
      );
    },
  };
}
