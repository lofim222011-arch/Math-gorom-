import { soundEngine } from './audio';
import type { EyeMood } from './character';
import type { HomeBehaviourId } from './homeCharacterBrain';
import {
  getDialogueAudioUrl,
  getDialogueById,
  getDialogueText,
  selectHomeVoiceDialogue,
  type HomeDialogueCategory,
  type HomeVoiceLine,
  type ResolvedVoiceLang,
} from './homeVoiceDialogues';
import type { VoiceLanguageMode } from './types';

export interface HomeSpeechFrameState {
  isSpeaking: boolean;
  mouthOpen: number; // 0..1 driven by live audio waveform / cadence
  emotion: EyeMood | null;
  text: string | null;
  lang: ResolvedVoiceLang;
}

export interface SpeakResult {
  line: HomeVoiceLine;
  text: string;
  lang: ResolvedVoiceLang;
  engineUsed: 'bundled_audio' | 'native_tts';
}

export interface VoiceCapabilityStatus {
  isAndroidDevice: boolean;
  bundledBnReady: boolean;
  bundledEnReady: boolean;
  deviceTtsBnInstalled: boolean;
  deviceTtsEnInstalled: boolean;
  deviceBnVoiceName: string | null;
  bnPlaybackVerified: boolean;
  enPlaybackVerified: boolean;
  lastError: string | null;
}

type SpeechListener = (result: SpeakResult) => void;
type StatusListener = (status: VoiceCapabilityStatus) => void;

const MAX_CACHED_BUFFERS = 8;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function scoreNativeVoice(voice: SpeechSynthesisVoice, targetLang: ResolvedVoiceLang): number {
  const lang = (voice.lang || '').toLowerCase();
  const name = (voice.name || '').toLowerCase();

  if (
    name.includes('espeak') ||
    name.includes('mbrola') ||
    name.includes('festival') ||
    name.includes('zarvox') ||
    name.includes('fred') ||
    name.includes('albert')
  ) {
    return -1000;
  }

  // Strictly avoid feminine TTS voices for our young male character
  const isLikelyFemale =
    name.includes('female') ||
    name.includes('woman') ||
    name.includes('nabanita') ||
    name.includes('tanishaa') ||
    name.includes('kalpana') ||
    name.includes('heera') ||
    name.includes('bnf') ||
    name.includes('aria') ||
    name.includes('jenny') ||
    name.includes('samantha') ||
    name.includes('zira') ||
    name.includes('victoria');

  if (targetLang === 'bn') {
    if (!lang.startsWith('bn') && !name.includes('bengali') && !name.includes('bangla')) {
      return -1000;
    }
    if (isLikelyFemale) {
      return -500;
    }
    let score = 20;
    if (lang.includes('bn-bd') || lang === 'bn_bd') score += 55;
    else if (lang.includes('bn-in') || lang === 'bn_in') score += 25;
    if (
      name.includes('pradeep') ||
      name.includes('bashkar') ||
      name.includes('bnm') ||
      name.includes('male') ||
      name.includes('man')
    ) {
      score += 65;
    }
    if (name.includes('natural') || name.includes('online')) score += 45;
    if (name.includes('google')) score += 30;
    return score;
  }

  if (!lang.startsWith('en')) return -1000;
  if (isLikelyFemale) return -500;
  let score = 16;
  if (lang === 'en-us' || lang === 'en_us') score += 30;
  else if (lang === 'en-gb' || lang === 'en_gb') score += 26;
  if (name.includes('natural') || name.includes('online')) score += 50;
  if (name.includes('google')) score += 36;
  if (
    name.includes('andrew') ||
    name.includes('guy') ||
    name.includes('brian') ||
    name.includes('christopher') ||
    name.includes('daniel') ||
    name.includes('ryan') ||
    name.includes('male')
  ) {
    score += 55;
  }
  return score;
}

class HomeVoiceEngine {
  private homeActive = false;
  private enabled = true;
  private languageMode: VoiceLanguageMode = 'bn';
  private volume = 0.85;

  private voices: SpeechSynthesisVoice[] = [];
  private voicesLoaded = false;

