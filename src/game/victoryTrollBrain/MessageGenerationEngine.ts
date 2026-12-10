import type { VictoryCharacterReaction } from '../types';
import type { ConversationMemory, VictoryHumorStyle, VictoryMessageLength } from './ConversationMemory';
import type { AnalyzedVictoryContext } from './GameContextAnalyzer';
import type { RepetitionDetector } from './RepetitionDetector';

export interface GeneratedTrollMessage {
  message: string;
  emotion: VictoryCharacterReaction;
  humorStyle: string;
  lengthStyle: VictoryMessageLength;
  source: 'gemini_ai' | 'offline_fallback';
  model: string;
  unavailableReason: string | null;
}

function getApiBase(): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return (env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
  } catch {
    return '';
  }
}

/**
 * Composes a real-fact-grounded, informal "তুই" Bengali fallback ONLY when online Gemini AI
 * cannot be reached or quota/key is unavailable. Never fabricates unverified gameplay numbers.
 */
function buildOfflineContextualLine(
  ctx: AnalyzedVictoryContext,
  recentMessages: string[],
  lengthStyle: VictoryMessageLength
): { message: string; emotion: VictoryCharacterReaction; humorStyle: VictoryHumorStyle } {
  const name = ctx.playerName;
  const timeStr = `${ctx.completionTimeSec.toFixed(1)} সেকেন্ড`;
  const hasTraps = ctx.trapTypesEncountered.length > 0;
  const firstTrap = hasTraps ? ctx.trapTypesEncountered[0] : '';

  const candidates: Array<{
    message: string;
    emotion: VictoryCharacterReaction;
    humorStyle: VictoryHumorStyle;
  }> = [];

  if (ctx.deathsThisLevel === 0) {
    candidates.push({
      message:
        lengthStyle === 'expressive'
          ? `আরে ${name}! লেভেল ${ctx.levelId}-এ একবারও না মরে ${timeStr}-এ বেরিয়ে গেলি? তোর এই চালাকি দেখে আমার ফাঁদগুলোও ভাবনায় পড়ে গেছে!`
          : `${name}, লেভেল ${ctx.levelId}-এ শূন্য মৃত্যু? তুই তো আজ ভেলকি দেখালি!`,
      emotion: 'surprised',
      humorStyle: 'shocked_ai',
    });
  } else {
    candidates.push({
      message:
        lengthStyle === 'expressive'
          ? `কী রে ${name}, ${ctx.attemptsCount} চেষ্টায় আর ${timeStr} সময় নিয়ে অবশেষে লেভেল ${ctx.levelId} জিতলি! এতক্ষণ কী পিকনিক করছিলি নাকি?`
          : `${name}, ${ctx.attemptsCount} চেষ্টার পর অবশেষে লেভেল ${ctx.levelId} পার হলি—বাহ!`,
      emotion: 'mischievous',
      humorStyle: 'sarcastic',
    });
  }

  if (hasTraps) {
    candidates.push({
      message: `দেখলি তো ${name}, "${firstTrap}" সামলেও ${timeStr}-এ জিতে গেলি—পরের লেভেলে কিন্তু আরও মজা অপেক্ষা করছে!`,
      emotion: 'excited',
      humorStyle: 'playful_tease',
    });
  }

  if (ctx.victoryStyle === 'royal_crimson' || ctx.victoryStyle === 'legendary_victory') {
    candidates.push({
      message: `${name}, রাজকীয় স্টাইলে লেভেল ${ctx.levelId} পার করলি! ${timeStr}-এ এমন বিরল জয় দেখে তো আমিও থতমত খেয়ে গেলাম!`,
      emotion: 'victory',
      humorStyle: 'proud_frenemy',
    });
  }

  if (ctx.isNewBestTime) {
    candidates.push({
      message: `${name}! ${timeStr}-এ লেভেল ${ctx.levelId}-এর নতুন রেকর্ড গড়লি—কিন্তু অহংকার করিস না, পরের ফাঁদগুলো তোর জন্য তৈরি!`,
      emotion: 'victory',
      humorStyle: 'proud_frenemy',
    });
  }

  const picked =
    candidates.find((c) => !recentMessages.includes(c.message)) ??
    candidates[Math.floor(Math.random() * candidates.length)];

  return picked;
}

