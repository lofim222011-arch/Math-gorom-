import type { EyeMood } from './character';
import type { HomeBehaviourId } from './homeCharacterBrain';
import {
  getDialogueById,
  getDialogueText,
  selectHomeVoiceDialogue,
  type HomeDialogueCategory,
  type HomeVoiceLine,
  type ResolvedVoiceLang,
} from './homeVoiceDialogues';
import type { VoiceLanguageMode } from './types';
import {
  bengaliVoiceManager,
  type OfflineVoiceEngineUsed,
  type VoicePlaybackState,
} from './voice/BengaliVoiceManager';

export interface HomeSpeechFrameState {
  isSpeaking: boolean;
  isGenerating: boolean;
  mouthOpen: number;
  emotion: EyeMood | null;
  text: string | null;
  lang: ResolvedVoiceLang;
}

export interface SpeakResult {
  line: HomeVoiceLine;
  text: string;
  lang: ResolvedVoiceLang;
  engineUsed: OfflineVoiceEngineUsed;
}

export interface VoiceCapabilityStatus {
  voiceId: string;
  speechModel: string;
  isAndroidDevice: boolean;
  bundledSweetReady: boolean;
  cachedClipsCount: number;
  decodedCacheCount: number;
  memoryFootprintKb: number;
  originalSweetVoiceVerified: boolean;
  isApproximateFallback: boolean;
  bnPlaybackVerified: boolean;
  enPlaybackVerified: boolean;
  voiceNotice: string | null;
  lastError: string | null;
}

type SpeechListener = (result: SpeakResult) => void;
type StatusListener = (status: VoiceCapabilityStatus) => void;

function toCapabilityStatus(vm: VoicePlaybackState): VoiceCapabilityStatus {
  return {
    voiceId: 'Puck',
    speechModel: 'sweet-voice-bn-offline',
    isAndroidDevice: vm.isAndroidDevice,
    bundledSweetReady: vm.bundledAssetsReady,
    cachedClipsCount: vm.cachedClipsCount,
    decodedCacheCount: vm.decodedCacheCount,
    memoryFootprintKb: vm.memoryFootprintKb,
    originalSweetVoiceVerified: vm.originalSweetVoiceVerified,
    isApproximateFallback: vm.isApproximateFallback,
    bnPlaybackVerified: vm.bnPlaybackVerified,
    enPlaybackVerified: vm.enPlaybackVerified,
    voiceNotice: vm.voiceNotice,
    lastError: vm.errorMessage,
  };
}

class HomeVoiceEngine {
  private homeActive = false;
  private activeEmotion: EyeMood | null = null;
  private activePoseHint: HomeBehaviourId | null = null;
  private activeText: string | null = null;
  private activeLang: ResolvedVoiceLang = 'bn';
  private pendingGreeting: {
    line: HomeVoiceLine;
    text: string;
    lang: ResolvedVoiceLang;
    assetId?: string | null;
  } | null = null;
  private lastButtonReactAt = 0;
  private testLineCursor = 0;

  private speechListeners = new Set<SpeechListener>();
  private statusListeners = new Set<StatusListener>();

  constructor() {
    bengaliVoiceManager.subscribe((vmState) => {
      if (
        vmState.owner === 'home' &&
        vmState.status === 'blocked_gesture' &&
        !this.pendingGreeting &&
        this.activeText
      ) {
        this.pendingGreeting = {
          line: {
            id: 'ai_greeting',
            category: 'greeting',
            bn: this.activeText,
            en: this.activeText,
            emotion: this.activeEmotion ?? 'excited',
            poseHint: this.activePoseHint ?? 'look_at_player',
          },
          text: this.activeText,
          lang: this.activeLang,
        };
      }
      if (vmState.status !== 'playing' && vmState.status !== 'generating') {
        if (vmState.owner !== 'victory') {
          this.activeEmotion = null;
          this.activePoseHint = null;
          this.activeText = null;
        }
      }
      this.emitStatus(toCapabilityStatus(vmState));
    });
  }

  refreshStatusSnapshot(): VoiceCapabilityStatus {
    return toCapabilityStatus(bengaliVoiceManager.refreshStatusSnapshot());
  }

  getStatus(): VoiceCapabilityStatus {
    return toCapabilityStatus(bengaliVoiceManager.getState());
  }

  subscribe(fn: SpeechListener): () => void {
    this.speechListeners.add(fn);
    return () => {
      this.speechListeners.delete(fn);
    };
  }

  subscribeStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    fn(this.getStatus());
    return () => {
      this.statusListeners.delete(fn);
    };
  }

  private emitSpeech(res: SpeakResult): void {
    for (const fn of this.speechListeners) {
      try {
        fn(res);
      } catch {
        // ignore
      }
    }
  }

  private emitStatus(snap: VoiceCapabilityStatus): void {
    for (const fn of this.statusListeners) {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    }
  }

  setConfig(opts: { enabled: boolean; language: VoiceLanguageMode; volume: number }): void {
    bengaliVoiceManager.setConfig({
      enabled: opts.enabled,
      language: opts.language,
      volume: opts.volume,
    });
  }

  getConfig(): {
    enabled: boolean;
    language: VoiceLanguageMode;
    volume: number;
    resolved: ResolvedVoiceLang;
  } {
    const cfg = bengaliVoiceManager.getConfig();
    return {
      enabled: cfg.enabled,
      language: cfg.language,
      volume: cfg.volume,
      resolved: cfg.resolved,
    };
  }

  resolveEffectiveLanguage(overrideMode?: VoiceLanguageMode): ResolvedVoiceLang {
    return bengaliVoiceManager.resolveEffectiveLanguage(overrideMode);
  }

  activate(): void {
    this.homeActive = true;
    this.pendingGreeting = null;
    bengaliVoiceManager.refreshStatusSnapshot();
    void bengaliVoiceManager.prewarmCoreAssets(this.resolveEffectiveLanguage());
  }

  deactivate(): void {
    this.homeActive = false;
    this.pendingGreeting = null;
    this.activeEmotion = null;
    this.activePoseHint = null;
    this.activeText = null;
    bengaliVoiceManager.stopByOwner('home');
  }

  isHomeActive(): boolean {
    return this.homeActive;
  }

  isSpeakingOrGenerating(): boolean {
    return bengaliVoiceManager.isBusy('home');
  }

  stopSpeech(): void {
    this.pendingGreeting = null;
    this.activeEmotion = null;
    this.activePoseHint = null;
    this.activeText = null;
    bengaliVoiceManager.stopAll();
  }

  triggerGreeting(): SpeakResult | null {
    if (!this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;

    const lang = cfg.resolved;
    const line = selectHomeVoiceDialogue('greeting');
    const text = getDialogueText(line, lang);
    return this.playLine(line, text, lang, false, true, undefined, 'home', line.id);
  }

  onFirstGestureUnlock(): SpeakResult | null {
    if (!this.homeActive) return null;
    if (this.pendingGreeting && !bengaliVoiceManager.isBusy()) {
      const pending = this.pendingGreeting;
      this.pendingGreeting = null;
      return this.playLine(
        pending.line,
        pending.text,
        pending.lang,
        false,
        false,
        undefined,
        'home',
        pending.assetId ?? pending.line.id
      );
    }
    return null;
  }

  reactToButtonTouch(kind: 'button_touch' | 'audio_toggle' = 'button_touch'): SpeakResult | null {
    if (!this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (kind === 'button_touch' && now - this.lastButtonReactAt < 2600) {
      return null;
    }
    this.lastButtonReactAt = now;
    return this.speakCategory(kind);
  }

  speakCategory(
    category: HomeDialogueCategory,
    opts?: {
      force?: boolean;
      overrideLanguage?: VoiceLanguageMode;
      allowOutsideHome?: boolean;
      onComplete?: (verified: boolean) => void;
    }
  ): SpeakResult | null {
    if (!opts?.allowOutsideHome && !this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;

    if (bengaliVoiceManager.isBusy('home') && !opts?.force) {
      if (
        category !== 'mascot_tap' &&
        category !== 'mascot_surprise' &&
        category !== 'logo_tap' &&
        category !== 'audio_toggle' &&
        category !== 'language_test'
      ) {
        return null;
      }
    }

    const lang = this.resolveEffectiveLanguage(opts?.overrideLanguage);
    const line = selectHomeVoiceDialogue(category);
    const text = getDialogueText(line, lang);

    return this.playLine(
      line,
      text,
      lang,
      opts?.allowOutsideHome ?? false,
      false,
      opts?.onComplete,
      'home',
      line.id
    );
  }

  testVoice(overrideLanguage?: VoiceLanguageMode, specificLineId?: string): SpeakResult | null {
    const lang = this.resolveEffectiveLanguage(overrideLanguage);
    const testIds = lang === 'bn' ? ['test_ready', 'test_danger', 'test_back'] : ['test_ready', 'test_danger'];
    let pickedId = specificLineId;
    if (!pickedId) {
      pickedId = testIds[this.testLineCursor % testIds.length];
      this.testLineCursor += 1;
    }
    const line = selectHomeVoiceDialogue('language_test', [pickedId]);
    const text = getDialogueText(line, lang);
    return this.playLine(line, text, lang, true, false, undefined, 'settings', line.id);
  }

  speakDialogueById(id: string, overrideLanguage?: VoiceLanguageMode): SpeakResult | null {
    if (!this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;
    const lang = this.resolveEffectiveLanguage(overrideLanguage);
    const line = getDialogueById(id) ?? selectHomeVoiceDialogue('chat_reply');
    const text = getDialogueText(line, lang);
    return this.playLine(line, text, lang, false, false, undefined, 'home', line.id);
  }

  speakConversationalReply(opts: {
    mappedLineId: string;
    displayText: string;
    lang: ResolvedVoiceLang;
    emotion?: EyeMood;
    poseHint?: HomeBehaviourId;
    onComplete?: (verified: boolean) => void;
  }): SpeakResult | null {
    if (!this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;
    const baseLine = getDialogueById(opts.mappedLineId) ?? selectHomeVoiceDialogue('chat_reply');
    const line: HomeVoiceLine = {
      ...baseLine,
      emotion: opts.emotion ?? baseLine.emotion,
      poseHint: opts.poseHint ?? baseLine.poseHint,
    };
    return this.playLine(
      line,
      opts.displayText,
      opts.lang,
      false,
      false,
      opts.onComplete,
      'home',
      opts.mappedLineId
    );
  }

  speakGeneratedLine(opts: {
    text: string;
    emotion: EyeMood;
    poseHint: HomeBehaviourId;
    lang: ResolvedVoiceLang;
    assetId?: string | null;
    fallbackAssetId?: string | null;
    category?: HomeDialogueCategory;
    isAutoGreeting?: boolean;
    onComplete?: (verified: boolean) => void;
  }): SpeakResult | null {
    if (!this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;

    const syntheticLine: HomeVoiceLine = {
      id: opts.assetId || `offline_${Date.now()}`,
      category: opts.category ?? 'chat_reply',
      bn: opts.text,
      en: opts.text,
      emotion: opts.emotion,
      poseHint: opts.poseHint,
    };
    return this.playLine(
      syntheticLine,
      opts.text,
      opts.lang,
      false,
      opts.isAutoGreeting ?? false,
      opts.onComplete,
      'home',
      opts.assetId ?? undefined,
      opts.fallbackAssetId ?? undefined
    );
  }

  private playLine(
    line: HomeVoiceLine,
    text: string,
    lang: ResolvedVoiceLang,
    bypassHomeCheck = false,
    isAutoGreeting = false,
    onComplete?: (verified: boolean) => void,
    owner: 'home' | 'settings' = 'home',
    assetId?: string | null,
    fallbackAssetId?: string | null
  ): SpeakResult | null {
    if (!bypassHomeCheck && !this.homeActive) return null;
    const cfg = this.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;

    this.pendingGreeting = null;
    this.activeEmotion = line.emotion;
    this.activePoseHint = line.poseHint;
    this.activeText = text;
    this.activeLang = lang;

    void bengaliVoiceManager.speak({
      owner,
      text,
      assetId: assetId ?? null,
      fallbackAssetId: fallbackAssetId ?? assetId ?? 'core_ki_khobor',
      emotion: line.emotion,
      language: lang,
      volume: cfg.volume,
      muted: false,
      isAutoGreeting,
      onEnd: onComplete,
    });

    const result: SpeakResult = {
      line,
      text,
      lang,
      engineUsed: 'bundled_prerecorded_sweet',
    };
    this.emitSpeech(result);
    return result;
  }

  tickSpeech(dt: number): HomeSpeechFrameState {
    const vmState = bengaliVoiceManager.getState();
    const isHomeOwned = vmState.owner === 'home' || vmState.owner === 'settings';
    const isSpeaking = isHomeOwned && vmState.status === 'playing';
    const isGenerating = isHomeOwned && vmState.status === 'generating';
    const mouthOpen = bengaliVoiceManager.tickMouthOpen(dt, vmState.owner ?? undefined);

    return {
      isSpeaking,
      isGenerating,
      mouthOpen,
      emotion: isSpeaking || isGenerating ? this.activeEmotion ?? vmState.activeEmotion : null,
      text: isSpeaking || isGenerating ? this.activeText ?? vmState.activeText : null,
      lang: this.activeLang,
    };
  }
}

export const homeVoiceEngine = new HomeVoiceEngine();
