import type { EyeMood } from '../character';
import type { HomeBehaviourId } from '../homeCharacterBrain';
import type { VictoryCharacterReaction } from '../types';
import type { AnalyzedVictoryContext } from '../victoryTrollBrain/GameContextAnalyzer';
import type { VictoryHumorStyle, VictoryMessageLength } from '../victoryTrollBrain/ConversationMemory';
import type { RepetitionDetector } from '../victoryTrollBrain/RepetitionDetector';
import { offlineMemoryStore } from './OfflineMemoryStore';
import {
  ALLOW_RUNTIME_MODEL_DOWNLOAD,
  OFFLINE_MODEL_SPECS,
  evaluateDeviceRamForLocalModel,
  type DeviceMemoryAssessment,
} from './OfflineModelConfig';
import {
  composeOfflineHomeReply,
  composeOfflineVictoryTroll,
  type HomeOfflineComposeInput,
} from './OfflineTrollComposer';
import type { OfflineWorkerResponse } from './offlineAIWorker';

export type LocalLLMModelStatus = 'uninitialized' | 'loading' | 'ready' | 'unavailable';

export interface LocalAIStatusSnapshot {
  modelStatus: LocalLLMModelStatus;
  backend: 'capacitor_llama_cpp' | 'local_worker_gguf' | 'local_dialogue_fallback';
  modelName: string;
  modelLoaded: boolean;
  allowRemoteDownloads: false;
  ramAssessment: DeviceMemoryAssessment;
  voskBnInstalled: boolean;
  voskEnInstalled: boolean;
  unavailableMessageBn: string | null;
}

interface NativeOfflineAIBridge {
  getStatus?: () => Promise<{
    loaded?: boolean;
    modelName?: string;
    voskBnReady?: boolean;
    voskEnReady?: boolean;
    reason?: string;
  }>;
  generateText?: (opts: {
    prompt: string;
    maxTokens: number;
    temperature: number;
  }) => Promise<{ text?: string }>;
  releaseTempMemory?: () => Promise<void>;
}

function getNativeOfflineBridge(): NativeOfflineAIBridge | null {
  try {
    const w = window as unknown as {
      Capacitor?: { Plugins?: { OfflineAI?: NativeOfflineAIBridge } };
      MathaGoromOfflineNative?: NativeOfflineAIBridge;
    };
    return w.Capacitor?.Plugins?.OfflineAI ?? w.MathaGoromOfflineNative ?? null;
  } catch {
    return null;
  }
}

function isValidBengaliTuiText(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 8) return false;
  if (/[\u0980-\u09FF]/.test(clean) && /(আপনি|আপনার|তুমি|তোমার)/.test(clean)) {
    return false;
  }
  return true;
}

/**
 * LocalAIBrainService:
 * Completely offline on-device AI coordinator.
 * - Zero internet dependency & zero API keys.
 * - Prefers Capacitor native quantized llama.cpp (Qwen2.5-0.5B Q4_K_M / SmolLM2-135M Q4_K_M)
 *   or off-thread Web Worker local GGUF when present on device.
 * - Explicitly reports unavailable status and runs local dialogue composer fallback
 *   when GGUF weights are not installed—never pretending an LLM ran when it did not.
 */
class LocalAIBrainService {
  private worker: Worker | null = null;
  private msgSeq = 1;
  private nativeChecked = false;
  private statusListeners = new Set<(snap: LocalAIStatusSnapshot) => void>();

  private status: LocalAIStatusSnapshot = {
    modelStatus: 'uninitialized',
    backend: 'local_dialogue_fallback',
    modelName: OFFLINE_MODEL_SPECS[evaluateDeviceRamForLocalModel().recommendedTier].displayName,
    modelLoaded: false,
    allowRemoteDownloads: ALLOW_RUNTIME_MODEL_DOWNLOAD,
    ramAssessment: evaluateDeviceRamForLocalModel(),
    voskBnInstalled: false,
    voskEnInstalled: false,
    unavailableMessageBn:
      'লোকাল LLM মডেল (.gguf) ডিভাইসে লোড নেই — সীমিত অফলাইন ডায়ালগ মোড চলছে।',
  };

