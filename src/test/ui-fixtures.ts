import { vi, type Mock } from "vitest";
import type { ScaleDegreeConfig } from "../features/scale-degree/model";
import { createTrainingState, trainingReducer, type TrainingState } from "../session/reducer";
import type { SessionV1, QuestionV1 } from "../session/types";
import { normalizeFingerprintPayload } from "../statistics/fingerprint";
export const validConfig: ScaleDegreeConfig = { tonicPitchClass: 0, candidateSet: [1,2,3,4,5,6,7], hintKind: "tonic", questionRange: {minMidi:48,maxMidi:84}, instrumentId:"piano", assetVersion:"piano-demo-v1", questionCount:10 };
export const sessionData: SessionV1 = { schemaVersion:1,id:"s",exerciseKind:"scale-degree",normalizedConfig:normalizeFingerprintPayload({...validConfig,exerciseKind:"scale-degree",generatorVersion:"scale-degree-v1",scoringVersion:"scoring-v1"}),configFingerprint:"hash",startedAt:1,endedAt:null };
export const question: QuestionV1 = {schemaVersion:1,id:"q",exerciseKind:"scale-degree",generatorVersion:"scale-degree-v1",configFingerprintPayload:sessionData.normalizedConfig,cuePlan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},promptPlan:{version:1,instrumentId:"piano",assetVersion:"piano-demo-v1",events:[]},correctAnswer:"1",musicMetadata:{}};
export function controlledSession(phase: TrainingState["phase"]): { state: TrainingState; start: Mock; answer: Mock; replayCue: Mock; replayPrompt: Mock; next: Mock; resumeAudioFromUserGesture: Mock; retryPersistence: Mock; exit: Mock } {
  let state = trainingReducer(createTrainingState(sessionData,10), {type:"QUESTION_READY",question});
  state = trainingReducer(state,{type:"PLAYBACK_COMPLETED",now:1});
  state = trainingReducer(state,{type:"ANSWER",answer:"2",now:2,feedbackPlans:[{kind:"selected-answer",plan:question.promptPlan},{kind:"correct-answer",plan:question.promptPlan},{kind:"alternating",plan:question.promptPlan},{kind:"reference-and-correct",plan:question.promptPlan}]});
  return {state:{...state,phase,includedCount:phase==="feedback" ? 1 : 0},start:vi.fn().mockResolvedValue(undefined),answer:vi.fn().mockResolvedValue(undefined),replayCue:vi.fn().mockResolvedValue(undefined),replayPrompt:vi.fn().mockResolvedValue(undefined),next:vi.fn().mockResolvedValue(undefined),resumeAudioFromUserGesture:vi.fn().mockResolvedValue(undefined),retryPersistence:vi.fn().mockResolvedValue(undefined),exit:vi.fn().mockResolvedValue(undefined)};
}
