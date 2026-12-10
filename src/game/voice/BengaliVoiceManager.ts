import { soundEngine } from '../audio';
import type { EyeMood } from '../character';
import type { VoiceLanguageMode } from '../types';

export type VoiceOwner = 'home' | 'victory' | 'settings' | 'intro';
export type ResolvedVoiceLang = 'bn' | 'en';
export type VoicePlaybackStatus =
  | 'idle'
  | 'generating'
  | 'playing'
  | 'ready'
  | 'muted'
  | 'unavailable'
  | 'blocked_gesture';

export const CANONICAL_VOICE_PROFILE = {
  model: 'gemini-3.8-flash-lite-tts',
  voiceName: 'Puck',
  localeBn: 'bn-BD',
  localeEn: 'en-US',
  speechEndpoint: '/api/voice/speech',
} as const;

export interface VoicePlaybackState {
  owner: VoiceOwner | null;
  status: VoicePlaybackStatus;
  engineUsed: 'gemini_tts' | 'native_bn_tts' | 'native_en_tts' | 'none';
  isAudioVerified: boolean;
  bnPlaybackVerified: boolean;
  enPlaybackVerified: boolean;
  deviceTtsBnInstalled: boolean;
  deviceTtsEnInstalled: boolean;
  deviceBnVoiceName: string | null;
  isAndroidDevice: boolean;
  activeText: string | null;
  activeEmotion: EyeMood | null;
  activeLang: ResolvedVoiceLang;
  errorMessage: string | null;
}

export interface SpeakVoiceRequest {
  owner: VoiceOwner;
  text: string;
  emotion?: EyeMood;
  language?: VoiceLanguageMode;
  volume?: number;
  muted?: boolean;
  isAutoGreeting?: boolean;
  signal?: AbortSignal;
  onStart?: () => void;
  onEnd?: (verified: boolean) => void;
}

const MAX_CACHED_WAV_CLIPS = 28;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getApiBase(): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return (env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
  } catch {
    return '';
  }
}

function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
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

/**
 * BengaliVoiceManager:
 * Single centralized voice service shared across:
 * - Home Screen Character AI
 * - Victory Troll AI
 * - Victory voice reactions
 * - Settings Voice Testing
 *
 * Guarantees identical Gemini voice identity (gemini-3.8-flash-lite-tts / Puck),
 * anti-overlap single-channel playback, live waveform lip-sync, and graceful fallback.
 */
class BengaliVoiceManager {
  private seq = 0;
  private enabled = true;
  private muted = false;
  private volume = 0.85;
  private languageMode: VoiceLanguageMode = 'bn';

  private voices: SpeechSynthesisVoice[] = [];
  private wavCache = new Map<string, ArrayBuffer>();
  private lastBlobUrl: string | null = null;

  private activeAbort: AbortController | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;

  private activeIsNative = false;
  private activeStartTime = 0;
  private expectedDuration = 2.5;
  private mouthOpen = 0;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private activeOnEnd: ((verified: boolean) => void) | null = null;

