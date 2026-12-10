import type { CharacterAnimState, EyeMood, IdlePersonalityPose } from './character';
import { homeVoiceEngine } from './homeVoiceEngine';
import { selectHomeVoiceDialogue, getDialogueText, type ResolvedVoiceLang } from './homeVoiceDialogues';

const HOME_MEMORY_STORAGE_KEY = 'matha_gorom_home_mascot_memory';

export type HomeBehaviourId =
  | 'look_left_right'
  | 'look_at_player'
  | 'head_tilt_ponder'
  | 'body_shift'
  | 'funny_idle'
  | 'bored_sigh'
  | 'playful_dance'
  | 'touch_react'
  | 'surprise_pop'
  | 'logo_salute';

export type HomeAITrigger =
  | 'greeting'
  | 'returning_home'
  | 'spontaneous'
  | 'player_question'
  | 'mascot_tap'
  | 'mascot_surprise'
  | 'logo_tap';

export interface HomePersonalityTraits {
  curiosity: number; // 0..1
  humor: number; // 0..1
  confidence: number; // 0..1
  mischief: number; // 0..1
  playfulness: number; // 0..1
}

export interface HomeInteractionRecord {
  type: 'tap_mascot' | 'tap_stage' | 'tap_logo';
  timestamp: number;
}

export interface HomeConversationTurn {
  role: 'player' | 'mascot';
  text: string;
  lang: 'bn' | 'en';
  timestamp: number;
}

export interface HomeMascotMemory {
  recentAnimations: HomeBehaviourId[];
  recentIdleBehaviours: HomeBehaviourId[];
  recentInteractions: HomeInteractionRecord[];
  recentReplyIds: string[];
  recentSpokenTexts: string[];
  conversationHistory: HomeConversationTurn[];
  lastExpression: EyeMood;
  traits: HomePersonalityTraits;
  totalInteractions: number;
}

export interface HomePlayerStatsContext {
  unlockedLevel: number;
  totalDeaths: number;
  completedCount: number;
}

export interface HomeMascotFrameOutput {
  active: boolean;
  behaviourId: HomeBehaviourId;
  animState: CharacterAnimState;
  eyeMood: EyeMood;
  idlePersonality: IdlePersonalityPose;
  personalityBlend: number;
  energyPulse: number;
  headTiltOffset: number;
  lookOffsetX: number;
  lookOffsetY: number;
  reactTimer: number;
  reactDuration: number;
  popScale: number;
  isListening: boolean;
  quip: string | null;
}

const DEFAULT_MEMORY: HomeMascotMemory = {
  recentAnimations: [],
  recentIdleBehaviours: [],
  recentInteractions: [],
  recentReplyIds: [],
  recentSpokenTexts: [],
  conversationHistory: [],
  lastExpression: 'calm',
  traits: {
    curiosity: 0.72,
    humor: 0.78,
    confidence: 0.82,
    mischief: 0.85,
    playfulness: 0.74,
  },
  totalInteractions: 0,
};

const TOUCH_QUIPS = [
  'খেলবি নাকি?',
  'মাথা ঠান্ডা রাখ!',
  'ফাঁদ কিন্তু রেডি!',
  'সাহস থাকলে ঢোক!',
  'এইবার হারবি তো?',
  'হাত কাঁপছে কেন?',
];

const SURPRISE_QUIPS = [
  'আরে চমকে দিলি তো!',
  'আবার খোঁচা মারলি?!',
  'ওহো! এত স্পিড কিসের?!',
];

const BORED_QUIPS = [
  'ঘুমিয়ে পড়লি নাকি?',
  'কতক্ষণ ভাববি? শুরু কর!',
  'ফাঁদগুলো অপেক্ষা করে ক্লান্ত...',
];

const FUNNY_QUIPS = [
  'হেহে, প্ল্যান রেডি!',
  'আজ কাকে ফাঁসাব ভাবি...',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothStep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function getApiBase(): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return (env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
  } catch {
    return '';
  }
}

function isValidBehaviourPose(val: unknown): val is HomeBehaviourId {
  return (
    val === 'look_left_right' ||
    val === 'look_at_player' ||
    val === 'head_tilt_ponder' ||
    val === 'body_shift' ||
    val === 'funny_idle' ||
    val === 'bored_sigh' ||
    val === 'playful_dance' ||
    val === 'touch_react' ||
    val === 'surprise_pop' ||
    val === 'logo_salute'
  );
}

function isValidEmotion(val: unknown): val is EyeMood {
  return (
    val === 'calm' ||
    val === 'curious' ||
    val === 'excited' ||
    val === 'surprised' ||
    val === 'mischievous' ||
    val === 'victory'
  );
}

/**
 * Home Screen Character Brain:
 * Combines responsive 60fps personality FSM with server-side Gemini AI conversation &
 * spontaneous humor, strictly using the shared BengaliVoiceManager voice identity.
 */
class HomeCharacterBrain {
  private active = false;
  private memory: HomeMascotMemory;
  private playerName = '';
  private stats: HomePlayerStatsContext = {
    unlockedLevel: 1,
    totalDeaths: 0,
    completedCount: 0,
  };

