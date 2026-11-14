import type { FeedbackPlanV1 } from "../audio/types";

import type { ExerciseKind, QuestionV1, SessionV1 } from "./types";

export type AnswerOption = Readonly<{
  value: string;
  label: string;
}>;

export type TrainingExercise = Readonly<{
  kind: ExerciseKind;
  title: string;
  awaitingAnswerText: string;
  promptReplayLabel: string;
  answerOptions: readonly AnswerOption[];
  answerLabel: (answer: string) => string;
  nextQuestion: (session: SessionV1) => QuestionV1;
  buildFeedback: (question: QuestionV1, selected: string) => readonly FeedbackPlanV1[];
}>;
