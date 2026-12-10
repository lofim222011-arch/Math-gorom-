import type { VictoryAnimationStyle, VictoryCharacterReaction } from './types';

export interface VictoryStyleConfig {
  id: VictoryAnimationStyle;
  titleBn: string;
  subtitleBn: string;
  isRare: boolean;
  primaryGold: string;
  crimsonAccent: string;
  emeraldAccent: string;
  confettiPalette: string[];
  glowRgba: string;
  beamColor: string;
  cameraZoom: number;
}

export const VICTORY_STYLE_META: Record<VictoryAnimationStyle, VictoryStyleConfig> = {
  golden_celebration: {
    id: 'golden_celebration',
    titleBn: 'সোনালী উদ্‌যাপন',
    subtitleBn: 'স্বর্ণালী বিজয় উৎসব',
    isRare: false,
    primaryGold: '#facc15',
    crimsonAccent: '#ff2e4c',
    emeraldAccent: '#22ff88',
    confettiPalette: ['#facc15', '#fde047', '#ff2e4c', '#fb923c', '#ffffff'],
    glowRgba: 'rgba(250, 204, 21, 0.34)',
    beamColor: 'rgba(250, 204, 21, 0.24)',
    cameraZoom: 1.21,
  },
  royal_crimson: {
    id: 'royal_crimson',
    titleBn: 'রাজকীয় ক্রিমসন বিজয় ★',
    subtitleBn: 'বিরল রাজকীয় ক্রিমসন মহিমা',
    isRare: true,
    primaryGold: '#fbbf24',
    crimsonAccent: '#e11d48',
    emeraldAccent: '#fda4af',
    confettiPalette: ['#e11d48', '#ff2e4c', '#fbbf24', '#fef08a', '#ffffff'],
    glowRgba: 'rgba(225, 29, 72, 0.38)',
    beamColor: 'rgba(225, 29, 72, 0.26)',
    cameraZoom: 1.26,
  },
  cinematic_light: {
    id: 'cinematic_light',
    titleBn: 'সিনেমাটিক আলোর বিস্ফোরণ',
    subtitleBn: 'আলোকচ্ছটায় অবিস্মরণীয় জয়',
    isRare: false,
    primaryGold: '#fde047',
    crimsonAccent: '#f43f5e',
    emeraldAccent: '#22ff88',
    confettiPalette: ['#ffffff', '#22ff88', '#facc15', '#38bdf8', '#ff2e4c'],
    glowRgba: 'rgba(253, 224, 71, 0.32)',
    beamColor: 'rgba(255, 255, 255, 0.24)',
    cameraZoom: 1.25,
  },
  funny_troll: {
    id: 'funny_troll',
    titleBn: 'মজার ট্রল উদ্‌যাপন',
    subtitleBn: 'জিতেও ডেভিলের খোচা!',
    isRare: false,
    primaryGold: '#fbbf24',
    crimsonAccent: '#ff2e4c',
    emeraldAccent: '#a855f7',
    confettiPalette: ['#ff2e4c', '#a855f7', '#facc15', '#fb7185', '#22ff88'],
    glowRgba: 'rgba(255, 46, 76, 0.32)',
    beamColor: 'rgba(168, 85, 247, 0.22)',
    cameraZoom: 1.19,
  },
  character_dance: {
    id: 'character_dance',
    titleBn: 'হিরোর মজার নাচ',
    subtitleBn: 'তালে তালে চ্যাম্পিয়ন স্টাইল!',
    isRare: false,
    primaryGold: '#facc15',
    crimsonAccent: '#ff4d6d',
    emeraldAccent: '#34d399',
    confettiPalette: ['#22ff88', '#facc15', '#ff2e4c', '#38bdf8', '#e879f9'],
    glowRgba: 'rgba(52, 211, 153, 0.3)',
    beamColor: 'rgba(34, 255, 136, 0.22)',
    cameraZoom: 1.22,
  },
  surprise_victory: {
    id: 'surprise_victory',
    titleBn: 'অপ্রত্যাশিত ট্রল বিজয়',
    subtitleBn: 'ফাঁদগুলোও থ হয়ে তাকিয়ে আছে!',
    isRare: false,
    primaryGold: '#fcd34d',
    crimsonAccent: '#ff2e4c',
    emeraldAccent: '#38bdf8',
    confettiPalette: ['#38bdf8', '#facc15', '#ff2e4c', '#ffffff', '#22ff88'],
    glowRgba: 'rgba(56, 189, 248, 0.3)',
    beamColor: 'rgba(252, 211, 77, 0.22)',
    cameraZoom: 1.23,
  },
  perfect_celebration: {
    id: 'perfect_celebration',
    titleBn: 'নিখুঁত বিজয় উৎসব ★',
    subtitleBn: 'শূন্য মৃত্যুতে অবিশ্বাস্য পারফরম্যান্স!',
    isRare: true,
    primaryGold: '#fde047',
    crimsonAccent: '#ff2e4c',
    emeraldAccent: '#22ff88',
    confettiPalette: ['#22ff88', '#fde047', '#ffffff', '#38bdf8', '#fbbf24'],
    glowRgba: 'rgba(34, 255, 136, 0.36)',
    beamColor: 'rgba(253, 224, 71, 0.26)',
    cameraZoom: 1.26,
  },
  legendary_victory: {
    id: 'legendary_victory',
    titleBn: 'কিংবদন্তি স্বর্ণালী বিজয় ★',
    subtitleBn: 'বিরল লেজেন্ডারি সম্মান!',
    isRare: true,
    primaryGold: '#fbbf24',
    crimsonAccent: '#e11d48',
    emeraldAccent: '#22ff88',
    confettiPalette: ['#fbbf24', '#fef08a', '#e11d48', '#ff2e4c', '#ffffff', '#c084fc'],
    glowRgba: 'rgba(251, 191, 36, 0.4)',
    beamColor: 'rgba(251, 191, 36, 0.3)',
    cameraZoom: 1.28,
  },
};