  // Lightweight LRU audio buffer cache (released cleanly on gameplay start)
  private bufferCache = new Map<string, AudioBuffer>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private activeGainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;

  // Single-channel speech state
  private speakSeq = 0;
  private isSpeaking = false;
  private speechElapsed = 0;
  private expectedDuration = 2.0;
  private mouthOpen = 0;
  private activeEmotion: EyeMood | null = null;
  private activePoseHint: HomeBehaviourId | null = null;
  private activeText: string | null = null;
  private activeLang: ResolvedVoiceLang = 'bn';
  private hasLiveAnalyserSignal = false;

  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingGreeting = false;
  private lastButtonReactAt = 0;
  private testLineCursor = 0;

  private status: VoiceCapabilityStatus = {
    isAndroidDevice:
      typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || ''),
    bundledBnReady: false,
    bundledEnReady: false,
    deviceTtsBnInstalled: false,
    deviceTtsEnInstalled: false,
    deviceBnVoiceName: null,
    bnPlaybackVerified: false,
    enPlaybackVerified: false,
    lastError: null,
  };

  private speechListeners = new Set<SpeechListener>();
  private statusListeners = new Set<StatusListener>();

  constructor() {
    this.initCapabilities();
  }

  private initCapabilities(): void {
    this.refreshDeviceVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshDeviceVoices();
        });
      } catch {
        // ignore
      }
    }
    this.probeBundledAssets();
  }

  private probeBundledAssets(): void {
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    void fetch(getDialogueAudioUrl('test_ready', 'bn'), { method: 'HEAD' })
      .then((res) => {
        if (res.ok) {
          this.status.bundledBnReady = true;
          this.emitStatus();
        }
      })
      .catch(() => {});
    void fetch(getDialogueAudioUrl('test_ready', 'en'), { method: 'HEAD' })
      .then((res) => {
        if (res.ok) {
          this.status.bundledEnReady = true;
          this.emitStatus();
        }
      })
      .catch(() => {});
  }

  refreshDeviceVoices(): VoiceCapabilityStatus {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) {
          this.voices = list;
          this.voicesLoaded = true;
        }
      } catch {
        // ignore
      }
    }
    const bnVoice = this.pickBestNativeVoice('bn');
    const enVoice = this.pickBestNativeVoice('en');
    this.status.deviceTtsBnInstalled = bnVoice !== null;
    this.status.deviceTtsEnInstalled = enVoice !== null;
    this.status.deviceBnVoiceName = bnVoice ? `${bnVoice.name} (${bnVoice.lang})` : null;
    this.emitStatus();
    return this.getStatus();
  }

  getStatus(): VoiceCapabilityStatus {
    return { ...this.status };
  }

  subscribe(fn: SpeechListener): () => void {
    this.speechListeners.add(fn);
    return () => {
      this.speechListeners.delete(fn);
    };
  }

  subscribeStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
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

  private emitStatus(): void {
    const snap = this.getStatus();
    for (const fn of this.statusListeners) {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    }
  }

  setConfig(opts: { enabled: boolean; language: VoiceLanguageMode; volume: number }): void {
    const prevLang = this.resolveEffectiveLanguage();
    this.enabled = opts.enabled;
    this.languageMode = opts.language;
    this.volume = clamp(opts.volume, 0, 1);

    if (this.activeGainNode) {
      try {
        this.activeGainNode.gain.value = this.volume;
      } catch {
        // ignore
      }
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.volume = this.volume;
    }

    if (!this.enabled || this.volume <= 0.01) {
      this.stopSpeech();
      return;
    }

    const nextLang = this.resolveEffectiveLanguage();
    if (prevLang !== nextLang && this.isSpeaking) {
      this.stopSpeech();
    }
  }

  getConfig(): {
    enabled: boolean;
    language: VoiceLanguageMode;
    volume: number;
    resolved: ResolvedVoiceLang;
  } {
    return {
      enabled: this.enabled,
      language: this.languageMode,
      volume: this.volume,
      resolved: this.resolveEffectiveLanguage(),
    };
  }

  resolveEffectiveLanguage(overrideMode?: VoiceLanguageMode): ResolvedVoiceLang {
    const mode = overrideMode ?? this.languageMode;
    if (mode === 'bn') return 'bn';
    if (mode === 'en') return 'en';

    // Auto mode defaults to Bangladeshi Bengali (bn-BD) unless device explicitly prefers English
    if (typeof navigator !== 'undefined') {
      const locales = [
        ...(Array.isArray(navigator.languages) ? navigator.languages : []),
        navigator.language || '',
      ]
        .map((l) => l.toLowerCase())
        .filter(Boolean);
      if (locales[0]?.startsWith('bn')) return 'bn';
      if (locales[0]?.startsWith('en')) return 'en';
    }
    return 'bn';
  }

  private pickBestNativeVoice(lang: ResolvedVoiceLang): SpeechSynthesisVoice | null {
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -50;
    for (const v of this.voices) {
      const s = scoreNativeVoice(v, lang);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  }

  activate(): void {
    this.homeActive = true;
    this.pendingGreeting = false;
    this.refreshDeviceVoices();
  }

  /**
   * Strict Gameplay Separation:
   * Immediately halts Home Screen dialogue, cancels active audio/TTS,
   * clears decoded audio buffers to free memory for gameplay, and restores music.
   */
  deactivate(): void {
    this.homeActive = false;
    this.pendingGreeting = false;
    this.stopSpeech();
    this.bufferCache.clear();
  }

  isHomeActive(): boolean {
    return this.homeActive;
  }

  stopSpeech(): void {
    this.speakSeq += 1;
    this.isSpeaking = false;
    this.mouthOpen = 0;
    this.hasLiveAnalyserSignal = false;
    this.activeEmotion = null;
    this.activePoseHint = null;
    this.activeText = null;

    if (this.fallbackTimer !== null) {
      globalThis.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }

    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }

    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.onended = null;
        this.activeHtmlAudio.onerror = null;
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.src = '';
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }

    if (this.activeGainNode) {
      try {
        this.activeGainNode.disconnect();
      } catch {
        // ignore
      }
      this.activeGainNode = null;
    }

    soundEngine.setVoiceDucking(false);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  triggerGreeting(): SpeakResult | null {
    if (!this.homeActive || !this.enabled || this.volume <= 0.01) return null;
    const lang = this.resolveEffectiveLanguage();
    const line = selectHomeVoiceDialogue('greeting');
    const text = getDialogueText(line, lang);
    const res = this.playLine(line, text, lang, false, true);
    if (!res) {
      this.pendingGreeting = true;
    }
    return res;
  }

  onFirstGestureUnlock(): SpeakResult | null {
    if (!this.homeActive) return null;
    if (this.pendingGreeting && !this.isSpeaking) {
      this.pendingGreeting = false;
      const lang = this.resolveEffectiveLanguage();
      const line = selectHomeVoiceDialogue('greeting');
      const text = getDialogueText(line, lang);
      return this.playLine(line, text, lang, false, false);
    }
    return null;
  }

  reactToButtonTouch(kind: 'button_touch' | 'audio_toggle' = 'button_touch'): SpeakResult | null {
    if (!this.homeActive || !this.enabled || this.volume <= 0.01) return null;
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
    }
  ): SpeakResult | null {
    if (!opts?.allowOutsideHome && !this.homeActive) return null;
    if (!this.enabled || this.volume <= 0.01) return null;

    if (this.isSpeaking && !opts?.force) {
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

    return this.playLine(line, text, lang, opts?.allowOutsideHome ?? false);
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
    return this.playLine(line, text, lang, true, false);
  }

  speakDialogueById(id: string, overrideLanguage?: VoiceLanguageMode): SpeakResult | null {
    if (!this.homeActive || !this.enabled || this.volume <= 0.01) return null;
    const lang = this.resolveEffectiveLanguage(overrideLanguage);
    const line = getDialogueById(id) ?? selectHomeVoiceDialogue('chat_reply');
    const text = getDialogueText(line, lang);
    return this.playLine(line, text, lang, false, false);
  }

  speakConversationalReply(opts: {
    mappedLineId: string;
    displayText: string;
    lang: ResolvedVoiceLang;
  }): SpeakResult | null {
    if (!this.homeActive || !this.enabled || this.volume <= 0.01) return null;
    const line = getDialogueById(opts.mappedLineId) ?? selectHomeVoiceDialogue('chat_reply');
    return this.playLine(line, opts.displayText, opts.lang, false, false);
  }

  private playLine(
    line: HomeVoiceLine,
    text: string,
    lang: ResolvedVoiceLang,
    bypassHomeCheck = false,
    isAutoGreeting = false
  ): SpeakResult | null {
    if (!bypassHomeCheck && !this.homeActive) return null;
    if (!this.enabled || this.volume <= 0.01) return null;

    this.stopSpeech();
    const mySeq = this.speakSeq;

    const cleanSpeechText = text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    const wordCount = Math.max(2, cleanSpeechText.split(/\s+/).length);
    const estimatedDur = clamp(wordCount * 0.42 + 0.65, 1.5, 4.8);

    this.isSpeaking = true;
    this.speechElapsed = 0;
    this.expectedDuration = estimatedDur;
    this.activeEmotion = line.emotion;
    this.activePoseHint = line.poseHint;
    this.activeText = text;
    this.activeLang = lang;
    this.pendingGreeting = false;
    this.status.lastError = null;

    soundEngine.setVoiceDucking(true);

    // Priority 1: Play real bundled MP3 studio voice recording (Bangladeshi Bengali / English)
    const audioUrl = getDialogueAudioUrl(line.id, lang);
    const canPlayBrowserAudio = typeof window !== 'undefined' && typeof fetch === 'function';

    if (canPlayBrowserAudio) {
      void this.playBundledAudioAsset(audioUrl, line, cleanSpeechText, lang, mySeq, isAutoGreeting);
    } else {
      this.fallbackTimer = globalThis.setTimeout(() => {
        if (mySeq === this.speakSeq) {
          this.finishSpeech(mySeq, false);
        }
      }, Math.round(estimatedDur * 1000));
    }

    const result: SpeakResult = {
      line,
      text,
      lang,
      engineUsed: 'bundled_audio',
    };
    this.emitSpeech(result);
    return result;
  }

  private async playBundledAudioAsset(
    url: string,
    line: HomeVoiceLine,
    cleanText: string,
    lang: ResolvedVoiceLang,
    mySeq: number,
    isAutoGreeting: boolean
  ): Promise<void> {
    const ctx = soundEngine.getSharedAudioContext();

    if (ctx && ctx.state === 'suspended' && !isAutoGreeting) {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume rejection if not inside an active user gesture
      }
    }

    if (mySeq !== this.speakSeq) return;

    // Try Web Audio decoded buffer path first for crisp processing + live AnalyserNode lip-sync
    if (ctx && ctx.state === 'running') {
      try {
        const key = `${lang}:${line.id}`;
        let audioBuffer = this.bufferCache.get(key);
        if (!audioBuffer) {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const arrayBuf = await res.arrayBuffer();
          if (mySeq !== this.speakSeq) return;
          audioBuffer = await ctx.decodeAudioData(arrayBuf);
          if (mySeq !== this.speakSeq) return;
          if (this.bufferCache.size >= MAX_CACHED_BUFFERS) {
            const oldestKey = this.bufferCache.keys().next().value;
            if (oldestKey) this.bufferCache.delete(oldestKey);
          }
          this.bufferCache.set(key, audioBuffer);
        }

        if (mySeq !== this.speakSeq) return;

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;

        // Subtle presence boost & warm clarity without distortion
        const presenceFilter = ctx.createBiquadFilter();
        presenceFilter.type = 'peaking';
        presenceFilter.frequency.value = 2500;
        presenceFilter.Q.value = 1.1;
        presenceFilter.gain.value = 2.0;

        const gainNode = ctx.createGain();
        gainNode.gain.value = clamp(this.volume, 0, 1);

        if (!this.analyser || this.analyser.context !== ctx) {
          this.analyser = ctx.createAnalyser();
          this.analyser.fftSize = 256;
          this.analyserData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
        }

        source.connect(presenceFilter);
        presenceFilter.connect(gainNode);
        gainNode.connect(this.analyser);
        this.analyser.connect(ctx.destination);

        this.activeSource = source;
        this.activeGainNode = gainNode;
        this.hasLiveAnalyserSignal = true;
        this.expectedDuration = audioBuffer.duration;

        if (lang === 'bn') this.status.bundledBnReady = true;
        else this.status.bundledEnReady = true;
        this.emitStatus();

        source.onended = () => {
          if (mySeq !== this.speakSeq) return;
          if (lang === 'bn') this.status.bnPlaybackVerified = true;
          else this.status.enPlaybackVerified = true;
          this.emitStatus();
          this.finishSpeech(mySeq, true);
        };

        source.start(0);
        this.fallbackTimer = globalThis.setTimeout(() => {
          if (mySeq === this.speakSeq) {
            this.finishSpeech(mySeq, false);
          }
        }, Math.round((audioBuffer.duration + 1.2) * 1000));
        return;
      } catch {
        // Fall through cleanly to HTMLAudioElement or strictly-matched native TTS
      }
    }

    // Priority 1B: HTML5 <audio> playback of bundled MP3 (works even before AudioContext unlocks)
    if (typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(url);
        audio.volume = clamp(this.volume, 0, 1);
        this.activeHtmlAudio = audio;
        this.hasLiveAnalyserSignal = false;

        audio.onloadedmetadata = () => {
          if (mySeq === this.speakSeq && Number.isFinite(audio.duration) && audio.duration > 0.2) {
            this.expectedDuration = audio.duration;
          }
        };

        audio.onended = () => {
          if (mySeq !== this.speakSeq) return;
          if (lang === 'bn') {
            this.status.bundledBnReady = true;
            this.status.bnPlaybackVerified = true;
          } else {
            this.status.bundledEnReady = true;
            this.status.enPlaybackVerified = true;
          }
          this.emitStatus();
          this.finishSpeech(mySeq, true);
        };

        audio.onerror = () => {
          if (mySeq !== this.speakSeq) return;
          this.tryVerifiedNativeTts(line, cleanText, lang, mySeq);
        };

        await audio.play();
        if (lang === 'bn') this.status.bundledBnReady = true;
        else this.status.bundledEnReady = true;
        this.emitStatus();

        this.fallbackTimer = globalThis.setTimeout(() => {
          if (mySeq === this.speakSeq) {
            this.finishSpeech(mySeq, false);
          }
        }, Math.round((this.expectedDuration + 1.5) * 1000));
        return;
      } catch (err) {
        if (mySeq !== this.speakSeq) return;
        const errName = (err as { name?: string } | null)?.name;
        // If browser blocked auto-greeting before first tap, queue cleanly for onFirstGestureUnlock()
        if (isAutoGreeting && errName === 'NotAllowedError') {
          this.pendingGreeting = true;
          this.finishSpeech(mySeq, false);
          return;
        }
      }
    }

    // Priority 2: Strictly language-matched Native OS TTS (NEVER substitutes English voice for Bengali!)
    this.tryVerifiedNativeTts(line, cleanText, lang, mySeq);
  }

  private tryVerifiedNativeTts(
    line: HomeVoiceLine,
    cleanText: string,
    lang: ResolvedVoiceLang,
    mySeq: number
  ): void {
    if (mySeq !== this.speakSeq) return;

    const canUseSpeechApi =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    this.refreshDeviceVoices();
    const matchedVoice = this.pickBestNativeVoice(lang);

    // CRITICAL: Never allow English voice or unverified voice to read Bengali text
    if (lang === 'bn' && !matchedVoice) {
      this.status.lastError =
        'এই ডিভাইসে বাংলা TTS ভয়েস প্যাক ইনস্টল নেই এবং অফলাইন অডিও ব্লক হয়েছে।';
      this.emitStatus();
      this.finishSpeech(mySeq, false);
      return;
    }

    if (!canUseSpeechApi || !matchedVoice) {
      this.status.lastError =
        lang === 'bn'
          ? 'বাংলা ভয়েস প্লেব্যাক শুরু করা যায়নি।'
          : 'English voice playback could not start.';
      this.emitStatus();
      this.finishSpeech(mySeq, false);
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
      utterance.rate = lang === 'bn' ? (line.rateBn ?? 1.02) : (line.rateEn ?? 1.04);
      utterance.pitch = lang === 'bn' ? (line.pitchBn ?? 1.09) : (line.pitchEn ?? 1.08);
      utterance.volume = clamp(this.volume, 0, 1);

      let started = false;
      utterance.onstart = () => {
        if (mySeq !== this.speakSeq) return;
        started = true;
      };
      utterance.onend = () => {
        if (mySeq !== this.speakSeq) return;
        if (started) {
          if (lang === 'bn') this.status.bnPlaybackVerified = true;
          else this.status.enPlaybackVerified = true;
          this.emitStatus();
        }
        this.finishSpeech(mySeq, started);
      };
      utterance.onerror = () => {
        if (mySeq !== this.speakSeq) return;
        this.status.lastError =
          lang === 'bn'
            ? 'বাংলা ভয়েস ইঞ্জিন চালু করতে সমস্যা হয়েছে।'
            : 'English speech engine error.';
        this.emitStatus();
        this.finishSpeech(mySeq, false);
      };

      window.speechSynthesis.speak(utterance);
      this.fallbackTimer = globalThis.setTimeout(() => {
        if (mySeq === this.speakSeq) {
          this.finishSpeech(mySeq, started);
        }
      }, Math.round((this.expectedDuration + 2.0) * 1000));
    } catch {
      this.finishSpeech(mySeq, false);
    }
  }

  private finishSpeech(seq: number, _verified: boolean): void {
    if (seq !== this.speakSeq) return;
    this.isSpeaking = false;
    this.mouthOpen = 0;
    this.hasLiveAnalyserSignal = false;
    this.activeSource = null;
    this.activeHtmlAudio = null;
    this.activeGainNode = null;
    if (this.fallbackTimer !== null) {
      globalThis.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    soundEngine.setVoiceDucking(false);
  }

  /**
   * Drives mouth lip-sync directly from live Web Audio waveform amplitude when available,
   * or smooth speech cadence during HTMLAudio/native TTS playback.
   */
  tickSpeech(dt: number): HomeSpeechFrameState {
    if (!this.isSpeaking) {
      this.mouthOpen = Math.max(0, this.mouthOpen - dt * 9.5);
      return {
        isSpeaking: false,
        mouthOpen: this.mouthOpen,
        emotion: null,
        text: null,
        lang: this.activeLang,
      };
    }

    this.speechElapsed += dt;

    let targetOpen = 0.2;
    if (this.hasLiveAnalyserSignal && this.analyser && this.analyserData) {
      try {
        this.analyser.getByteTimeDomainData(this.analyserData);
        let sumSq = 0;
        for (let i = 0; i < this.analyserData.length; i++) {
          const norm = (this.analyserData[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / this.analyserData.length);
        // Scale speech RMS cleanly into 0..1 mouth opening
        const gainNorm = this.volume > 0.05 ? rms / Math.max(0.18, this.volume * 0.6) : rms;
        targetOpen = clamp(gainNorm * 2.9, 0.05, 1.0);
      } catch {
        this.hasLiveAnalyserSignal = false;
      }
    }

    if (!this.hasLiveAnalyserSignal) {
      const wave =
        0.46 +
        Math.sin(this.speechElapsed * 18.5) * 0.28 +
        Math.cos(this.speechElapsed * 10.7) * 0.16;
      targetOpen = clamp(wave, 0.12, 0.96);
    }

    this.mouthOpen += (targetOpen - this.mouthOpen) * Math.min(1, dt * 26);

    if (this.speechElapsed > this.expectedDuration + 2.4) {
      this.finishSpeech(this.speakSeq, false);
    }

    return {
      isSpeaking: this.isSpeaking,
      mouthOpen: this.mouthOpen,
      emotion: this.activeEmotion,
      text: this.activeText,
      lang: this.activeLang,
    };
  }
}

export const homeVoiceEngine = new HomeVoiceEngine();
