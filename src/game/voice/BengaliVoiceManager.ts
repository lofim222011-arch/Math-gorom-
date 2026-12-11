import { soundEngine } from '../audio';
import type { EyeMood } from '../character';
import { getDialogueAudioUrl } from '../homeVoiceDialogues';
import type { VoiceLanguageMode } from '../types';
import { voicePersistentCache } from './VoicePersistentCache';

export type VoiceOwner = 'home' | 'victory' | 'gameplay' | 'settings' | 'intro';
export type ResolvedVoiceLang = 'bn' | 'en';
export type VoicePlaybackStatus =
  | 'idle'
  | 'generating'
  | 'playing'
  | 'ready'
  | 'muted'
  | 'unavailable'
  | 'blocked_gesture';

export type OfflineVoiceEngineUsed =
  | 'sweet_voice_cached'
  | 'bundled_prerecorded_sweet'
  | 'none';

/**
 * Preserved Bangladeshi Sweet Voice Identity (100% Offline, identical across every screen & mode).
 * Zero online TTS API calls, zero cloud voice generation, and zero robotic OS voice substitution.
 */
export const CANONICAL_VOICE_PROFILE = {
  voiceId: 'Puck',
  voiceName: 'Puck',
  speechModel: 'sweet-voice-bn-offline',
  speakerPersona: 'Original Sweet Voice — Natural, youthful & expressive Bangladeshi companion',
  labelBn: 'অরিজিনাল সুইট ভয়েস (Puck · ১০০% অফলাইন)',
  localeBn: 'bn-BD',
  localeEn: 'en-US',
} as const;

export interface VoicePlaybackState {
  owner: VoiceOwner | null;
  status: VoicePlaybackStatus;
  engineUsed: OfflineVoiceEngineUsed;
  isAudioVerified: boolean;
  isApproximateFallback: boolean;
  bundledAssetsReady: boolean;
  cachedClipsCount: number;
  decodedCacheCount: number;
  memoryFootprintKb: number;
  originalSweetVoiceVerified: boolean;
  bnPlaybackVerified: boolean;
  enPlaybackVerified: boolean;
  isAndroidDevice: boolean;
  activeText: string | null;
  activeEmotion: EyeMood | null;
  activeLang: ResolvedVoiceLang;
  voiceNotice: string | null;
  errorMessage: string | null;
}

export interface SpeakVoiceRequest {
  owner: VoiceOwner;
  text: string;
  assetId?: string | null;
  fallbackAssetId?: string | null;
  emotion?: EyeMood;
  language?: VoiceLanguageMode;
  volume?: number;
  muted?: boolean;
  isAutoGreeting?: boolean;
  signal?: AbortSignal;
  onStart?: () => void;
  onEnd?: (verified: boolean) => void;
}

// Android-friendly strict RAM ceilings for offline voice caches
const MAX_COMPRESSED_CLIPS = 28;
const MAX_COMPRESSED_BYTES = 1.2 * 1024 * 1024;
const MAX_DECODED_CLIPS = 12;
const MAX_DECODED_BYTES = 4.0 * 1024 * 1024;

const CORE_PREWARM_ASSET_IDS = [
  'core_ki_khobor',
  'core_came_to_play',
  'core_back_again',
  'core_how_far',
  'chat_haha',
  'surp_whoa',
  'surp_fast',
  'tap_play',
  'tap_ready',
  'core_danger_ahead',
  'logo_shine',
];

interface DecodedCacheEntry {
  buffer: AudioBuffer;
  byteSize: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function estimateAudioBufferBytes(buf: AudioBuffer): number {
  return Math.max(1024, buf.length * Math.max(1, buf.numberOfChannels) * 4);
}

/**
 * BengaliVoiceManager (100% Offline Bangladeshi Sweet Voice Engine):
 * Single unified voice engine shared across:
 * 1. Home Screen AI Character
 * 2. Character Voice Conversations
 * 3. Victory Troll System
 * 4. Gameplay Action & Death Reactions (running, jumping, falling, winning, losing)
 * 5. Cinematic Running Logo Intro & Settings Voice Test
 *
 * Rules strictly enforced:
 * - Zero internet dependency, zero online TTS API requests, zero cloud voice generation.
 * - Preserves the exact Original Sweet Voice identity ("Puck") with normalized -16.5 LUFS clips,
 *   zero pitch/tempo distortion, and zero robotic/generic OS TTS fallback.
 * - Click-free fade-in / fade-out envelope transitions and global anti-overlap lock.
 * - Strict byte-budgeted LRU caches for low-RAM Android performance.
 */
class BengaliVoiceManager {
  private seq = 0;
  private enabled = true;
  private muted = false;
  private volume = 0.85;
  private languageMode: VoiceLanguageMode = 'bn';

