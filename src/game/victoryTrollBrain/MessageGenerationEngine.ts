import { localAIBrainService } from '../offlineAI/LocalAIBrainService';
import type { VictoryCharacterReaction } from '../types';
import type { ConversationMemory, VictoryMessageLength } from './ConversationMemory';
import type { AnalyzedVictoryContext } from './GameContextAnalyzer';
import type { RepetitionDetector } from './RepetitionDetector';

export interface GeneratedTrollMessage {
  message: string;
  emotion: VictoryCharacterReaction;
  humorStyle: string;
  lengthStyle: VictoryMessageLength;
  source: 'local_ai' | 'local_dialogue_fallback';
  model: string;
  unavailableReason: string | null;
  suggestedVoiceAssetId: string;
}

/**
 * MessageGenerationEngine (X.5 Complete Offline):
 * Routes Victory Troll generation 100% through on-device LocalAIBrainService
 * with zero internet dependency, using real gameplay telemetry, sealed local memory,
 * and RepetitionDetector. Never fakes local LLM output when running dialogue fallback.
 */
export class MessageGenerationEngine {
  private memory: ConversationMemory;
  private detector: RepetitionDetector;

  constructor(memory: ConversationMemory, detector: RepetitionDetector) {
    this.memory = memory;
    this.detector = detector;
  }

  async generate(
    ctx: AnalyzedVictoryContext,
    signal?: AbortSignal
  ): Promise<GeneratedTrollMessage> {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const recentMessages = this.memory.getRecentMessages(12);
    const { humorStyle, lengthStyle } = this.memory.pickNextHumorStyle(ctx.paceAssessment);

    return localAIBrainService.generateVictoryTroll({
      ctx,
      recentMessages,
      humorStyle,
      lengthStyle,
      detector: this.detector,
    });
  }
}