  subscribeStatus(fn: (snap: LocalAIStatusSnapshot) => void): () => void {
    this.statusListeners.add(fn);
    fn(this.getStatus());
    return () => this.statusListeners.delete(fn);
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

  getStatus(): LocalAIStatusSnapshot {
    return {
      ...this.status,
      ramAssessment: { ...this.status.ramAssessment },
    };
  }

  async initializeOfflineEnvironment(): Promise<LocalAIStatusSnapshot> {
    if (this.nativeChecked && this.status.modelStatus !== 'uninitialized') {
      return this.getStatus();
    }
    this.nativeChecked = true;
    this.status.modelStatus = 'loading';
    this.emitStatus();

    const ramAssessment = evaluateDeviceRamForLocalModel();
    const spec = OFFLINE_MODEL_SPECS[ramAssessment.recommendedTier];

    // 1. Check Capacitor native Android llama.cpp + Vosk bridge (never touches network)
    const native = getNativeOfflineBridge();
    if (native?.getStatus) {
      try {
        const res = await native.getStatus();
        if (res?.loaded) {
          this.status = {
            modelStatus: 'ready',
            backend: 'capacitor_llama_cpp',
            modelName: res.modelName || spec.displayName,
            modelLoaded: true,
            allowRemoteDownloads: false,
            ramAssessment,
            voskBnInstalled: Boolean(res.voskBnReady),
            voskEnInstalled: Boolean(res.voskEnReady),
            unavailableMessageBn: null,
          };
          this.emitStatus();
          return this.getStatus();
        }
        this.status.voskBnInstalled = Boolean(res?.voskBnReady);
        this.status.voskEnInstalled = Boolean(res?.voskEnReady);
      } catch {
        // fall through to Web Worker probe
      }
    }

    // 2. Off-thread Web Worker check for bundled / OPFS local models
    if (typeof Worker !== 'undefined') {
      try {
        const workerRes = await this.probeWorkerModels();
        if (workerRes?.localGgufPresent) {
          this.status = {
            modelStatus: 'ready',
            backend: 'local_worker_gguf',
            modelName: spec.displayName,
            modelLoaded: true,
            allowRemoteDownloads: false,
            ramAssessment,
            voskBnInstalled: this.status.voskBnInstalled || workerRes.localVoskBnPresent,
            voskEnInstalled: this.status.voskEnInstalled || workerRes.localVoskEnPresent,
            unavailableMessageBn: null,
          };
          this.emitStatus();
          return this.getStatus();
        }
        if (workerRes) {
          this.status.voskBnInstalled = this.status.voskBnInstalled || workerRes.localVoskBnPresent;
          this.status.voskEnInstalled = this.status.voskEnInstalled || workerRes.localVoskEnPresent;
        }
      } catch {
        // ignore worker probe failure in non-DOM test environments
      }
    }

    // 3. Honest fallback mode: no external LLM weights installed
    this.status = {
      modelStatus: 'unavailable',
      backend: 'local_dialogue_fallback',
      modelName: `${spec.displayName} (অপেক্ষমাণ / অনুপস্থিত)`,
      modelLoaded: false,
      allowRemoteDownloads: false,
      ramAssessment,
      voskBnInstalled: this.status.voskBnInstalled,
      voskEnInstalled: this.status.voskEnInstalled,
      unavailableMessageBn:
        'লোকাল AI মডেল (.gguf) ডিভাইসে লোড নেই — সীমিত অফলাইন ডায়ালগ মোড চলছে।',
    };
    this.emitStatus();
    return this.getStatus();
  }

  private probeWorkerModels(): Promise<OfflineWorkerResponse | null> {
    if (typeof Worker === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        if (!this.worker) {
          this.worker = new Worker(new URL('./offlineAIWorker.ts', import.meta.url), {
            type: 'module',
          });
        }
        const id = ++this.msgSeq;
        const timer = globalThis.setTimeout(() => resolve(null), 900);
        const onMsg = (ev: MessageEvent<OfflineWorkerResponse>) => {
          if (ev.data?.id === id) {
            globalThis.clearTimeout(timer);
            this.worker?.removeEventListener('message', onMsg);
            resolve(ev.data);
          }
        };
        this.worker.addEventListener('message', onMsg);
        this.worker.postMessage({ id, type: 'probe_local_models' });
      } catch {
        resolve(null);
      }
    });
  }

  /** Allows importing a user-provided local .gguf file into browser OPFS without internet. */
  async importLocalGgufFileToOpfs(file: File): Promise<{ ok: boolean; messageBn: string }> {
    if (!file.name.toLowerCase().endsWith('.gguf')) {
      return { ok: false, messageBn: 'শুধুমাত্র .gguf কোয়ান্টাইজড মডেল ফাইল নির্বাচন কর!' };
    }
    try {
      const storage = (
        navigator as Navigator & {
          storage?: { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
        }
      ).storage;
      if (!storage?.getDirectory) {
        return {
          ok: false,
          messageBn: 'এই ডিভাইসে OPFS লোকাল মডেল স্টোরেজ সাপোর্ট নেই (Android APK ব্যবহার কর)।',
        };
      }
      const root = await storage.getDirectory();
      const handle = await root.getFileHandle('matha-gorom-local-q4.gguf', { create: true });
      const writable = await handle.createWritable();
      await file.stream().pipeTo(writable);
      this.nativeChecked = false;
      await this.initializeOfflineEnvironment();
      return {
        ok: true,
        messageBn: `${file.name} অফলাইন স্টোরেজে সেভ হয়েছে (${Math.round(file.size / (1024 * 1024))} MB)।`,
      };
    } catch {
      return {
        ok: false,
        messageBn: 'লোকাল মডেল ফাইল সংরক্ষণ করা যায়নি — স্টোরেজ স্পেস চেক কর।',
      };
    }
  }

  releaseTemporaryMemory(): void {
    const native = getNativeOfflineBridge();
    if (native?.releaseTempMemory) {
      void native.releaseTempMemory().catch(() => {});
    }
    if (this.worker) {
      try {
        this.worker.postMessage({ id: ++this.msgSeq, type: 'unload_temp_context' });
      } catch {
        // ignore
      }
    }
  }

  async generateVictoryTroll(opts: {
    ctx: AnalyzedVictoryContext;
    recentMessages: string[];
    humorStyle: VictoryHumorStyle;
    lengthStyle: VictoryMessageLength;
    detector: RepetitionDetector;
  }): Promise<{
    message: string;
    emotion: VictoryCharacterReaction;
    humorStyle: string;
    lengthStyle: VictoryMessageLength;
    source: 'local_ai' | 'local_dialogue_fallback';
    model: string;
    unavailableReason: string | null;
    suggestedVoiceAssetId: string;
  }> {
    await this.initializeOfflineEnvironment();
    offlineMemoryStore.updateGamePreferenceContext(opts.ctx.levelId, opts.ctx.deathsThisLevel);

    const native = getNativeOfflineBridge();
    if (this.status.modelLoaded && native?.generateText) {
      try {
        const prompt =
          `Respond in informal Bangladeshi Bengali ("তুই/তোর") as a funny mischievous friend in "মাথা গরম". ` +
          `Player: ${opts.ctx.playerName}, Level: ${opts.ctx.levelId}, Time: ${opts.ctx.completionTimeSec}s, ` +
          `Attempts: ${opts.ctx.attemptsCount}, Deaths: ${opts.ctx.deathsThisLevel}, ` +
          `Traps: ${opts.ctx.trapTypesEncountered.join(', ') || 'none'}. ` +
          `Style: ${opts.humorStyle}, Length: ${opts.lengthStyle}. Never repeat: ${opts.recentMessages.slice(-4).join(' | ')}.`;

        const out = await native.generateText({
          prompt,
          maxTokens: opts.lengthStyle === 'expressive' ? 96 : 64,
          temperature: 0.78,
        });
        const text = (out?.text || '').trim();
        this.releaseTemporaryMemory();

        if (
          text &&
          isValidBengaliTuiText(text) &&
          !opts.detector.check(text, opts.recentMessages).isRepeated
        ) {
          return {
            message: text,
            emotion: opts.ctx.deathsThisLevel === 0 ? 'surprised' : 'mischievous',
            humorStyle: opts.humorStyle,
            lengthStyle: opts.lengthStyle,
            source: 'local_ai',
            model: this.status.modelName,
            unavailableReason: null,
            suggestedVoiceAssetId: opts.ctx.deathsThisLevel === 0 ? 'surp_whoa' : 'chat_haha',
          };
        }
      } catch {
        this.releaseTemporaryMemory();
      }
    }

    const composed = composeOfflineVictoryTroll(opts);
    return {
      message: composed.message,
      emotion: composed.emotion,
      humorStyle: composed.humorStyle,
      lengthStyle: opts.lengthStyle,
      source: 'local_dialogue_fallback',
      model: 'offline-local-dialogue',
      unavailableReason: this.status.unavailableMessageBn,
      suggestedVoiceAssetId: composed.suggestedVoiceAssetId,
    };
  }

  async generateHomeReply(opts: {
    trigger: HomeOfflineComposeInput['trigger'];
    lang: 'bn' | 'en';
    playerName?: string;
    playerSpeech?: string;
    stats: {
      unlockedLevel: number;
      totalDeaths: number;
      completedCount: number;
    };
  }): Promise<{
    message: string;
    emotion: EyeMood;
    pose: HomeBehaviourId;
    mappedAssetId: string | null;
    source: 'local_ai' | 'local_dialogue_fallback';
    unavailableReason: string | null;
  }> {
    await this.initializeOfflineEnvironment();
    const memSnap = offlineMemoryStore.getSnapshot();

    const native = getNativeOfflineBridge();
    if (this.status.modelLoaded && native?.generateText && opts.trigger === 'player_question' && opts.playerSpeech) {
      try {
        const prompt =
          opts.lang === 'bn'
            ? `You are Matha Gorom's funny Bangladeshi buddy speaking informal Dhaka Bengali ("তুই/তোর"). Reply in 1 short sentence (no emojis) to player ${opts.playerName || 'দোস্ত'}: "${opts.playerSpeech}"`
            : `You are Matha Gorom's playful gaming buddy. Reply in 1 short cheeky English sentence (no emojis) to player ${opts.playerName || 'bro'}: "${opts.playerSpeech}"`;

        const out = await native.generateText({
          prompt,
          maxTokens: 60,
          temperature: 0.76,
        });
        const text = (out?.text || '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
        this.releaseTemporaryMemory();

        if (text && (opts.lang === 'en' || isValidBengaliTuiText(text))) {
          return {
            message: text,
            emotion: 'mischievous',
            pose: 'touch_react',
            mappedAssetId: null,
            source: 'local_ai',
            unavailableReason: null,
          };
        }
      } catch {
        this.releaseTemporaryMemory();
      }
    }

    const composed = composeOfflineHomeReply({
      trigger: opts.trigger,
      lang: opts.lang,
      playerName: opts.playerName,
      playerSpeech: opts.playerSpeech,
      stats: opts.stats,
      conversationHistory: memSnap.conversations,
      recentSpokenTexts: memSnap.recentHomeSpokenTexts,
      recentReplyIds: memSnap.recentReplyIds,
      preferences: memSnap.preferences,
    });

    if (composed.mappedAssetId) {
      offlineMemoryStore.recordReplyId(composed.mappedAssetId);
    }

    return {
      message: composed.message,
      emotion: composed.emotion,
      pose: composed.pose,
      mappedAssetId: composed.mappedAssetId,
      source: 'local_dialogue_fallback',
      unavailableReason: this.status.unavailableMessageBn,
    };
  }
}

export const localAIBrainService = new LocalAIBrainService();