interface VictoryRoastTemplate {
  template: string;
  reactionMood: VictoryCharacterReaction;
  tag?: 'zero_death' | 'high_deaths' | 'fast' | 'general';
}

const VICTORY_ROAST_POOL: VictoryRoastTemplate[] = [
  { template: 'বাহ {NAME}! অবশেষে বুদ্ধি কাজ করল!', reactionMood: 'surprised', tag: 'general' },
  { template: 'আজকে ভাগ্য তোর পক্ষে ছিল, {NAME}!', reactionMood: 'mischievous', tag: 'general' },
  { template: 'কী ব্যাপার {NAME}! আজকে তোকে হারানো গেল না!', reactionMood: 'surprised', tag: 'general' },
  { template: 'এত কষ্ট করে জিতলি? বাহ {NAME}!', reactionMood: 'mischievous', tag: 'general' },
  { template: 'আজকের জন্য বেঁচে গেলি, {NAME}!', reactionMood: 'mischievous', tag: 'general' },
  { template: 'নিজেকে খুব চালাক ভাবছিস, তাই না {NAME}?', reactionMood: 'mischievous', tag: 'general' },
  { template: 'জিতেছিস ঠিকই {NAME}, কিন্তু পরের লেভেলে দেখা হবে!', reactionMood: 'excited', tag: 'general' },
  { template: 'এই প্রথম তোকে দেখে Trap-গুলোও অবাক, {NAME}!', reactionMood: 'surprised', tag: 'general' },
  { template: 'অভিনন্দন {NAME}! এবার অহংকার করিস না!', reactionMood: 'mischievous', tag: 'general' },
  { template: 'ভুল করে জিতে গেলি নাকি {NAME}?', reactionMood: 'surprised', tag: 'general' },
  { template: 'দরজাটা তোর ওপর দয়া করে খুলেছে, {NAME}!', reactionMood: 'mischievous', tag: 'general' },
  { template: 'লেভেল {LEVEL} শেষ! কিন্তু তোর মাথা গরম এখনো শুরুই হয়নি {NAME}!', reactionMood: 'excited', tag: 'general' },
  { template: 'একবারও না মরে জিতলি?! হ্যাক করিসনি তো {NAME}?', reactionMood: 'surprised', tag: 'zero_death' },
  { template: 'শূন্য মৃত্যু?! আজকে ডেভিল ব্রেইন নিজেই লজ্জা পেল {NAME}!', reactionMood: 'surprised', tag: 'zero_death' },
  { template: '{DEATHS} বার মরে অবশেষে জিতলি—তোর ধৈর্যকে সালাম {NAME}!', reactionMood: 'victory', tag: 'high_deaths' },
  { template: 'মাটি কামড়ে পড়ে ছিলি বলেই আজকে জিতলি, {NAME}!', reactionMood: 'excited', tag: 'high_deaths' },
  { template: 'এত স্পিডে দৌড়ে গেলি যে ফাঁদও ঘুমিয়ে ছিল, {NAME}!', reactionMood: 'surprised', tag: 'fast' },
];

