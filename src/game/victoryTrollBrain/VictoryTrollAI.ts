import { soundEngine } from '../audio';
import type { VictoryAnimationStyle, VictoryCharacterReaction, VoiceLanguageMode } from '../types';
import {
  BengaliSpeechGenerator,
  type SpeechEngineState,
} from './BengaliSpeechGenerator';
import {
  CharacterEmotionController,
  type CharacterEmotionFrame,
} from './CharacterEmotionController';
import { ConversationMemory } from './ConversationMemory';
import {
  GameContextAnalyzer,
  type AnalyzedVictoryContext,
  type VictoryContextInput,
} from './GameContextAnalyzer';
import {
  MessageGenerationEngine,
  type GeneratedTrollMessage,
} from './MessageGenerationEngine';
import { RepetitionDetector } from './RepetitionDetector';
import { VoiceAnimationSynchronizer } from './VoiceAnimationSynchronizer';

export interface VictoryAISessionSnapshot {
  status: 'thinking' | 'ready';
  analysis: AnalyzedVictoryContext;
  generated: GeneratedTrollMessage | null;
  speech: SpeechEngineState;
  muted: boolean;
}

/**
 * VictoryTrollAI:
 * Dedicated AI Companion Brain exclusively for post-victory commentary and voice playback.
 * Strict isolation from Home Character AI and Devil Brain X.3 gameplay trap systems.
 */
export class VictoryTrollAI {
  readonly contextAnalyzer = new GameContextAnalyzer();
  readonly memory = new ConversationMemory();
  readonly repetitionDetector = new RepetitionDetector();
  readonly messageEngine = new MessageGenerationEngine(this.memory, this.repetitionDetector);
  readonly speechGenerator = new BengaliSpeechGenerator();
  readonly emotionController = new CharacterEmotionController();
  readonly voiceSynchronizer = new VoiceAnimationSynchronizer();

  private abortController: AbortController | null = null;
  private sessionSeq = 0;
  private sessionStartMs = 0;
  private latestSnapshot: VictoryAISessionSnapshot | null = null;
  private listeners = new Set<(snap: VictoryAISessionSnapshot) => void>();
  private lastVoiceSettings: {
    enabled: boolean;
    volume: number;
    language: VoiceLanguageMode;
  } = { enabled: true, volume: 0.85, language: 'bn' };

  constructor() {
    this.speechGenerator.subscribe((speech) => {
      if (!this.latestSnapshot) return;
      this.latestSnapshot = {
        ...this.latestSnapshot,
        speech,
        muted: this.speechGenerator.isMuted(),
      };
      this.emit();
    });
  }

  subscribe(fn: (snap: VictoryAISessionSnapshot) => void): () => void {
    this.listeners.add(fn);
    if (this.latestSnapshot) fn(this.latestSnapshot);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    if (!this.latestSnapshot) return;
    const snap = { ...this.latestSnapshot };
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    }
  }

  async beginVictorySession(opts: {
    context: VictoryContextInput;
    victoryStyle: VictoryAnimationStyle;
    voiceEnabled: boolean;
    voiceVolume: number;
    voiceLanguage: VoiceLanguageMode;
  }): Promise<VictoryAISessionSnapshot> {
    this.dispose();
    const mySeq = ++this.sessionSeq;
    this.sessionStartMs = performance.now();
    this.lastVoiceSettings = {
      enabled: opts.voiceEnabled,
      volume: opts.voiceVolume,
      language: opts.voiceLanguage,
    };

    this.emotionController.reset(opts.victoryStyle);
    this.voiceSynchronizer.reset();
    const analysis = this.contextAnalyzer.analyze(opts.context);

    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    this.latestSnapshot = {
      status: 'thinking',
      analysis,
      generated: null,
      speech: this.speechGenerator.getState(),
      muted: !opts.voiceEnabled,
    };
    this.emit();

    const generated = await this.messageEngine.generate(analysis, signal);
    if (mySeq !== this.sessionSeq) {
      return this.latestSnapshot;
    }

    this.memory.record({
      message: generated.message,
      levelId: analysis.levelId,
      humorStyle: generated.humorStyle,
      emotion: generated.emotion,
    });

    const elapsedSec = (performance.now() - this.sessionStartMs) / 1000;
    this.emotionController.setTargetEmotion(generated.emotion, elapsedSec);
    soundEngine.playCharacterReaction(generated.emotion);

    this.latestSnapshot = {
      status: 'ready',
      analysis,
      generated,
      speech: this.speechGenerator.getState(),
      muted: !opts.voiceEnabled,
    };
    this.emit();

    if (opts.voiceEnabled && opts.voiceVolume > 0.01) {
      void this.speechGenerator.speak({
        text: generated.message,
        emotion: generated.emotion,
        language: opts.voiceLanguage,
        volume: opts.voiceVolume,
        muted: false,
        fallbackAssetId: generated.suggestedVoiceAssetId,
        signal,
      });
    } else {
      this.speechGenerator.setMuted(true);
    }

    return this.latestSnapshot;
  }

  async replayVoice(): Promise<boolean> {
    const snap = this.latestSnapshot;
    if (!snap?.generated) return false;
    const elapsedSec = (performance.now() - this.sessionStartMs) / 1000;
    this.emotionController.setTargetEmotion(snap.generated.emotion, elapsedSec);
    return this.speechGenerator.replayLast({
      text: snap.generated.message,
      emotion: snap.generated.emotion,
      language: this.lastVoiceSettings.language,
      volume: Math.max(0.4, this.lastVoiceSettings.volume),
    });
  }

  toggleMute(): boolean {
    const nextMuted = !this.speechGenerator.isMuted();
    this.speechGenerator.setMuted(nextMuted);
    if (!nextMuted && this.latestSnapshot?.generated) {
      void this.replayVoice();
    }
    return nextMuted;
  }

  setVolume(vol: number): void {
    this.lastVoiceSettings.volume = vol;
    this.speechGenerator.setVolume(vol);
  }

  triggerInteractiveReaction(): VictoryCharacterReaction {
    const elapsedSec = Math.max(0, (performance.now() - this.sessionStartMs) / 1000);
    const mood = this.emotionController.triggerInteractiveTap(elapsedSec);
    if (this.speechGenerator.isPlaying()) {
      soundEngine.playMascotTap();
    } else {
      soundEngine.playCharacterReaction(mood);
    }
    return mood;
  }

  sampleAnimationFrame(dt: number, elapsedSec: number): {
    emotionFrame: CharacterEmotionFrame;
    mouthOpen: number;
  } {
    const isThinking = this.latestSnapshot?.status === 'thinking';
    const isSpeaking = this.speechGenerator.isPlaying();
    const mouthOpen = this.voiceSynchronizer.tick(dt, this.speechGenerator);
    const emotionFrame = this.emotionController.computeFrame({
      elapsedSec,
      isThinking,
      isSpeaking,
    });
    return { emotionFrame, mouthOpen };
  }

  dispose(): void {
    this.sessionSeq += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.speechGenerator.stop();
    this.voiceSynchronizer.reset();
    this.latestSnapshot = null;
  }
}

export const victoryTrollAI = new VictoryTrollAI();
