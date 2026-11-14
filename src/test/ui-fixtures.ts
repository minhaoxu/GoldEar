import { vi, type Mock } from "vitest";
import type { FeedbackPlanV1 } from "../audio/types";
import { INTERVAL_LABELS, type IntervalConfig } from "../features/interval/model";
import type { ScaleDegreeConfig } from "../features/scale-degree/model";
import type { TrainingExercise } from "../session/exercise";
import { createTrainingState, trainingReducer, type TrainingState } from "../session/reducer";
import type { AttemptV1, SessionV1, QuestionV1 } from "../session/types";
import { normalizeFingerprintPayload } from "../statistics/fingerprint";
export const validConfig: ScaleDegreeConfig = { tonicPitchClass: 0, candidateSet: [1,2,3,4,5,6,7], hintKind: "tonic", questionRange: {minMidi:48,maxMidi:84}, instrumentId:"piano", assetVersion:"piano-demo-v1", questionCount:10 };
export const sessionData: SessionV1 = { schemaVersion:1,id:"s",exerciseKind:"scale-degree",normalizedConfig:normalizeFingerprintPayload({...validConfig,exerciseKind:"scale-degree",generatorVersion:"scale-degree-v1",scoringVersion:"scoring-v1"}),configFingerprint:"hash",startedAt:1,endedAt:null };
export const question: QuestionV1 = {schemaVersion:1,id:"q",exerciseKind:"scale-degree",generatorVersion:"scale-degree-v1",configFingerprintPayload:sessionData.normalizedConfig,cuePlan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},promptPlan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},correctAnswer:"1",musicMetadata:{}};
export const validIntervalConfig: IntervalConfig = { candidateSet:["P1","m3","P5"], forms:["melodicAscending"], questionRange:{minMidi:48,maxMidi:84}, instrumentId:"piano", assetVersion:"piano-demo-v1", questionCount:10 };
export const intervalSessionData: SessionV1 = { schemaVersion:1,id:"interval-s",exerciseKind:"interval",normalizedConfig:normalizeFingerprintPayload({...validIntervalConfig,exerciseKind:"interval"}),configFingerprint:"interval-hash",startedAt:1,endedAt:null };
export const intervalQuestion: QuestionV1 = {schemaVersion:1,id:"interval-q",exerciseKind:"interval",generatorVersion:"interval-v1",configFingerprintPayload:intervalSessionData.normalizedConfig,cuePlan:null,promptPlan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},correctAnswer:"P1",musicMetadata:{form:"melodicAscending",firstMidi:60,secondMidi:60,questionRange:[48,84]}};
export const scaleDegreeExerciseFixture: TrainingExercise = {
  kind:"scale-degree",title:"调内音级",awaitingAnswerText:"请选择你听到的音级",promptReplayLabel:"重播目标音",
  answerOptions:validConfig.candidateSet.map(degree=>({value:String(degree),label:`${degree}级`})),
  answerLabel:answer=>`${answer}级`,nextQuestion:()=>question,buildFeedback:()=>[],
};
export const intervalExerciseFixture: TrainingExercise = {
  kind:"interval",title:"音程",awaitingAnswerText:"请选择你听到的音程",promptReplayLabel:"重播整道音程",
  answerOptions:validIntervalConfig.candidateSet.map(intervalId=>({value:intervalId,label:INTERVAL_LABELS[intervalId]})),
  answerLabel:answer=>INTERVAL_LABELS[answer as keyof typeof INTERVAL_LABELS] ?? answer,
  nextQuestion:()=>intervalQuestion,
  buildFeedback:()=>[],
};
export function trainingSessionFixture(overrides: Partial<SessionV1> = {}): SessionV1 {
  return { ...sessionData, questionCount: 10, endedAt: 1, ...overrides };
}
export function trainingAttemptsFixture(input: Readonly<{
  sessionId: string;
  count: number;
  correct: number;
  exerciseKind?: SessionV1["exerciseKind"];
}>): AttemptV1[] {
  const exerciseKind = input.exerciseKind ?? "scale-degree";
  return Array.from({ length: input.count }, (_, index) => ({
    schemaVersion: 1,
    id: `${input.sessionId}:attempt:${index}`,
    sessionId: input.sessionId,
    configFingerprint: `${input.sessionId}:fingerprint`,
    question: {
      ...question,
      id: `${input.sessionId}:question:${index}`,
      exerciseKind,
      correctAnswer: "answer",
    },
    inclusion: "included",
    excludedReason: null,
    userAnswer: index < input.correct ? "answer" : "wrong",
    isCorrect: index < input.correct,
    responseMs: 500,
    cueReplayCount: 0,
    promptReplayCount: 0,
    answeredAt: 100 + index,
    feedbackPlans: [],
  }));
}
export function controlledSession(phase: TrainingState["phase"]): { state: TrainingState; start: Mock; answer: Mock; replayCue: Mock; replayPrompt: Mock; next: Mock; resumeAudioFromUserGesture: Mock; retryPersistence: Mock; exit: Mock } {
  let state = trainingReducer(createTrainingState(sessionData,10), {type:"QUESTION_READY",question});
  state = trainingReducer(state,{type:"PLAYBACK_COMPLETED",now:1});
  state = trainingReducer(state,{type:"ANSWER",answer:"2",now:2,feedbackPlans:[{kind:"selected-answer",plan:question.promptPlan},{kind:"correct-answer",plan:question.promptPlan},{kind:"alternating",plan:question.promptPlan},{kind:"reference-and-correct",plan:question.promptPlan}]});
  return {state:{...state,phase,includedCount:phase==="feedback" ? 1 : 0},start:vi.fn().mockResolvedValue(undefined),answer:vi.fn().mockResolvedValue(undefined),replayCue:vi.fn().mockResolvedValue(undefined),replayPrompt:vi.fn().mockResolvedValue(undefined),next:vi.fn().mockResolvedValue(undefined),resumeAudioFromUserGesture:vi.fn().mockResolvedValue(undefined),retryPersistence:vi.fn().mockResolvedValue(undefined),exit:vi.fn().mockResolvedValue(undefined)};
}
export function controlledIntervalSession(phase: TrainingState["phase"], feedbackPlans: readonly FeedbackPlanV1[] = []): ReturnType<typeof controlledSession> {
  let state = trainingReducer(createTrainingState(intervalSessionData,10), {type:"QUESTION_READY",question:intervalQuestion});
  state = trainingReducer(state,{type:"PLAYBACK_COMPLETED",now:1});
  if (phase === "feedback" || phase === "persisting" || phase === "persistence-blocked") {
    state = trainingReducer(state,{type:"ANSWER",answer:"m3",now:2,feedbackPlans});
  }
  return {state:{...state,phase,includedCount:phase==="feedback" ? 1 : 0},start:vi.fn().mockResolvedValue(undefined),answer:vi.fn().mockResolvedValue(undefined),replayCue:vi.fn().mockResolvedValue(undefined),replayPrompt:vi.fn().mockResolvedValue(undefined),next:vi.fn().mockResolvedValue(undefined),resumeAudioFromUserGesture:vi.fn().mockResolvedValue(undefined),retryPersistence:vi.fn().mockResolvedValue(undefined),exit:vi.fn().mockResolvedValue(undefined)};
}