  private state: VoicePlaybackState = {
    owner: null,
    status: 'idle',
    engineUsed: 'none',
    isAudioVerified: false,
    bnPlaybackVerified: false,
    enPlaybackVerified: false,
    deviceTtsBnInstalled: false,
    deviceTtsEnInstalled: false,
    deviceBnVoiceName: null,
    isAndroidDevice:
      typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || ''),
    activeText: null,
    activeEmotion: null,
    activeLang: 'bn',
    errorMessage: null,
  };

  private listeners = new Set<(state: VoicePlaybackState) => void>();

  constructor() {
    this.initNativeVoices();
  }

  private initNativeVoices(): void {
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
  }

  refreshDeviceVoices(): VoicePlaybackState {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) {
          this.voices = list;
        }
      } catch {
        // ignore
      }
    }
    const bnVoice = this.pickBestNativeVoice('bn');
    const enVoice = this.pickBestNativeVoice('en');
    this.setState({
      deviceTtsBnInstalled: bnVoice !== null,
      deviceTtsEnInstalled: enVoice !== null,
      deviceBnVoiceName: bnVoice ? `${bnVoice.name} (${bnVoice.lang})` : null,
    });
    return this.getState();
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

  subscribe(fn: (state: VoicePlaybackState) => void): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private setState(patch: Partial<VoicePlaybackState>): void {
    this.state = { ...this.state, ...patch };
    const snap = this.getState();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    }
  }

  getState(): VoicePlaybackState {
    return { ...this.state };
  }

  resolveEffectiveLanguage(overrideMode?: VoiceLanguageMode): ResolvedVoiceLang {
    const mode = overrideMode ?? this.languageMode;
    if (mode === 'bn') return 'bn';
    if (mode === 'en') return 'en';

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

  setConfig(opts: { enabled?: boolean; language?: VoiceLanguageMode; volume?: number }): void {
    const prevLang = this.resolveEffectiveLanguage();
    if (typeof opts.enabled === 'boolean') {
      this.enabled = opts.enabled;
    }
    if (opts.language) {
      this.languageMode = opts.language;
    }
    if (typeof opts.volume === 'number') {
      this.volume = clamp(opts.volume, 0, 1);
    }

    if (this.activeGain) {
      try {
        this.activeGain.gain.value = !this.enabled || this.muted ? 0 : this.volume;
      } catch {
        // ignore
      }
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.volume = !this.enabled || this.muted ? 0 : this.volume;
    }

    if (!this.enabled || this.volume <= 0.01) {
      this.stopAll();
      return;
    }

    const nextLang = this.resolveEffectiveLanguage();
    if (prevLang !== nextLang && (this.state.status === 'playing' || this.state.status === 'generating')) {
      this.stopAll();
    }
  }

  getConfig(): {
    enabled: boolean;
    muted: boolean;
    language: VoiceLanguageMode;
    volume: number;
    resolved: ResolvedVoiceLang;
  } {
    return {
      enabled: this.enabled,
      muted: this.muted,
      language: this.languageMode,
      volume: this.volume,
      resolved: this.resolveEffectiveLanguage(),
    };
  }

  setVolume(vol: number): void {
    this.setConfig({ volume: vol });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopPlaybackOnly();
      this.setState({ status: 'muted' });
    } else if (this.state.isAudioVerified) {
      this.setState({ status: 'ready' });
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  isPlaying(owner?: VoiceOwner): boolean {
    if (owner && this.state.owner !== owner) return false;
    return this.state.status === 'playing';
  }

  isBusy(owner?: VoiceOwner): boolean {
    if (owner && this.state.owner !== owner) return false;
    return this.state.status === 'generating' || this.state.status === 'playing';
  }

  getLiveAmplitude(): { hasSignal: boolean; rms: number; elapsedSec: number; isNative: boolean } {
    const elapsedSec = Math.max(0, performance.now() / 1000 - this.activeStartTime);
    if (this.state.status !== 'playing') {
      return { hasSignal: false, rms: 0, elapsedSec: 0, isNative: false };
    }
    if (this.analyser && this.analyserData && !this.activeIsNative) {
      try {
        this.analyser.getByteTimeDomainData(this.analyserData);
        let sumSq = 0;
        for (let i = 0; i < this.analyserData.length; i++) {
          const norm = (this.analyserData[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / this.analyserData.length);
        return { hasSignal: true, rms, elapsedSec, isNative: false };
      } catch {
        // fallback below
      }
    }
    return { hasSignal: false, rms: 0, elapsedSec, isNative: this.activeIsNative };
  }

  tickMouthOpen(dt: number, owner?: VoiceOwner): number {
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    if (!this.isPlaying(owner)) {
      this.mouthOpen = Math.max(0, this.mouthOpen - safeDt * 11);
      return this.mouthOpen;
    }

    const signal = this.getLiveAmplitude();
    let targetOpen = 0.16;

    if (signal.hasSignal) {
      const gainNorm = this.volume > 0.05 ? signal.rms / Math.max(0.18, this.volume * 0.62) : signal.rms;
      targetOpen = clamp(gainNorm * 2.95, 0.04, 1.0);
    } else {
      const wave =
        0.44 +
        Math.sin(signal.elapsedSec * 17.5) * 0.28 +
        Math.cos(signal.elapsedSec * 10.3) * 0.16;
      targetOpen = clamp(wave, 0.1, 0.95);
    }

    this.mouthOpen += (targetOpen - this.mouthOpen) * Math.min(1, safeDt * 26);
    return this.mouthOpen;
  }

  stopByOwner(owner: VoiceOwner): void {
    if (this.state.owner !== owner) return;
    this.stopAll();
  }

  stopAll(): void {
    this.seq += 1;
    this.stopPlaybackOnly();
    this.setState({
      owner: null,
      status: 'idle',
      engineUsed: 'none',
      activeText: null,
      activeEmotion: null,
      errorMessage: null,
    });
  }

  private stopPlaybackOnly(): void {
    const endCb = this.activeOnEnd;
    this.activeOnEnd = null;
    if (endCb) {
      try {
        endCb(false);
      } catch {
        // ignore
      }
    }

    if (this.activeAbort) {
      try {
        this.activeAbort.abort();
      } catch {
        // ignore
      }
      this.activeAbort = null;
    }

    if (this.fallbackTimer !== null) {
      globalThis.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }

    this.activeIsNative = false;
    this.mouthOpen = 0;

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
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }

    if (this.activeGain) {
      try {
        this.activeGain.disconnect();
      } catch {
        // ignore
      }
      this.activeGain = null;
    }

    if (this.lastBlobUrl) {
      try {
        URL.revokeObjectURL(this.lastBlobUrl);
      } catch {
        // ignore
      }
      this.lastBlobUrl = null;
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

  private putWavCache(cacheKey: string, buffer: ArrayBuffer): void {
    if (this.wavCache.has(cacheKey)) {
      this.wavCache.delete(cacheKey);
    } else if (this.wavCache.size >= MAX_CACHED_WAV_CLIPS) {
      const oldestKey = this.wavCache.keys().next().value;
      if (oldestKey) this.wavCache.delete(oldestKey);
    }
    this.wavCache.set(cacheKey, buffer);
  }

  async prefetchSpeech(opts: {
    text: string;
    emotion?: EyeMood;
    language?: VoiceLanguageMode;
    signal?: AbortSignal;
  }): Promise<boolean> {
    if (!this.enabled || this.muted || this.volume <= 0.01) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const lang = this.resolveEffectiveLanguage(opts.language);
    const emotion: EyeMood = opts.emotion ?? 'mischievous';
    const clean = opts.text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
    if (!clean) return false;

    const cacheKey = `${lang}:${emotion}:${clean}`;
    if (this.wavCache.has(cacheKey)) return true;

    try {
      const res = await fetch(`${getApiBase()}${CANONICAL_VOICE_PROFILE.speechEndpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: opts.signal,
        body: JSON.stringify({
          text: clean,
          emotion,
          language: lang,
        }),
      });
      if (!res.ok) return false;
      const payload = (await res.json().catch(() => ({}))) as { audioBase64?: string };
      if (!payload.audioBase64) return false;
      const wavBuffer = decodeBase64ToArrayBuffer(payload.audioBase64);
      this.putWavCache(cacheKey, wavBuffer);
      return true;
    } catch {
      return false;
    }
  }

  async speak(req: SpeakVoiceRequest): Promise<boolean> {
    if (typeof req.volume === 'number') {
      this.volume = clamp(req.volume, 0, 1);
    }
    if (typeof req.muted === 'boolean') {
      this.muted = req.muted;
    }

    // Cancel any previous playback or in-flight synthesis globally so speech NEVER overlaps
    this.stopPlaybackOnly();
    const mySeq = ++this.seq;

    const lang = this.resolveEffectiveLanguage(req.language);
    const emotion: EyeMood = req.emotion ?? 'mischievous';
    const clean = req.text.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();

    if (!this.enabled || this.muted || this.volume <= 0.01) {
      this.setState({
        owner: req.owner,
        status: 'muted',
        activeText: null,
        activeEmotion: null,
        activeLang: lang,
        errorMessage: null,
      });
      req.onEnd?.(false);
      return false;
    }

    if (!clean) {
      this.setState({
        owner: req.owner,
        status: 'unavailable',
        engineUsed: 'none',
        isAudioVerified: false,
        activeText: null,
        activeEmotion: null,
        activeLang: lang,
      });
      req.onEnd?.(false);
      return false;
    }

    this.activeOnEnd = req.onEnd ?? null;
    const cacheKey = `${lang}:${emotion}:${clean}`;

    // Instant cached replay using identical Gemini TTS WAV clip
    const cachedWav = this.wavCache.get(cacheKey);
    if (cachedWav) {
      this.setState({
        owner: req.owner,
        activeText: clean,
        activeEmotion: emotion,
        activeLang: lang,
        errorMessage: null,
      });
      return this.playWavArrayBuffer(cachedWav, req.owner, clean, emotion, lang, mySeq, req.isAutoGreeting, req.onStart);
    }

    const internalAbort = new AbortController();
    this.activeAbort = internalAbort;
    const onExternalAbort = () => internalAbort.abort();
    req.signal?.addEventListener('abort', onExternalAbort, { once: true });

    // Primary path: Server-side Gemini TTS (gemini-3.8-flash-lite-tts / Puck)
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      this.setState({
        owner: req.owner,
        status: 'generating',
        activeText: clean,
        activeEmotion: emotion,
        activeLang: lang,
        errorMessage: null,
      });

      try {
        const res = await fetch(`${getApiBase()}${CANONICAL_VOICE_PROFILE.speechEndpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: internalAbort.signal,
          body: JSON.stringify({
            text: clean,
            emotion,
            language: lang,
          }),
        });

        req.signal?.removeEventListener('abort', onExternalAbort);
        if (mySeq !== this.seq) return false;

        const payload = (await res.json().catch(() => ({}))) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        if (res.ok && payload.audioBase64) {
          const wavBuffer = decodeBase64ToArrayBuffer(payload.audioBase64);
          if (mySeq !== this.seq) return false;
          this.putWavCache(cacheKey, wavBuffer);
          return this.playWavArrayBuffer(
            wavBuffer,
            req.owner,
            clean,
            emotion,
            lang,
            mySeq,
            req.isAutoGreeting,
            req.onStart
          );
        }
      } catch (err) {
        req.signal?.removeEventListener('abort', onExternalAbort);
        if ((err as { name?: string })?.name === 'AbortError' || mySeq !== this.seq) {
          return false;
        }
        // Gracefully fall through to verified OS TTS only when backend is unreachable
      }
    } else {
      req.signal?.removeEventListener('abort', onExternalAbort);
    }

    if (mySeq !== this.seq) return false;
    return this.tryVerifiedNativeSpeech(req.owner, clean, emotion, lang, mySeq, req.onStart);
  }

  private async playWavArrayBuffer(
    wavArrayBuf: ArrayBuffer,
    owner: VoiceOwner,
    cleanText: string,
    emotion: EyeMood,
    lang: ResolvedVoiceLang,
    mySeq: number,
    isAutoGreeting = false,
    onStart?: () => void
  ): Promise<boolean> {
    const ctx = soundEngine.getSharedAudioContext();

    if (ctx) {
      try {
        if (ctx.state === 'suspended' && !isAutoGreeting) {
          await ctx.resume().catch(() => {});
        }
        if (mySeq !== this.seq) return false;

        if (ctx.state === 'running') {
          const copy = wavArrayBuf.slice(0);
          const audioBuffer = await ctx.decodeAudioData(copy);
          if (mySeq !== this.seq) return false;

          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;

          // Subtle presence boost shared by Home & Victory characters for crisp warmth
          const presenceFilter = ctx.createBiquadFilter();
          presenceFilter.type = 'peaking';
          presenceFilter.frequency.value = 2500;
          presenceFilter.Q.value = 1.1;
          presenceFilter.gain.value = 1.8;

          const gain = ctx.createGain();
          gain.gain.value = this.volume;

          if (!this.analyser || this.analyser.context !== ctx) {
            this.analyser = ctx.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyserData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
          }

          source.connect(presenceFilter);
          presenceFilter.connect(gain);
          gain.connect(this.analyser);
          this.analyser.connect(ctx.destination);

          this.activeSource = source;
          this.activeGain = gain;
          this.activeIsNative = false;
          this.activeStartTime = performance.now() / 1000;
          this.expectedDuration = audioBuffer.duration;

          soundEngine.setVoiceDucking(true);
          this.setState({
            owner,
            status: 'playing',
            engineUsed: 'gemini_tts',
            isAudioVerified: true,
            bnPlaybackVerified: lang === 'bn' ? true : this.state.bnPlaybackVerified,
            enPlaybackVerified: lang === 'en' ? true : this.state.enPlaybackVerified,
            activeText: cleanText,
            activeEmotion: emotion,
            activeLang: lang,
            errorMessage: null,
          });
          onStart?.();

          source.onended = () => {
            if (mySeq !== this.seq) return;
            this.finishPlayback(mySeq, true, 'gemini_tts', lang);
          };

          source.start(0);
          this.fallbackTimer = globalThis.setTimeout(() => {
            if (mySeq === this.seq) {
              this.finishPlayback(mySeq, true, 'gemini_tts', lang);
            }
          }, Math.round((audioBuffer.duration + 1.0) * 1000));
          return true;
        }
      } catch {
        // Fallback to HTMLAudioElement below
      }
    }

    if (typeof Audio !== 'undefined') {
      try {
        const blob = new Blob([wavArrayBuf], { type: 'audio/wav' });
        const blobUrl = URL.createObjectURL(blob);
        this.lastBlobUrl = blobUrl;

        const audio = new Audio(blobUrl);
        audio.volume = this.volume;
        this.activeHtmlAudio = audio;
        this.activeIsNative = false;
        this.activeStartTime = performance.now() / 1000;
        const wordCount = Math.max(3, cleanText.split(/\s+/).length);
        this.expectedDuration = Math.min(8, Math.max(1.8, wordCount * 0.42 + 0.6));

        audio.onloadedmetadata = () => {
          if (mySeq === this.seq && Number.isFinite(audio.duration) && audio.duration > 0.2) {
            this.expectedDuration = audio.duration;
          }
        };
        audio.onended = () => {
          if (mySeq !== this.seq) return;
          this.finishPlayback(mySeq, true, 'gemini_tts', lang);
        };
        audio.onerror = () => {
          if (mySeq !== this.seq) return;
          this.finishPlayback(mySeq, false, 'none', lang);
        };

        soundEngine.setVoiceDucking(true);
        await audio.play();
        if (mySeq !== this.seq) return false;

        this.setState({
          owner,
          status: 'playing',
          engineUsed: 'gemini_tts',
          isAudioVerified: true,
          bnPlaybackVerified: lang === 'bn' ? true : this.state.bnPlaybackVerified,
          enPlaybackVerified: lang === 'en' ? true : this.state.enPlaybackVerified,
          activeText: cleanText,
          activeEmotion: emotion,
          activeLang: lang,
          errorMessage: null,
        });
        onStart?.();

        this.fallbackTimer = globalThis.setTimeout(() => {
          if (mySeq === this.seq) {
            this.finishPlayback(mySeq, true, 'gemini_tts', lang);
          }
        }, Math.round((this.expectedDuration + 1.5) * 1000));
        return true;
      } catch (err) {
        soundEngine.setVoiceDucking(false);
        const errName = (err as { name?: string } | null)?.name;
        if (isAutoGreeting && errName === 'NotAllowedError') {
          this.activeOnEnd = null;
          this.setState({
            owner,
            status: 'blocked_gesture',
            engineUsed: 'none',
            activeText: null,
            activeEmotion: null,
            errorMessage: null,
          });
          return false;
        }
      }
    }

    this.finishPlayback(mySeq, false, 'none', lang);
    this.setState({
      errorMessage:
        lang === 'bn'
          ? 'ব্রাউজার অডিও প্লেব্যাক ব্লক করেছে — আবার শুনতে ট্যাপ কর।'
          : 'Browser blocked audio playback — tap to hear.',
    });
    return false;
  }

  private tryVerifiedNativeSpeech(
    owner: VoiceOwner,
    cleanText: string,
    emotion: EyeMood,
    lang: ResolvedVoiceLang,
    mySeq: number,
    onStart?: () => void
  ): boolean {
    this.refreshDeviceVoices();
    const matchedVoice = this.pickBestNativeVoice(lang);
    const engineTag = lang === 'bn' ? 'native_bn_tts' : 'native_en_tts';

    // CRITICAL: Never allow English voice to read Bengali text
    if (!matchedVoice || typeof SpeechSynthesisUtterance === 'undefined') {
      const endCb = this.activeOnEnd;
      this.activeOnEnd = null;
      this.setState({
        owner,
        status: 'unavailable',
        engineUsed: 'none',
        isAudioVerified: false,
        activeText: null,
        activeEmotion: null,
        errorMessage:
          lang === 'bn'
            ? 'AI বাংলা ভয়েস সাময়িকভাবে অনুপলব্ধ (অফলাইন/সিস্টেম TTS নেই)।'
            : 'Voice service is temporarily unavailable offline.',
      });
      endCb?.(false);
      return false;
    }

    try {
      const utt = new SpeechSynthesisUtterance(cleanText);
      utt.voice = matchedVoice;
      utt.lang = matchedVoice.lang;
      utt.rate = 1.03;
      utt.pitch = 1.04;
      utt.volume = this.volume;

      let started = false;
      this.activeIsNative = true;
      this.activeStartTime = performance.now() / 1000;
      const wordCount = Math.max(3, cleanText.split(/\s+/).length);
      this.expectedDuration = Math.min(8, Math.max(1.8, wordCount * 0.44 + 0.6));

      utt.onstart = () => {
        if (mySeq !== this.seq) return;
        started = true;
        soundEngine.setVoiceDucking(true);
        this.setState({
          owner,
          status: 'playing',
          engineUsed: engineTag,
          isAudioVerified: true,
          bnPlaybackVerified: lang === 'bn' ? true : this.state.bnPlaybackVerified,
          enPlaybackVerified: lang === 'en' ? true : this.state.enPlaybackVerified,
          activeText: cleanText,
          activeEmotion: emotion,
          activeLang: lang,
          errorMessage: null,
        });
        onStart?.();
      };

      utt.onend = () => {
        if (mySeq !== this.seq) return;
        this.finishPlayback(mySeq, started, started ? engineTag : 'none', lang);
      };

      utt.onerror = () => {
        if (mySeq !== this.seq) return;
        this.finishPlayback(mySeq, false, 'none', lang);
        this.setState({
          errorMessage:
            lang === 'bn'
              ? 'ডিভাইসের বাংলা TTS চালু করা যায়নি।'
              : 'Device speech synthesis failed.',
        });
      };

      window.speechSynthesis.speak(utt);
      this.fallbackTimer = globalThis.setTimeout(() => {
        if (mySeq === this.seq) {
          this.finishPlayback(mySeq, started, started ? engineTag : 'none', lang);
        }
      }, Math.round((this.expectedDuration + 2.5) * 1000));
      return true;
    } catch {
      this.finishPlayback(mySeq, false, 'none', lang);
      return false;
    }
  }

  private finishPlayback(
    mySeq: number,
    verified: boolean,
    engineUsed: 'gemini_tts' | 'native_bn_tts' | 'native_en_tts' | 'none',
    lang: ResolvedVoiceLang
  ): void {
    if (mySeq !== this.seq) return;
    const endCb = this.activeOnEnd;
    this.activeOnEnd = null;
    this.stopPlaybackOnly();
    this.setState({
      status: this.muted || !this.enabled ? 'muted' : verified ? 'ready' : 'unavailable',
      engineUsed,
      isAudioVerified: verified,
      bnPlaybackVerified: verified && lang === 'bn' ? true : this.state.bnPlaybackVerified,
      enPlaybackVerified: verified && lang === 'en' ? true : this.state.enPlaybackVerified,
      activeText: null,
      activeEmotion: null,
    });
    if (endCb) {
      try {
        endCb(verified);
      } catch {
        // ignore
      }
    }
  }
}

export const bengaliVoiceManager = new BengaliVoiceManager();