  // Autonomous FSM + Utility AI state
  private currentBehaviour: HomeBehaviourId = 'look_at_player';
  private behaviourTimer = 0;
  private behaviourDuration = 3.4;
  private transitionTimer = 0;
  private transitionDuration = 0.55;
  private noInputSeconds = 0;
  private lastTapTimestamp = 0;
  private energyPulse = 0;
  private pendingQuip: string | null = null;
  private boredQuipCooldown = 0;
  private lastPointerX = 0.68;
  private lastPointerY = 0.5;
  private listening = false;
  private aiAbortController: AbortController | null = null;
  private aiSeq = 0;

  constructor() {
    this.memory = this.loadMemory();
  }

  private loadMemory(): HomeMascotMemory {
    try {
      if (typeof localStorage === 'undefined') {
        return { ...DEFAULT_MEMORY, traits: { ...DEFAULT_MEMORY.traits } };
      }
      const raw = localStorage.getItem(HOME_MEMORY_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_MEMORY, traits: { ...DEFAULT_MEMORY.traits } };
      }
      const parsed = JSON.parse(raw) as Partial<HomeMascotMemory>;
      return {
        recentAnimations: Array.isArray(parsed.recentAnimations)
          ? parsed.recentAnimations.slice(-8)
          : [],
        recentIdleBehaviours: Array.isArray(parsed.recentIdleBehaviours)
          ? parsed.recentIdleBehaviours.slice(-5)
          : [],
        recentInteractions: Array.isArray(parsed.recentInteractions)
          ? parsed.recentInteractions.slice(-10)
          : [],
        recentReplyIds: Array.isArray(parsed.recentReplyIds)
          ? parsed.recentReplyIds.slice(-6)
          : [],
        recentSpokenTexts: Array.isArray(parsed.recentSpokenTexts)
          ? parsed.recentSpokenTexts.slice(-10)
          : [],
        conversationHistory: Array.isArray(parsed.conversationHistory)
          ? parsed.conversationHistory.slice(-10)
          : [],
        lastExpression: parsed.lastExpression ?? 'calm',
        traits: {
          ...DEFAULT_MEMORY.traits,
          ...(parsed.traits || {}),
        },
        totalInteractions: parsed.totalInteractions ?? 0,
      };
    } catch {
      return { ...DEFAULT_MEMORY, traits: { ...DEFAULT_MEMORY.traits } };
    }
  }

  private saveMemory(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(HOME_MEMORY_STORAGE_KEY, JSON.stringify(this.memory));
    } catch {
      // Ignore storage quota / private mode
    }
  }

  setContext(playerName: string, stats?: Partial<HomePlayerStatsContext>): void {
    this.playerName = (playerName || '').trim();
    if (stats) {
      this.stats = {
        unlockedLevel: stats.unlockedLevel ?? this.stats.unlockedLevel,
        totalDeaths: stats.totalDeaths ?? this.stats.totalDeaths,
        completedCount: stats.completedCount ?? this.stats.completedCount,
      };
    }
  }

  setListening(active: boolean): void {
    this.listening = active;
    if (active) {
      this.noInputSeconds = 0;
      this.activateBehaviour('head_tilt_ponder', 8.0, 'curious');
      this.energyPulse = Math.max(this.energyPulse, 0.7);
    } else if (this.currentBehaviour === 'head_tilt_ponder') {
      this.activateBehaviour('look_at_player', 2.4, 'calm');
    }
  }

  isListening(): boolean {
    return this.listening;
  }

  start(): void {
    this.active = true;
    this.listening = false;
    this.noInputSeconds = 0;
    this.behaviourTimer = 0;
    this.transitionTimer = 0;
    this.energyPulse = 0;
    this.pendingQuip = null;
    this.selectNextAutonomousBehaviour();
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.listening = false;
    this.pendingQuip = null;
    this.energyPulse = 0;
    this.cancelPendingAI();
    this.saveMemory();
  }

  private cancelPendingAI(): void {
    this.aiSeq += 1;
    if (this.aiAbortController) {
      try {
        this.aiAbortController.abort();
      } catch {
        // ignore
      }
      this.aiAbortController = null;
    }
  }

  isRunning(): boolean {
    return this.active;
  }

  getMemorySnapshot(): HomeMascotMemory {
    return {
      ...this.memory,
      traits: { ...this.memory.traits },
      recentAnimations: [...this.memory.recentAnimations],
      recentIdleBehaviours: [...this.memory.recentIdleBehaviours],
      recentInteractions: [...this.memory.recentInteractions],
      recentReplyIds: [...this.memory.recentReplyIds],
      recentSpokenTexts: [...this.memory.recentSpokenTexts],
      conversationHistory: [...this.memory.conversationHistory],
    };
  }

  resetMemory(): void {
    this.memory = {
      ...DEFAULT_MEMORY,
      traits: { ...DEFAULT_MEMORY.traits },
      recentAnimations: [],
      recentIdleBehaviours: [],
      recentInteractions: [],
      recentReplyIds: [],
      recentSpokenTexts: [],
      conversationHistory: [],
    };
    this.saveMemory();
  }

  onPointerMove(normX: number, normY: number): void {
    if (!this.active) return;
    if (Math.hypot(normX - this.lastPointerX, normY - this.lastPointerY) > 0.025) {
      this.noInputSeconds = Math.max(0, this.noInputSeconds - 1.5);
      this.lastPointerX = normX;
      this.lastPointerY = normY;
    }
  }

  private recordSpokenText(text: string, lang: ResolvedVoiceLang, isMascotTurn = true): void {
    const clean = text.trim();
    if (!clean) return;
    this.memory.recentSpokenTexts = [...this.memory.recentSpokenTexts, clean].slice(-10);
    if (isMascotTurn) {
      this.memory.conversationHistory = [
        ...this.memory.conversationHistory,
        { role: 'mascot' as const, text: clean, lang, timestamp: Date.now() },
      ].slice(-10);
    }
    this.saveMemory();
  }

  private async fetchAIReply(opts: {
    trigger: HomeAITrigger;
    lang: ResolvedVoiceLang;
    playerSpeech?: string;
  }): Promise<{ message: string; emotion: EyeMood; pose: HomeBehaviourId } | null> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    this.cancelPendingAI();
    const mySeq = this.aiSeq;
    const controller = new AbortController();
    this.aiAbortController = controller;

    try {
      const res = await fetch(`${getApiBase()}/api/home-character/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          trigger: opts.trigger,
          language: opts.lang,
          playerName: this.playerName || undefined,
          playerSpeech: opts.playerSpeech || undefined,
          stats: this.stats,
          conversationHistory: this.memory.conversationHistory.slice(-8),
          recentMessages: this.memory.recentSpokenTexts.slice(-8),
        }),
      });

      if (!this.active || mySeq !== this.aiSeq) return null;
      if (!res.ok) return null;

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        emotion?: unknown;
        reactionPose?: unknown;
      };

      const msg = typeof data.message === 'string' ? data.message.trim() : '';
      if (!msg) return null;

      return {
        message: msg,
        emotion: isValidEmotion(data.emotion) ? data.emotion : 'mischievous',
        pose: isValidBehaviourPose(data.reactionPose) ? data.reactionPose : 'touch_react',
      };
    } catch {
      return null;
    } finally {
      if (this.aiAbortController === controller) {
        this.aiAbortController = null;
      }
    }
  }

  async triggerAIGreeting(returningFromGame = false): Promise<string | null> {
    if (!this.active) return null;
    const cfg = homeVoiceEngine.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return null;

    const lang = cfg.resolved;
    const aiReply = await this.fetchAIReply({
      trigger: returningFromGame ? 'returning_home' : 'greeting',
      lang,
    });
    if (!this.active) return null;

    if (aiReply) {
      this.activateBehaviour(aiReply.pose, 2.8, aiReply.emotion);
      this.energyPulse = Math.max(this.energyPulse, 0.75);
      this.recordSpokenText(aiReply.message, lang, true);
      homeVoiceEngine.speakGeneratedLine({
        text: aiReply.message,
        emotion: aiReply.emotion,
        poseHint: aiReply.pose,
        lang,
        category: 'greeting',
        isAutoGreeting: true,
      });
      this.pendingQuip = aiReply.message;
      return aiReply.message;
    }

    const spoke = homeVoiceEngine.triggerGreeting();
    if (spoke) {
      this.recordSpokenText(spoke.text, lang, true);
      this.pendingQuip = spoke.text;
      return spoke.text;
    }
    return null;
  }

  private async triggerAIReaction(
    trigger: 'mascot_tap' | 'mascot_surprise' | 'logo_tap' | 'spontaneous',
    fallbackCategory: 'mascot_tap' | 'mascot_surprise' | 'logo_tap' | 'idle'
  ): Promise<void> {
    if (!this.active || this.listening) return;
    const cfg = homeVoiceEngine.getConfig();
    if (!cfg.enabled || cfg.volume <= 0.01) return;

    const lang = cfg.resolved;
    const aiReply = await this.fetchAIReply({ trigger, lang });
    if (!this.active || this.listening) return;

    if (aiReply) {
      this.activateBehaviour(aiReply.pose, 2.5, aiReply.emotion);
      this.energyPulse = Math.max(this.energyPulse, 0.85);
      this.recordSpokenText(aiReply.message, lang, true);
      homeVoiceEngine.speakGeneratedLine({
        text: aiReply.message,
        emotion: aiReply.emotion,
        poseHint: aiReply.pose,
        lang,
        category: fallbackCategory,
      });
      this.pendingQuip = aiReply.message;
      return;
    }

    const spoke = homeVoiceEngine.speakCategory(fallbackCategory, {
      force: fallbackCategory !== 'idle',
    });
    if (spoke) {
      this.recordSpokenText(spoke.text, lang, true);
      this.pendingQuip = spoke.text;
    }
  }

  onTouch(normX: number, normY: number, isMascotHit: boolean): string | null {
    if (!this.active) return null;
    const now = Date.now();
    const fastDoubleTap = isMascotHit && now - this.lastTapTimestamp < 620;
    this.lastTapTimestamp = now;
    this.noInputSeconds = 0;
    this.lastPointerX = normX;
    this.lastPointerY = normY;

    this.memory.totalInteractions += 1;
    const interactionType: HomeInteractionRecord['type'] = isMascotHit ? 'tap_mascot' : 'tap_stage';
    this.memory.recentInteractions = [
      ...this.memory.recentInteractions,
      { type: interactionType, timestamp: now },
    ].slice(-10);

    if (isMascotHit) {
      this.memory.traits.playfulness = clamp(this.memory.traits.playfulness + 0.015, 0.4, 0.98);
      this.memory.traits.mischief = clamp(this.memory.traits.mischief + 0.01, 0.4, 0.98);
    } else {
      this.memory.traits.curiosity = clamp(this.memory.traits.curiosity + 0.015, 0.4, 0.98);
    }

    const voiceMuted =
      !homeVoiceEngine.getConfig().enabled || homeVoiceEngine.getConfig().volume <= 0.01;
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    if (fastDoubleTap) {
      this.activateBehaviour('surprise_pop', 1.35, 'surprised');
      this.energyPulse = 1;
      this.saveMemory();
      if (isOffline || voiceMuted) {
        const spoke = voiceMuted ? null : homeVoiceEngine.speakCategory('mascot_surprise', { force: true });
        return spoke?.text ?? SURPRISE_QUIPS[Math.floor(Math.random() * SURPRISE_QUIPS.length)];
      }
      void this.triggerAIReaction('mascot_surprise', 'mascot_surprise');
      return null;
    }

    if (isMascotHit) {
      this.activateBehaviour('touch_react', 1.25, Math.random() > 0.4 ? 'mischievous' : 'excited');
      this.energyPulse = 1;
      this.saveMemory();
      if (isOffline || voiceMuted) {
        const spoke = voiceMuted ? null : homeVoiceEngine.speakCategory('mascot_tap', { force: true });
        return spoke?.text ?? TOUCH_QUIPS[Math.floor(Math.random() * TOUCH_QUIPS.length)];
      }
      void this.triggerAIReaction('mascot_tap', 'mascot_tap');
      return null;
    }

    if (this.currentBehaviour === 'bored_sigh') {
      this.activateBehaviour('look_at_player', 2.4, 'curious');
    }
    this.saveMemory();
    return null;
  }

  onLogoEvent(isTap: boolean): string | null {
    if (!this.active) return null;
    this.noInputSeconds = 0;
    if (isTap) {
      this.memory.totalInteractions += 1;
      const logoRecord: HomeInteractionRecord = { type: 'tap_logo', timestamp: Date.now() };
      this.memory.recentInteractions = [
        ...this.memory.recentInteractions,
        logoRecord,
      ].slice(-10);
      this.memory.traits.confidence = clamp(this.memory.traits.confidence + 0.015, 0.4, 0.98);
    }

    const useSurprise = isTap && Math.random() > 0.6;
    this.activateBehaviour(
      useSurprise ? 'surprise_pop' : 'logo_salute',
      1.1,
      useSurprise ? 'surprised' : 'excited'
    );
    this.energyPulse = 1;

    if (isTap) {
      this.saveMemory();
      const voiceMuted =
        !homeVoiceEngine.getConfig().enabled || homeVoiceEngine.getConfig().volume <= 0.01;
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (isOffline || voiceMuted) {
        const spoke = voiceMuted ? null : homeVoiceEngine.speakCategory('logo_tap', { force: true });
        return spoke?.text ?? TOUCH_QUIPS[Math.floor(Math.random() * TOUCH_QUIPS.length)];
      }
      void this.triggerAIReaction('logo_tap', 'logo_tap');
      return null;
    }
    this.saveMemory();
    return null;
  }

  onEarDoubleTap(activating: boolean, onPromptComplete?: (verified: boolean) => void): string {
    if (!this.active) return 'আমি শুনছি, বল!';
    this.noInputSeconds = 0;
    this.memory.totalInteractions += 1;
    this.memory.traits.curiosity = clamp(this.memory.traits.curiosity + 0.02, 0.4, 0.98);

    if (!activating) {
      this.setListening(false);
      this.cancelPendingAI();
      homeVoiceEngine.stopSpeech();
      const lang = homeVoiceEngine.resolveEffectiveLanguage();
      const offQuip =
        lang === 'bn'
          ? 'আচ্ছা, মাইক বন্ধ করলাম। দরকার হলে আবার কানে ডাবল ট্যাপ করিস!'
          : 'Mic off! Double-tap my ear anytime you wanna talk!';
      this.pendingQuip = offQuip;
      this.saveMemory();
      return offQuip;
    }

    this.setListening(true);
    this.energyPulse = 1;
    const spoke = homeVoiceEngine.speakCategory('mic_listening', {
      force: true,
      onComplete: onPromptComplete,
    });
    const lang = homeVoiceEngine.resolveEffectiveLanguage();
    const quip =
      spoke?.text ??
      (lang === 'bn' ? 'আমি শুনছি, বল!' : "I'm listening, go ahead!");
    this.pendingQuip = quip;
    this.saveMemory();
    return quip;
  }

  async askCharacterAI(
    rawTranscript: string,
    playerName?: string
  ): Promise<{
    displayText: string;
    lang: ResolvedVoiceLang;
    emotion: EyeMood;
    pose: HomeBehaviourId;
  }> {
    if (playerName?.trim()) {
      this.playerName = playerName.trim();
    }

    const clean = rawTranscript.trim();
    const lower = clean.toLowerCase();
    const hasBanglaScript = /[\u0980-\u09FF]/.test(clean);
    const hasBanglish =
      /\b(kemon|kire|ki|khobor|tui|tor|toke|tumi|tomar|apni|apnar|valo|bhalo|asi|achi|achis|ami|parbo|parsi|khela|khelbo|khelbi|khel|trap|fad|bhoy|voy|maja|moja|bhai|vai|dost|bondhu|matha|gorom|keno|kothay|bolo|bol|shun|shuno|haha|hahaha|na|haa|re|ar|eto|kiya|ache|ase|kore|kori|jabo)\b/i.test(
        lower
      );

    const effectiveLang: ResolvedVoiceLang =
      hasBanglaScript || hasBanglish
        ? 'bn'
        : clean.length > 0 && homeVoiceEngine.resolveEffectiveLanguage() === 'en'
          ? 'en'
          : homeVoiceEngine.resolveEffectiveLanguage();

    const now = Date.now();
    if (clean.length > 0) {
      this.memory.conversationHistory = [
        ...this.memory.conversationHistory,
        { role: 'player' as const, text: clean, lang: effectiveLang, timestamp: now },
      ].slice(-10);
      this.saveMemory();
    }

    if (clean.length > 0) {
      const aiReply = await this.fetchAIReply({
        trigger: 'player_question',
        lang: effectiveLang,
        playerSpeech: clean,
      });
      if (aiReply) {
        this.recordSpokenText(aiReply.message, effectiveLang, true);
        this.activateBehaviour(aiReply.pose, 2.8, aiReply.emotion);
        this.energyPulse = 0.95;
        return {
          displayText: aiReply.message,
          lang: effectiveLang,
          emotion: aiReply.emotion,
          pose: aiReply.pose,
        };
      }
    }

    // Graceful offline / fallback conversational reply using informal "তুই" style
    const localReply = this.generateConversationalReply(clean, this.playerName);
    const line = selectHomeVoiceDialogue('chat_reply', [localReply.mappedLineId]);
    const emotion = line.emotion;
    const pose = line.poseHint;
    return {
      displayText: localReply.displayText || getDialogueText(line, effectiveLang),
      lang: localReply.lang,
      emotion,
      pose,
    };
  }

  generateConversationalReply(
    rawTranscript: string,
    playerName?: string
  ): { mappedLineId: string; displayText: string; lang: 'bn' | 'en' } {
    const clean = rawTranscript.trim();
    const lower = clean.toLowerCase();
    const hasBanglaScript = /[\u0980-\u09FF]/.test(clean);
    const hasBanglish =
      /\b(kemon|kire|ki|khobor|tui|tor|toke|tumi|tomar|apni|apnar|valo|bhalo|asi|achi|achis|ami|parbo|parsi|khela|khelbo|khelbi|khel|trap|fad|bhoy|voy|maja|moja|bhai|vai|dost|bondhu|matha|gorom|keno|kothay|bolo|bol|shun|shuno|haha|hahaha|na|haa|re|ar|eto|kiya|ache|ase|kore|kori|jabo)\b/i.test(
        lower
      );

    const detectedLang: 'bn' | 'en' =
      hasBanglaScript || hasBanglish
        ? 'bn'
        : clean.length > 0
          ? 'en'
          : homeVoiceEngine.resolveEffectiveLanguage();

    const now = Date.now();
    if (clean.length > 0) {
      const last = this.memory.conversationHistory[this.memory.conversationHistory.length - 1];
      if (!last || last.role !== 'player' || last.text !== clean) {
        this.memory.conversationHistory = [
          ...this.memory.conversationHistory,
          { role: 'player' as const, text: clean, lang: detectedLang, timestamp: now },
        ].slice(-10);
      }
    }

    const pickNonRepeating = (candidates: Array<{ id: string; bn: string; en: string }>) => {
      const fresh = candidates.filter((c) => !this.memory.recentReplyIds.includes(c.id));
      const pool = fresh.length > 0 ? fresh : candidates;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.memory.recentReplyIds = [...this.memory.recentReplyIds, chosen.id].slice(-6);
      return chosen;
    };

    const nameTagBn = playerName ? `${playerName}, ` : '';
    const nameTagEn = playerName ? `${playerName}, ` : '';

    let picked: { id: string; bn: string; en: string };

    if (!clean) {
      picked = {
        id: 'chat_no_hear',
        bn: 'কী বললি ভালোমতো শুনতে পাইনি রে, আরেকবার স্পষ্ট করে বল!',
        en: "Didn't quite catch that, buddy—say it one more time!",
      };
    } else if (
      /(কেমন আছ|কি খবর|কী খবর|কিরে|kemon|khobor|how are you|what'?s up|sup|hello|hi|hey|হ্যালো|হাই|সালাম)/i.test(
        clean
      )
    ) {
      picked = pickNonRepeating([
        {
          id: 'chat_i_am_good',
          bn: `${nameTagBn}আমি তো একদম ঝাক্কাস আছি রে! তুই কেমন আছিস বল?`,
          en: `${nameTagEn}I'm doing awesome, bro! How about you?`,
        },
        {
          id: 'core_ki_khobor',
          bn: 'কিরে, কী খবর তোর?',
          en: "Yo buddy, what's up with you?",
        },
        {
          id: 'core_came_to_play',
          bn: 'কী রে! আবার খেলতে চলে এলি?',
          en: 'Hey! Back for another round?',
        },
      ]);
    } else if (/(তুই কে|কে তুই|তোর নাম|who are you|your name|what are you|tor nam)/i.test(clean)) {
      picked = {
        id: 'chat_who_am_i',
        bn: 'আমি তোর গেমের দোস্ত—আর লেভেলে তোর মাথা গরম করার ওস্তাদ!',
        en: "I'm your game buddy—and the guy about to troll you in every level!",
      };
    } else if (
      /(ভয়|কঠিন|হার|মর|পারব না|ভয়|hard|difficult|scared|lose|die|bhoy|voy|parbo na|impossible)/i.test(
        clean
      )
    ) {
      picked = pickNonRepeating([
        {
          id: 'chat_tease_scared',
          bn: 'কী রে, এখনই ভয় পেয়ে গেলি নাকি? সাহস রাখ!',
          en: 'Wait, getting nervous already? Show some guts, man!',
        },
        {
          id: 'chat_dont_worry',
          bn: 'আরে চিন্তা করিস না, দু-চারবার মরবি, তারপর তুই নিজেই প্রো হয়ে যাবি!',
          en: "Don't sweat it, man—fall a few times and you'll breeze right through!",
        },
      ]);
    } else if (/(টিপস|বুদ্ধি|ফাঁদ|কিভাবে|কীভাবে|help|tip|hint|secret|trick|trap|fad)/i.test(clean)) {
      picked = pickNonRepeating([
        {
          id: 'chat_trap_tip',
          bn: 'একটা সিক্রেট বলি—যে পথটা বেশি সহজ মনে হয়, ওখানেই কিন্তু ফাঁদ!',
          en: 'Quick secret—whichever path looks super easy is probably a trap!',
        },
        {
          id: 'chat_joke',
          bn: 'হাহা! তোকেই খুঁজছিল মাটির নিচের কাঁটাগুলো, সাবধানে লাফ দিস!',
          en: 'Haha! Even the underground spikes were asking about you—watch your jumps!',
        },
      ]);
    } else if (/(খেল|শুরু|মজা|game|play|start|fun|khel|moja|maja)/i.test(clean)) {
      picked = pickNonRepeating([
        {
          id: 'chat_lets_play',
          bn: 'চল, আজ একটু মজা করা যাক! খেলা শুরু কর তো!',
          en: "Let's have some fun today! Go hit Play!",
        },
        {
          id: 'core_how_far',
          bn: 'চল, আজ একটু মজা করা যাক!',
          en: "Come on, let's have some fun today!",
        },
      ]);
    } else if (/(হাহা|মজার|হাসি|কমেডি|haha|lol|funny|joke|prank|তোর)/i.test(clean)) {
      picked = pickNonRepeating([
        {
          id: 'chat_haha',
          bn: 'হাহা! এটা আবার কী বললি রে!',
          en: 'Haha! What on earth did you just say?!',
        },
        {
          id: 'chat_joke',
          bn: 'হাহা! তোকেই খুঁজছিল মাটির নিচের কাঁটাগুলো, সাবধানে লাফ দিস!',
          en: 'Haha! Even the underground spikes were asking about you—watch your jumps!',
        },
      ]);
    } else if (/\?|কী|কি|কেন|কোথায়|কেমনে|what|why|how|when|where/i.test(clean)) {
      picked = pickNonRepeating([
        {
          id: 'chat_understood',
          bn: 'আচ্ছা, বুঝেছি তোর কথা।',
          en: 'Alright, I hear you loud and clear!',
        },
        {
          id: 'mic_ask_me',
          bn: 'তুই কি আমাকে কোনো প্রশ্ন করতে চাস?',
          en: 'Hey, got something you wanna ask me?',
        },
        {
          id: 'chat_trap_tip',
          bn: 'একটা সিক্রেট বলি—যে পথটা বেশি সহজ মনে হয়, ওখানেই কিন্তু ফাঁদ!',
          en: 'Quick secret—whichever path looks super easy is probably a trap!',
        },
      ]);
    } else {
      picked = pickNonRepeating([
        {
          id: 'chat_understood',
          bn: 'আচ্ছা, বুঝেছি তোর কথা।',
          en: 'Alright, I hear you loud and clear!',
        },
        {
          id: 'chat_haha',
          bn: 'হাহা! এটা আবার কী বললি রে!',
          en: 'Haha! What on earth did you just say?!',
        },
        {
          id: 'mic_listen_2',
          bn: 'বল, কী বলতে চাস?',
          en: 'Talk to me, what do you wanna say?',
        },
        {
          id: 'chat_lets_play',
          bn: 'চল, আজ একটু মজা করা যাক! খেলা শুরু কর তো!',
          en: "Let's have some fun today! Go hit Play!",
        },
      ]);
    }

    const replyText = detectedLang === 'bn' ? picked.bn : picked.en;
    this.recordSpokenText(replyText, detectedLang, true);

    const emotion: EyeMood =
      picked.id === 'chat_haha' || picked.id === 'chat_lets_play'
        ? 'excited'
        : picked.id === 'chat_trap_tip' || picked.id === 'chat_tease_scared' || picked.id === 'chat_joke'
          ? 'mischievous'
          : picked.id === 'chat_no_hear'
            ? 'curious'
            : 'victory';

    this.activateBehaviour(
      picked.id === 'chat_lets_play' ? 'playful_dance' : 'touch_react',
      2.4,
      emotion
    );
    this.energyPulse = 0.9;

    return {
      mappedLineId: picked.id,
      displayText: replyText,
      lang: detectedLang,
    };
  }

  syncVoiceCue(emotion: EyeMood, poseHint: HomeBehaviourId): void {
    if (!this.active) return;
    if (
      this.currentBehaviour !== 'touch_react' &&
      this.currentBehaviour !== 'surprise_pop' &&
      this.currentBehaviour !== 'logo_salute'
    ) {
      this.activateBehaviour(poseHint, 2.6, emotion);
    } else {
      this.memory.lastExpression = emotion;
    }
    this.energyPulse = Math.max(this.energyPulse, 0.65);
  }

  consumeQuip(): string | null {
    const q = this.pendingQuip;
    this.pendingQuip = null;
    return q;
  }

  private activateBehaviour(id: HomeBehaviourId, duration: number, expression: EyeMood): void {
    this.currentBehaviour = id;
    this.behaviourTimer = 0;
    this.behaviourDuration = duration;
    this.transitionTimer = 0;
    this.memory.lastExpression = expression;
    this.memory.recentAnimations = [...this.memory.recentAnimations, id].slice(-8);
    if (id !== 'touch_react' && id !== 'surprise_pop' && id !== 'logo_salute') {
      this.memory.recentIdleBehaviours = [...this.memory.recentIdleBehaviours, id].slice(-5);
    }
  }

  private selectNextAutonomousBehaviour(): void {
    if (this.listening) {
      this.activateBehaviour('head_tilt_ponder', 4.0, 'curious');
      return;
    }

    const traits = this.memory.traits;
    const recentIdle = this.memory.recentIdleBehaviours;
    const lastIdle = recentIdle[recentIdle.length - 1];

    // If nobody interacted for > 9.5s, trigger a spontaneous AI funny comment
    if (this.noInputSeconds > 9.5 && lastIdle !== 'bored_sigh') {
      this.activateBehaviour('bored_sigh', 3.4, 'curious');
      if (this.boredQuipCooldown <= 0) {
        this.boredQuipCooldown = 14.0;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const spoke = homeVoiceEngine.speakCategory('idle');
          this.pendingQuip =
            spoke?.text ?? BORED_QUIPS[Math.floor(Math.random() * BORED_QUIPS.length)];
        } else {
          void this.triggerAIReaction('spontaneous', 'idle');
        }
      }
      return;
    }

    const candidates: Array<{
      id: HomeBehaviourId;
      baseWeight: number;
      duration: number;
      expression: EyeMood;
    }> = [
      {
        id: 'look_left_right',
        baseWeight: 26 + traits.curiosity * 28,
        duration: 3.1 + Math.random() * 1.1,
        expression: 'curious',
      },
      {
        id: 'look_at_player',
        baseWeight: 24 + traits.confidence * 22,
        duration: 2.8 + Math.random() * 1.2,
        expression: 'calm',
      },
      {
        id: 'head_tilt_ponder',
        baseWeight: 22 + traits.curiosity * 24 + traits.humor * 10,
        duration: 2.7 + Math.random() * 0.9,
        expression: 'curious',
      },
      {
        id: 'body_shift',
        baseWeight: 20 + traits.confidence * 26,
        duration: 3.0 + Math.random() * 1.0,
        expression: 'calm',
      },
      {
        id: 'funny_idle',
        baseWeight: 18 + traits.humor * 24 + traits.mischief * 22,
        duration: 2.5 + Math.random() * 0.9,
        expression: 'mischievous',
      },
      {
        id: 'playful_dance',
        baseWeight: 15 + traits.playfulness * 28 + traits.humor * 12,
        duration: 2.4 + Math.random() * 0.8,
        expression: 'victory',
      },
    ];

    const scored = candidates
      .filter((c) => c.id !== lastIdle)
      .map((c) => {
        const recentCount = recentIdle.filter((r) => r === c.id).length;
        const lastExprPenalty = c.expression === this.memory.lastExpression ? 10 : 0;
        const weight = Math.max(4, c.baseWeight - recentCount * 18 - lastExprPenalty);
        return { ...c, weight };
      });

    const totalWeight = scored.reduce((s, c) => s + c.weight, 0);
    let roll = Math.random() * totalWeight;
    let chosen = scored[0];
    for (const c of scored) {
      roll -= c.weight;
      if (roll <= 0) {
        chosen = c;
        break;
      }
    }

    this.activateBehaviour(chosen.id, chosen.duration, chosen.expression);

    if (chosen.id === 'funny_idle' && Math.random() > 0.65 && this.boredQuipCooldown <= 0) {
      this.boredQuipCooldown = 14.0;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const spoke = homeVoiceEngine.speakCategory('idle');
        this.pendingQuip =
          spoke?.text ?? FUNNY_QUIPS[Math.floor(Math.random() * FUNNY_QUIPS.length)];
      } else {
        void this.triggerAIReaction('spontaneous', 'idle');
      }
    }
  }

  tick(dt: number, elapsed: number): HomeMascotFrameOutput {
    if (!this.active) {
      return {
        active: false,
        behaviourId: 'look_at_player',
        animState: 'idle',
        eyeMood: 'calm',
        idlePersonality: 'breathe',
        personalityBlend: 1,
        energyPulse: 0,
        headTiltOffset: 0,
        lookOffsetX: 0,
        lookOffsetY: 0,
        reactTimer: 0,
        reactDuration: 1,
        popScale: 1,
        isListening: false,
        quip: null,
      };
    }

    if (!this.listening) {
      this.noInputSeconds += dt;
    }
    this.behaviourTimer += dt;
    this.transitionTimer = Math.min(this.transitionDuration, this.transitionTimer + dt);
    this.boredQuipCooldown = Math.max(0, this.boredQuipCooldown - dt);
    this.energyPulse = Math.max(0, this.energyPulse - dt * 1.15);

    if (this.behaviourTimer >= this.behaviourDuration) {
      this.selectNextAutonomousBehaviour();
    }

    const blend = smoothStep(this.transitionTimer / this.transitionDuration);
    const tNorm = clamp(this.behaviourTimer / Math.max(0.1, this.behaviourDuration), 0, 1);

    let animState: CharacterAnimState = 'idle';
    let eyeMood: EyeMood = this.memory.lastExpression;
    let idlePersonality: IdlePersonalityPose = 'breathe';
    let headTiltOffset = 0;
    let lookOffsetX = 0;
    let lookOffsetY = 0;
    let popScale = 1;

    if (this.listening) {
      idlePersonality = 'head_tilt';
      eyeMood = 'curious';
      headTiltOffset = 0.09 + Math.sin(elapsed * 2.2) * 0.03;
      lookOffsetY = -0.25;
      popScale = 1 + Math.sin(elapsed * 4.5) * 0.015;
    } else {
      switch (this.currentBehaviour) {
        case 'look_left_right':
          idlePersonality = 'look_around';
          eyeMood = 'curious';
          lookOffsetX = Math.sin(elapsed * 2.4) * 1.05;
          headTiltOffset = Math.sin(elapsed * 2.1) * 0.09;
          break;

        case 'look_at_player':
          idlePersonality = 'breathe';
          eyeMood = 'calm';
          break;

        case 'head_tilt_ponder':
          idlePersonality = 'head_tilt';
          eyeMood = 'curious';
          headTiltOffset = 0.08 * blend;
          lookOffsetY = -0.3;
          break;

        case 'body_shift':
          idlePersonality = 'arms_crossed';
          eyeMood = 'calm';
          break;

        case 'funny_idle':
          idlePersonality = 'breathe';
          eyeMood = 'mischievous';
          headTiltOffset = Math.sin(elapsed * 5.2) * 0.08;
          break;

        case 'bored_sigh':
          idlePersonality = 'arms_crossed';
          eyeMood = Math.sin(elapsed * 1.4) > 0.5 ? 'curious' : 'calm';
          headTiltOffset = -0.11;
          lookOffsetY = 0.45;
          break;

        case 'playful_dance':
          idlePersonality = 'playful_wave';
          eyeMood = 'victory';
          popScale = 1 + Math.abs(Math.sin(elapsed * 6.5)) * 0.035;
          break;

        case 'touch_react':
          animState = Math.sin(this.behaviourTimer * 4) > 0 ? 'troll_react' : 'victory';
          eyeMood = this.memory.lastExpression;
          popScale = 1 + Math.sin(tNorm * Math.PI * 2) * 0.075;
          break;

        case 'surprise_pop':
          animState = this.behaviourTimer < 0.48 ? 'jump' : 'troll_react';
          eyeMood = 'surprised';
          popScale = 1 + Math.sin(tNorm * Math.PI) * 0.11;
          headTiltOffset = Math.sin(this.behaviourTimer * 18) * 0.14;
          break;

        case 'logo_salute':
          idlePersonality = 'salute';
          eyeMood = 'excited';
          popScale = 1 + Math.sin(tNorm * Math.PI) * 0.055;
          break;
      }
    }

    const quip = this.consumeQuip();

    return {
      active: true,
      behaviourId: this.currentBehaviour,
      animState,
      eyeMood,
      idlePersonality,
      personalityBlend: blend,
      energyPulse: this.listening ? Math.max(0.45, this.energyPulse) : this.energyPulse,
      headTiltOffset,
      lookOffsetX,
      lookOffsetY,
      reactTimer: this.behaviourTimer,
      reactDuration: this.behaviourDuration,
      popScale,
      isListening: this.listening,
      quip,
    };
  }
}

export const homeCharacterBrain = new HomeCharacterBrain();