/**
 * MessageGenerationEngine:
 * Connects securely to the server Gemini proxy (/api/victory-troll/generate), enforces
 * anti-repetition via RepetitionDetector, and gracefully falls back offline when needed.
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
    const recentMessages = this.memory.getRecentMessages(10);
    const { humorStyle, lengthStyle } = this.memory.pickNextHumorStyle(ctx.paceAssessment);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offline = buildOfflineContextualLine(ctx, recentMessages, lengthStyle);
      return {
        message: offline.message,
        emotion: offline.emotion,
        humorStyle: offline.humorStyle,
        lengthStyle,
        source: 'offline_fallback',
        model: 'offline-local',
        unavailableReason: 'ইন্টারনেট সংযোগ নেই — অফলাইন মোডে বার্তা তৈরি হয়েছে।',
      };
    }

    const endpoint = `${getApiBase()}/api/victory-troll/generate`;
    let lastError: string | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            playerName: ctx.playerName,
            levelId: ctx.levelId,
            levelTitle: ctx.levelTitle,
            worldNameBn: ctx.worldNameBn,
            difficultyNameBn: ctx.difficultyNameBn,
            completionTimeSec: ctx.completionTimeSec,
            attemptsCount: ctx.attemptsCount,
            deathsThisLevel: ctx.deathsThisLevel,
            totalDeaths: ctx.totalDeaths,
            secretsFound: ctx.secretsFound,
            isNewBestTime: ctx.isNewBestTime,
            victoryStyle: ctx.victoryStyle,
            isRareVictory: ctx.isRareVictory,
            playstyle: ctx.playstyle,
            paceAssessment: ctx.paceAssessment,
            trapTypesEncountered: ctx.trapTypesEncountered,
            recentEliminationReasons: ctx.recentEliminationReasons,
            requestedHumorStyle: humorStyle,
            requestedLength: lengthStyle,
            recentMessages,
            avoidNotice:
              attempt > 0
                ? 'Your previous draft resembled a recent joke. Write a completely different angle and opening.'
                : '',
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          emotion?: VictoryCharacterReaction;
          humorStyle?: string;
          lengthStyle?: VictoryMessageLength;
          model?: string;
          error?: string;
        };

        if (!res.ok || !data.message) {
          lastError =
            data.error === 'MISSING_API_KEY'
              ? 'সার্ভারে AI কী সেট করা নেই — অফলাইন উত্তর দেখানো হচ্ছে।'
              : data.error === 'RESOURCE_EXHAUSTED' || res.status === 429
                ? 'AI ব্যবহারের সীমা পূর্ণ হয়েছে — অফলাইন উত্তর দেখানো হচ্ছে।'
                : 'AI সার্ভার থেকে সাড়া মেলেনি — অফলাইন উত্তর দেখানো হচ্ছে।';
          break;
        }

        const rep = this.detector.check(data.message, recentMessages);
        if (rep.isRepeated && attempt === 0) {
          // Re-prompt once for genuine novelty
          continue;
        }

        return {
          message: data.message,
          emotion: data.emotion ?? 'mischievous',
          humorStyle: data.humorStyle ?? humorStyle,
          lengthStyle: data.lengthStyle ?? lengthStyle,
          source: 'gemini_ai',
          model: data.model ?? 'gemini-4-hydrogen',
          unavailableReason: null,
        };
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          throw err;
        }
        lastError = 'নেটওয়ার্ক সংযোগ পাওয়া যায়নি — অফলাইন উত্তর দেখানো হচ্ছে।';
        break;
      }
    }

    const offline = buildOfflineContextualLine(ctx, recentMessages, lengthStyle);
    return {
      message: offline.message,
      emotion: offline.emotion,
      humorStyle: offline.humorStyle,
      lengthStyle,
      source: 'offline_fallback',
      model: 'offline-local',
      unavailableReason: lastError ?? 'AI সেবা সাময়িকভাবে অনুপলব্ধ।',
    };
  }
}
