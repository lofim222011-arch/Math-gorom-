import type { VictoryCharacterReaction, VoiceLanguageMode } from '../types';
import {
  bengaliVoiceManager,
  type OfflineVoiceEngineUsed,
  type VoicePlaybackState,
  type VoicePlaybackStatus,
} from '../voice/BengaliVoiceManager';

export type SpeechPlaybackStatus =
  | 'idle'
  | 'generating'
  | 'playing'
  | 'ready'
  | 'muted'
  | 'unavailable';

export interface SpeechEngineState {
  status: SpeechPlaybackStatus;
  engineUsed: OfflineVoiceEngineUsed;
  isAudioVerified: boolean;
  errorMessage: string | null;
}

function mapManagerState(vmState: VoicePlaybackState): SpeechEngineState {
  if (vmState.owner && vmState.owner !== 'victory') {
    return {
      status: bengaliVoiceManager.isMuted() ? 'muted' : 'idle',
      engineUsed: 'none',
      isAudioVerified: false,
      errorMessage: null,
    };
  }

  let mappedStatus: SpeechPlaybackStatus = 'idle';
  const rawStatus: VoicePlaybackStatus = vmState.status;
  if (
    rawStatus === 'generating' ||
    rawStatus === 'playing' ||
    rawStatus === 'ready' ||
    rawStatus === 'muted' ||
    rawStatus === 'unavailable'
  ) {
    mappedStatus = rawStatus;
  }

  return {
    status: mappedStatus,
    engineUsed: vmState.engineUsed,
    isAudioVerified: vmState.isAudioVerified,
    errorMessage: vmState.errorMessage,
  };
}

/**
 * BengaliSpeechGenerator:
 * Victory Troll System adapter backed 100% by the centralized offline BengaliVoiceManager,
 * guaranteeing the exact same voice identity, bundled voice assets, and audio pipeline as the Home Screen.
 */
export class BengaliSpeechGenerator {
  private cachedText = '';
  private cachedEmotion: VictoryCharacterReaction = 'victory';
  private cachedLang: VoiceLanguageMode = 'bn';
  private cachedVolume = 0.85;
  private cachedFallbackAssetId: string | null = 'surp_whoa';

  subscribe(fn: (state: SpeechEngineState) => void): () => void {
    return bengaliVoiceManager.subscribe((vmState) => {
      fn(mapManagerState(vmState));
    });
  }

  getState(): SpeechEngineState {
    return mapManagerState(bengaliVoiceManager.getState());
  }

  setVolume(vol: number): void {
    this.cachedVolume = Math.max(0, Math.min(1, vol));
    bengaliVoiceManager.setVolume(this.cachedVolume);
  }

  setMuted(muted: boolean): void {
    bengaliVoiceManager.setMuted(muted);
  }

  isMuted(): boolean {
    return bengaliVoiceManager.isMuted();
  }

  isPlaying(): boolean {
    return bengaliVoiceManager.isPlaying('victory');
  }

  getLiveAmplitude(): { hasSignal: boolean; rms: number; elapsedSec: number; isNative: boolean } {
    return bengaliVoiceManager.getLiveAmplitude();
  }

  stop(): void {
    bengaliVoiceManager.stopByOwner('victory');
  }

  async speak(opts: {
    text: string;
    emotion: VictoryCharacterReaction;
    language: VoiceLanguageMode;
    volume: number;
    muted: boolean;
    fallbackAssetId?: string | null;
    signal?: AbortSignal;
  }): Promise<boolean> {
    this.cachedText = opts.text;
    this.cachedEmotion = opts.emotion;
    this.cachedLang = opts.language;
    this.cachedVolume = opts.volume;
    this.cachedFallbackAssetId = opts.fallbackAssetId ?? this.cachedFallbackAssetId ?? 'surp_whoa';

    return bengaliVoiceManager.speak({
      owner: 'victory',
      text: opts.text,
      fallbackAssetId: this.cachedFallbackAssetId,
      emotion: opts.emotion,
      language: opts.language,
      volume: opts.volume,
      muted: opts.muted,
      signal: opts.signal,
    });
  }

  async replayLast(opts: {
    text: string;
    emotion: VictoryCharacterReaction;
    language: VoiceLanguageMode;
    volume: number;
  }): Promise<boolean> {
    bengaliVoiceManager.setMuted(false);
    return this.speak({
      text: opts.text || this.cachedText,
      emotion: opts.emotion || this.cachedEmotion,
      language: opts.language || this.cachedLang,
      volume: opts.volume ?? this.cachedVolume,
      muted: false,
      fallbackAssetId: this.cachedFallbackAssetId,
    });
  }
}