  private clipCache = new Map<string, ArrayBuffer>();
  private compressedCacheBytes = 0;

  private decodedCache = new Map<string, DecodedCacheEntry>();
  private decodedCacheBytes = 0;
  private decodedCtxRef: AudioContext | null = null;

  private lastBlobUrl: string | null = null;

  private activeAbort: AbortController | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;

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
    isApproximateFallback: false,
    bundledAssetsReady: true,
    cachedClipsCount: voicePersistentCache.getCachedCount(),
    decodedCacheCount: 0,
    memoryFootprintKb: 0,
    originalSweetVoiceVerified: true,
    bnPlaybackVerified: false,
    enPlaybackVerified: false,
    isAndroidDevice:
      typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || ''),
    activeText: null,
    activeEmotion: null,
    activeLang: 'bn',
    voiceNotice: null,
    errorMessage: null,
  };

  private listeners = new Set<(state: VoicePlaybackState) => void>();

  private getMemoryFootprintKb(): number {
    return Math.round((this.compressedCacheBytes + this.decodedCacheBytes) / 1024);
  }

  refreshStatusSnapshot(): VoicePlaybackState {
    this.setState({
      bundledAssetsReady: true,
      cachedClipsCount: voicePersistentCache.getCachedCount(),
      decodedCacheCount: this.decodedCache.size,
      memoryFootprintKb: this.getMemoryFootprintKb(),
    });
    return this.getState();
  }

  subscribe(fn: (state: VoicePlaybackState) => void): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private setState(patch: Partial<VoicePlaybackState>): void {
    this.state = {
      ...this.state,
      ...patch,
      cachedClipsCount: voicePersistentCache.getCachedCount(),
      decodedCacheCount: this.decodedCache.size,
      memoryFootprintKb: this.getMemoryFootprintKb(),
    };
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
    return {
      ...this.state,
      cachedClipsCount: voicePersistentCache.getCachedCount(),
      decodedCacheCount: this.decodedCache.size,
      memoryFootprintKb: this.getMemoryFootprintKb(),
    };
  }

  getMemoryDiagnostics(): { compressedKb: number; decodedKb: number; decodedClips: number } {
    return {
      compressedKb: Math.round(this.compressedCacheBytes / 1024),
      decodedKb: Math.round(this.decodedCacheBytes / 1024),
      decodedClips: this.decodedCache.size,
    };
  }

  releaseDecodedCache(): void {
    this.decodedCache.clear();
    this.decodedCacheBytes = 0;
    this.refreshStatusSnapshot();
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

    const targetGain = !this.enabled || this.muted ? 0.0001 : Math.max(0.0001, this.volume);
    if (this.activeGain) {
      try {
        const ctx = this.activeGain.context;
        const now = ctx.currentTime;
        this.activeGain.gain.cancelScheduledValues(now);
        this.activeGain.gain.setValueAtTime(Math.max(0.0001, this.activeGain.gain.value), now);
        this.activeGain.gain.linearRampToValueAtTime(targetGain, now + 0.02);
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
    if (this.analyser && this.analyserData) {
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
        // fallback envelope below
      }
    }
    return { hasSignal: false, rms: 0, elapsedSec, isNative: false };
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
      isApproximateFallback: false,
      activeText: null,
      activeEmotion: null,
      voiceNotice: null,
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

    this.mouthOpen = 0;

    // Smooth click-free 22ms release fade on outgoing WebAudio voice node
    const prevSource = this.activeSource;
    const prevGain = this.activeGain;
    this.activeSource = null;
    this.activeGain = null;

    if (prevSource) {
      try {
        prevSource.onended = null;
        if (prevGain && prevGain.context.state === 'running') {
          const ctx = prevGain.context;
          const now = ctx.currentTime;
          prevGain.gain.cancelScheduledValues(now);
          prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value), now);
          prevGain.gain.linearRampToValueAtTime(0.0001, now + 0.022);
          prevSource.stop(now + 0.026);
          globalThis.setTimeout(() => {
            try {
              prevSource.disconnect();
              prevGain.disconnect();
            } catch {
              // ignore
            }
          }, 40);
        } else {
          prevSource.stop();
          prevSource.disconnect();
          prevGain?.disconnect();
        }
      } catch {
        try {
          prevSource.disconnect();
          prevGain?.disconnect();
        } catch {
          // ignore
        }
      }
    } else if (prevGain) {
      try {
        prevGain.disconnect();
      } catch {
        // ignore
      }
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

    if (this.lastBlobUrl) {
      try {
        URL.revokeObjectURL(this.lastBlobUrl);
      } catch {
        // ignore
      }
      this.lastBlobUrl = null;
    }

    soundEngine.setVoiceDucking(false);
  }

  private putClipCache(cacheKey: string, buffer: ArrayBuffer): void {
    const existing = this.clipCache.get(cacheKey);
    if (existing) {
      this.compressedCacheBytes = Math.max(0, this.compressedCacheBytes - existing.byteLength);
      this.clipCache.delete(cacheKey);
    }

    this.clipCache.set(cacheKey, buffer);
    this.compressedCacheBytes += buffer.byteLength;

    while (
      this.clipCache.size > MAX_COMPRESSED_CLIPS ||
      this.compressedCacheBytes > MAX_COMPRESSED_BYTES
    ) {
      const oldestKey = this.clipCache.keys().next().value;
      if (!oldestKey || oldestKey === cacheKey) break;
      const oldBuf = this.clipCache.get(oldestKey);
      this.clipCache.delete(oldestKey);
      if (oldBuf) {
        this.compressedCacheBytes = Math.max(0, this.compressedCacheBytes - oldBuf.byteLength);
      }
    }
  }

  private putDecodedCache(ctx: AudioContext, cacheKey: string, audioBuffer: AudioBuffer): void {
    if (this.decodedCtxRef !== ctx) {
      this.decodedCache.clear();
      this.decodedCacheBytes = 0;
      this.decodedCtxRef = ctx;
    }

    const existing = this.decodedCache.get(cacheKey);
    if (existing) {
      this.decodedCacheBytes = Math.max(0, this.decodedCacheBytes - existing.byteSize);
      this.decodedCache.delete(cacheKey);
    }

    const byteSize = estimateAudioBufferBytes(audioBuffer);
    if (byteSize > MAX_DECODED_BYTES * 0.65) {
      return;
    }

    this.decodedCache.set(cacheKey, { buffer: audioBuffer, byteSize });
    this.decodedCacheBytes += byteSize;

    while (
      this.decodedCache.size > MAX_DECODED_CLIPS ||
      this.decodedCacheBytes > MAX_DECODED_BYTES
    ) {
      const oldestKey = this.decodedCache.keys().next().value;
      if (!oldestKey || oldestKey === cacheKey) break;
      const oldEntry = this.decodedCache.get(oldestKey);
      this.decodedCache.delete(oldestKey);
      if (oldEntry) {
        this.decodedCacheBytes = Math.max(0, this.decodedCacheBytes - oldEntry.byteSize);
      }
    }
  }

  private getDecodedFromCache(ctx: AudioContext, cacheKey: string): AudioBuffer | null {
    if (this.decodedCtxRef !== ctx) return null;
    const hit = this.decodedCache.get(cacheKey);
    if (!hit) return null;
    // Refresh LRU order
    this.decodedCache.delete(cacheKey);
    this.decodedCache.set(cacheKey, hit);
    return hit.buffer;
  }

  /**
   * Loads bundled offline prerecorded Sweet Voice audio from same-origin /audio/voices/ (zero internet).
   */
  private async loadBundledAsset(
    assetId: string,
    lang: ResolvedVoiceLang,
    signal?: AbortSignal
  ): Promise<{ buffer: ArrayBuffer; cacheKey: string } | null> {
    if (!assetId) return null;
    const url = getDialogueAudioUrl(assetId, lang);
    if (!url.startsWith('/audio/voices/')) return null;

    const cacheKey = `asset:${lang}:${assetId}`;
    const existing = this.clipCache.get(cacheKey);
    if (existing) {
      // Refresh LRU position
      this.clipCache.delete(cacheKey);
      this.clipCache.set(cacheKey, existing);
      return { buffer: existing, cacheKey };
    }

    try {
      const res = await fetch(url, { signal, cache: 'force-cache' });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/html')) return null;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 256) return null;
      this.putClipCache(cacheKey, buf);
      return { buffer: buf, cacheKey };
    } catch {
      return null;
    }
  }

  async prewarmCoreAssets(lang?: ResolvedVoiceLang): Promise<void> {
    if (!this.enabled || this.muted) return;
    const resolved = this.resolveEffectiveLanguage(lang);
    for (const id of CORE_PREWARM_ASSET_IDS) {
      await this.loadBundledAsset(id, resolved);
    }
    this.refreshStatusSnapshot();
  }

  async prefetchSpeech(opts: {
    text: string;
    assetId?: string | null;
    language?: VoiceLanguageMode;
    signal?: AbortSignal;
  }): Promise<boolean> {
    if (!this.enabled || this.muted || this.volume <= 0.01) return false;
    const lang = this.resolveEffectiveLanguage(opts.language);
    const cached = await voicePersistentCache.getClip(lang, opts.text);
    if (cached) return true;
    const id = opts.assetId || 'logo_shine';
    const loaded = await this.loadBundledAsset(id, lang, opts.signal);
    return loaded !== null;
  }

  async speak(req: SpeakVoiceRequest): Promise<boolean> {
    if (typeof req.volume === 'number') {
      this.volume = clamp(req.volume, 0, 1);
    }
    if (typeof req.muted === 'boolean') {
      this.muted = req.muted;
    }

    // Cancel previous playback globally with smooth envelope fade so speech NEVER overlaps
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
        voiceNotice: null,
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
    const internalAbort = new AbortController();
    this.activeAbort = internalAbort;
    const onExternalAbort = () => internalAbort.abort();
    req.signal?.addEventListener('abort', onExternalAbort, { once: true });

    // Tier 1: Local IndexedDB Sweet Voice clip (100% Offline)
    const cachedEntry = await voicePersistentCache.getClip(lang, clean);
    if (mySeq !== this.seq) return false;
    if (cachedEntry) {
      req.signal?.removeEventListener('abort', onExternalAbort);
      return this.playAudioArrayBuffer({
        audioBuf: cachedEntry.audioBuffer,
        decodeCacheKey: `idb:${cachedEntry.key}`,
        mimeType: cachedEntry.mimeType,
        owner: req.owner,
        cleanText: clean,
        emotion,
        lang,
        mySeq,
        engineUsed: 'sweet_voice_cached',
        isApproximateFallback: false,
        voiceNotice: '১০০% অফলাইন ক্যাশড সুইট ভয়েস (Puck)',
        isAutoGreeting: req.isAutoGreeting,
        onStart: req.onStart,
      });
    }

    // Tier 2: Exact bundled normalized Bangladeshi Sweet Voice clip (0ms offline playback)
    if (req.assetId) {
      const exactLoaded = await this.loadBundledAsset(req.assetId, lang, internalAbort.signal);
      if (mySeq !== this.seq) return false;
      if (exactLoaded) {
        req.signal?.removeEventListener('abort', onExternalAbort);
        return this.playAudioArrayBuffer({
          audioBuf: exactLoaded.buffer,
          decodeCacheKey: exactLoaded.cacheKey,
          mimeType: 'audio/mpeg',
          owner: req.owner,
          cleanText: clean,
          emotion,
          lang,
          mySeq,
          engineUsed: 'bundled_prerecorded_sweet',
          isApproximateFallback: false,
          voiceNotice:
            lang === 'bn'
              ? '১০০% অফলাইন বাংলাদেশি সুইট ভয়েস (Puck)'
              : '100% Offline Prerecorded Sweet Voice (Puck)',
          isAutoGreeting: req.isAutoGreeting,
          onStart: req.onStart,
        });
      }
    }

    // Tier 3 (Offline Contextual Match): Matched bundled normalized Sweet Voice clip
    // Zero online TTS calls, zero robotic / alternate voice substitution
    const fallbackId = req.fallbackAssetId || 'core_ki_khobor';
    const fbLoaded = await this.loadBundledAsset(fallbackId, lang, internalAbort.signal);
    req.signal?.removeEventListener('abort', onExternalAbort);
    if (mySeq !== this.seq) return false;

    if (fbLoaded) {
      return this.playAudioArrayBuffer({
        audioBuf: fbLoaded.buffer,
        decodeCacheKey: fbLoaded.cacheKey,
        mimeType: 'audio/mpeg',
        owner: req.owner,
        cleanText: clean,
        emotion,
        lang,
        mySeq,
        engineUsed: 'bundled_prerecorded_sweet',
        isApproximateFallback: true,
        voiceNotice:
          lang === 'bn'
            ? '১০০% অফলাইন প্রিরেকর্ডেড বাংলাদেশি সুইট ভয়েস (কোনো অনলাইন API ছাড়া)'
            : '100% Offline Prerecorded Sweet Voice (Zero Online TTS)',
        isAutoGreeting: req.isAutoGreeting,
        onStart: req.onStart,
      });
    }

    const endCb = this.activeOnEnd;
    this.activeOnEnd = null;
    this.setState({
      owner: req.owner,
      status: 'unavailable',
      engineUsed: 'none',
      isAudioVerified: false,
      isApproximateFallback: false,
      activeText: null,
      activeEmotion: null,
      voiceNotice: null,
      errorMessage:
        lang === 'bn'
          ? 'অফলাইন সুইট ভয়েস অডিও ফাইল পাওয়া যায়নি (কোনো রোবোটিক ভয়েস ব্যবহার হয়নি)।'
          : 'Offline Sweet Voice audio file unavailable (no alternate voice substituted).',
    });
    endCb?.(false);
    return false;
  }

  private async playAudioArrayBuffer(opts: {
    audioBuf: ArrayBuffer;
    decodeCacheKey: string;
    mimeType: string;
    owner: VoiceOwner;
    cleanText: string;
    emotion: EyeMood;
    lang: ResolvedVoiceLang;
    mySeq: number;
    engineUsed: OfflineVoiceEngineUsed;
    isApproximateFallback: boolean;
    voiceNotice: string;
    isAutoGreeting?: boolean;
    onStart?: () => void;
  }): Promise<boolean> {
    const {
      audioBuf,
      decodeCacheKey,
      mimeType,
      owner,
      cleanText,
      emotion,
      lang,
      mySeq,
      engineUsed,
      isApproximateFallback,
      voiceNotice,
      isAutoGreeting = false,
      onStart,
    } = opts;
    const ctx = soundEngine.getSharedAudioContext();

    if (ctx) {
      try {
        if (ctx.state === 'suspended' && !isAutoGreeting) {
          await ctx.resume().catch(() => {});
        }
        if (mySeq !== this.seq) return false;

        if (ctx.state === 'running') {
          let decoded = this.getDecodedFromCache(ctx, decodeCacheKey);
          if (!decoded) {
            const copy = audioBuf.slice(0);
            decoded = await ctx.decodeAudioData(copy);
            if (mySeq !== this.seq) return false;
            this.putDecodedCache(ctx, decodeCacheKey, decoded);
          }

          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.playbackRate.value = 1.0;

          // Smooth click-free attack fade (6ms) preserving normalized Sweet Voice clarity
          const gain = ctx.createGain();
          const now = ctx.currentTime;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 0.006);

          if (!this.analyser || this.analyser.context !== ctx) {
            this.analyser = ctx.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyserData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
          }

          source.connect(gain);
          gain.connect(this.analyser);
          this.analyser.connect(ctx.destination);

          this.activeSource = source;
          this.activeGain = gain;
          this.activeStartTime = performance.now() / 1000;
          this.expectedDuration = decoded.duration;

          soundEngine.setVoiceDucking(true);
          this.setState({
            owner,
            status: 'playing',
            engineUsed,
            isAudioVerified: true,
            isApproximateFallback,
            originalSweetVoiceVerified: true,
            bnPlaybackVerified: lang === 'bn' ? true : this.state.bnPlaybackVerified,
            enPlaybackVerified: lang === 'en' ? true : this.state.enPlaybackVerified,
            activeText: cleanText,
            activeEmotion: emotion,
            activeLang: lang,
            voiceNotice,
            errorMessage: null,
          });
          onStart?.();

          source.onended = () => {
            if (mySeq !== this.seq) return;
            this.finishPlayback(mySeq, true, engineUsed, lang, isApproximateFallback, voiceNotice);
          };

          source.start(0);
          this.fallbackTimer = globalThis.setTimeout(() => {
            if (mySeq === this.seq) {
              this.finishPlayback(mySeq, true, engineUsed, lang, isApproximateFallback, voiceNotice);
            }
          }, Math.round((decoded.duration + 0.85) * 1000));
          return true;
        }
      } catch {
        // Fallback to HTMLAudioElement below
      }
    }

    if (typeof Audio !== 'undefined') {
      try {
        const blob = new Blob([audioBuf], { type: mimeType || 'audio/mpeg' });
        const blobUrl = URL.createObjectURL(blob);
        this.lastBlobUrl = blobUrl;

        const audio = new Audio(blobUrl);
        audio.volume = this.volume;
        this.activeHtmlAudio = audio;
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
          this.finishPlayback(mySeq, true, engineUsed, lang, isApproximateFallback, voiceNotice);
        };
        audio.onerror = () => {
          if (mySeq !== this.seq) return;
          this.finishPlayback(mySeq, false, 'none', lang, false, null);
        };

        soundEngine.setVoiceDucking(true);
        await audio.play();
        if (mySeq !== this.seq) return false;

        this.setState({
          owner,
          status: 'playing',
          engineUsed,
          isAudioVerified: true,
          isApproximateFallback,
          originalSweetVoiceVerified: true,
          bnPlaybackVerified: lang === 'bn' ? true : this.state.bnPlaybackVerified,
          enPlaybackVerified: lang === 'en' ? true : this.state.enPlaybackVerified,
          activeText: cleanText,
          activeEmotion: emotion,
          activeLang: lang,
          voiceNotice,
          errorMessage: null,
        });
        onStart?.();

        this.fallbackTimer = globalThis.setTimeout(() => {
          if (mySeq === this.seq) {
            this.finishPlayback(mySeq, true, engineUsed, lang, isApproximateFallback, voiceNotice);
          }
        }, Math.round((this.expectedDuration + 1.2) * 1000));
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
            isApproximateFallback: false,
            activeText: null,
            activeEmotion: null,
            voiceNotice: null,
            errorMessage: null,
          });
          return false;
        }
      }
    }

    this.finishPlayback(mySeq, false, 'none', lang, false, null);
    return false;
  }

  private finishPlayback(
    mySeq: number,
    verified: boolean,
    engineUsed: OfflineVoiceEngineUsed,
    lang: ResolvedVoiceLang,
    isApproximateFallback: boolean,
    voiceNotice: string | null
  ): void {
    if (mySeq !== this.seq) return;
    const endCb = this.activeOnEnd;
    this.activeOnEnd = null;
    this.stopPlaybackOnly();
    this.setState({
      status: this.muted || !this.enabled ? 'muted' : verified ? 'ready' : 'unavailable',
      engineUsed,
      isAudioVerified: verified,
      isApproximateFallback,
      bnPlaybackVerified: verified && lang === 'bn' ? true : this.state.bnPlaybackVerified,
      enPlaybackVerified: verified && lang === 'en' ? true : this.state.enPlaybackVerified,
      activeText: null,
      activeEmotion: null,
      voiceNotice,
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