// Clean fallback mood normalization
function normalizeMood(mood: string): VictoryCharacterReaction {
  if (mood === 'surprised' || mood === 'mischievous' || mood === 'excited' || mood === 'victory') {
    return mood;
  }
  return 'mischievous';
}

class VictoryManager {
  private lastStyle: VictoryAnimationStyle | null = null;
  private recentRoastTemplates: string[] = [];
  private readonly roastHistoryLimit = 9;

  selectVictoryAnimationStyle(opts: {
    levelId: number;
    deathsThisLevel: number;
    timeTakenSec: number;
  }): VictoryAnimationStyle {
    const commonStyles: VictoryAnimationStyle[] = [
      'golden_celebration',
      'cinematic_light',
      'funny_troll',
      'character_dance',
      'surprise_victory',
    ];

    const isZeroDeath = opts.deathsThisLevel === 0;
    const isMilestone = opts.levelId % 10 === 0;
    const isFast = opts.timeTakenSec > 0 && opts.timeTakenSec < 12;

    // Special Perfect Completion Celebration when clearing cleanly with zero deaths
    if (isZeroDeath && this.lastStyle !== 'perfect_celebration' && Math.random() < (isFast ? 0.68 : 0.52)) {
      this.lastStyle = 'perfect_celebration';
      return 'perfect_celebration';
    }

    // Rare Legendary Golden or Royal Crimson variation (special & never back-to-back)
    const rareChance = isZeroDeath ? 0.28 : isMilestone ? 0.26 : 0.14;
    if (
      this.lastStyle !== 'legendary_victory' &&
      this.lastStyle !== 'royal_crimson' &&
      Math.random() < rareChance
    ) {
      const rarePick: VictoryAnimationStyle =
        Math.random() < 0.52 ? 'legendary_victory' : 'royal_crimson';
      this.lastStyle = rarePick;
      return rarePick;
    }

    const candidates = commonStyles.filter((s) => s !== this.lastStyle);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? 'golden_celebration';
    this.lastStyle = chosen;
    return chosen;
  }

  selectVictoryTrollRoast(opts: {
    playerName: string;
    levelId: number;
    deathsThisLevel: number;
    timeTakenSec: number;
  }): { message: string; reactionMood: VictoryCharacterReaction } {
    const cleanName = (opts.playerName || '').trim() || 'বীর';
    const isZeroDeath = opts.deathsThisLevel === 0;
    const isHighDeaths = opts.deathsThisLevel >= 5;
    const isFast = opts.timeTakenSec > 0 && opts.timeTakenSec < 8.5;

    let preferredPool = VICTORY_ROAST_POOL.filter((entry) => {
      if (this.recentRoastTemplates.includes(entry.template)) return false;
      if (isZeroDeath && entry.tag === 'zero_death') return true;
      if (isHighDeaths && entry.tag === 'high_deaths') return true;
      if (isFast && entry.tag === 'fast') return true;
      return entry.tag === 'general';
    });

    // Occasionally prioritize a special contextual line when eligible
    const specialCandidates = preferredPool.filter((e) => e.tag !== 'general');
    if (specialCandidates.length > 0 && Math.random() < 0.45) {
      preferredPool = specialCandidates;
    }

    if (preferredPool.length === 0) {
      preferredPool = VICTORY_ROAST_POOL.filter((e) => !this.recentRoastTemplates.includes(e.template));
    }
    if (preferredPool.length === 0) {
      preferredPool = VICTORY_ROAST_POOL;
    }

    const picked = preferredPool[Math.floor(Math.random() * preferredPool.length)];
    this.recentRoastTemplates.push(picked.template);
    if (this.recentRoastTemplates.length > this.roastHistoryLimit) {
      this.recentRoastTemplates.shift();
    }

    const formatted = picked.template
      .replaceAll('{NAME}', cleanName)
      .replaceAll('{LEVEL}', String(opts.levelId))
      .replaceAll('{DEATHS}', String(opts.deathsThisLevel));

    return {
      message: formatted,
      reactionMood: normalizeMood(picked.reactionMood),
    };
  }

  resetHistory(): void {
    this.lastStyle = null;
    this.recentRoastTemplates = [];
  }
}

export const victoryManager = new VictoryManager();

export function formatVictoryTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  if (safe < 60) {
    return `${safe.toFixed(1)}s`;
  }
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}m ${rem.toFixed(1)}s`;
}
