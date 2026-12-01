import type { DeathReason } from './types';

export interface TrollContext {
  reason: DeathReason;
  playerName: string;
  levelId?: number;
  deathsThisLevel?: number;
  totalDeaths?: number;
  timeTakenSec?: number;
  difficultyNameBn?: string;
  progressPct?: number;
  aiHabitDetected?: boolean;
  aiDecision?: string;
}

const GENERAL_TROLL_TEMPLATES = [
  'কিরে {NAME}, নতুন ম্যাপেও একই অবস্থা! 😂',
  'এই লেভেল তোকে ছাড়বে না, {NAME}!',
  'আবার ভুল রাস্তা ধরলি, {NAME}!',
  'এতক্ষণ খেলেও শিক্ষা হলো না, {NAME}?',
  'ওস্তাদ, লাফটা তো দিলি—কিন্তু বুদ্ধিটা কোথায়?',
  'এই লেভেলেই তোর মাথা গরম?',
  'দরজা সামনে ছিল, তবুও হারলি!',
  'তুই খেলছিস, নাকি গেম তোকে খেলাচ্ছে?',
  'এত আত্মবিশ্বাস নিয়ে ঢুকেছিলি কেন, {NAME}?',
  'আরেকটু হলেই হতো—নাহ, হতো না!',
  '{NAME}, তোর হাত কি কাঁপছে নাকি?',
  'দেখ, গেমটা হাসছে তোর দিকে তাকিয়ে!',
  'এত সোজা ফাঁদে কেউ পা দেয়, {NAME}?',
  'ধৈর্য ধর {NAME}, আরও বড় ম্যাপ অপেক্ষা করছে!',
  'ভাই, এই গেমটা তোর ধৈর্যের শেষ পরীক্ষা নিচ্ছে!',
];

const AI_ADAPTED_TEMPLATES = [
  'এই গেমটা তোর খেলার ধরন বুঝে ফেলেছে, {NAME}! 🧠',
  'তুই প্রতিবার একই ছন্দে লাফাস, {NAME}—এআই সেটা ধরে ফেলেছে!',
  'তোর পরবর্তী চাল আগেই অনুমান করে ফেলেছিল ফাঁদটা, {NAME}! 😈',
  'একটা ফাঁদ আরেকটাকে তোর খবর পাঠিয়ে দিয়েছিল, {NAME}!',
  'একই রুট বারবার নিলে গেম তো চালাকি করবেই, {NAME}!',
];

const CONTEXTUAL_TROLL_TEMPLATES: Record<DeathReason, string[]> = {
  spike: [
    'কাঁটাটা দেখতে পাসনি, নাকি জড়িয়ে ধরতে গেলি {NAME}?',
    'ওস্তাদ, কাঁটার ওপর পা দিলে একটু ব্যথা তো লাগবেই!',
    'চোখ খুলে লাফ দে {NAME}, অন্ধকারেও কাঁটা চকচক করে!',
  ],
  pit: [
    'নিচে কি গুপ্তধন লুকানো ছিল, {NAME}?',
    'প্ল্যাটফর্ম শেষ হয়ে গেছিল, খেয়াল করেছিস?',
    'গ্রেভিটি তোকে খুব ভালোবাসে, {NAME}!',
  ],
  fake_door: [
    'হা হা! নকল দরজায় কড়া নাড়লি, {NAME}!',
    'সব চকচকে দরজা আসল হয় না, {NAME}!',
    'আবার ভুল রাস্তা ধরলি—ওটা তো ফাঁদ ছিল! 😂',
  ],
  troll_button: [
    'লাল বোতাম দেখলেই টিপতে হবে? সাবাস {NAME}!',
    'বোতামটা তোকে নিজের ফাঁদেই ফেলে দিল, {NAME}!',
  ],
  troll_checkpoint: [
    'চেকপয়েন্ট ভেবেছিলি? ওটা আসলে তোর যমদূত, {NAME}!',
    'সাহায্য ভেবে ফাঁদে পা দিলি {NAME}!',
  ],
  falling_trap: [
    'মাথার ওপর আকাশ ভেঙে পড়ল নাকি, {NAME}?',
    'পা আর মাথার দুদিকেই বিপদ, {NAME}!',
  ],
  jump_trap: [
    'একই জায়গায় বারবার লাফালে গেম তো বুঝে যাবেই, {NAME}!',
    'বেশি লাফালাফি করলে এমনই হয়, {NAME}!',
  ],
  idle_anvil: [
    'দাঁড়িয়ে ভাবছিলি কেন? গেম অপেক্ষা করে না, {NAME}!',
    'ঘুমিয়ে পড়েছিলি নাকি {NAME}? 😂',
  ],
  boss: [
    'ফাইনাল বস কি তোকে চা-বিস্কুট খাওয়াল, {NAME}?',
    'শেষ মুহূর্তে এসেও ঠকে গেলি, {NAME}!',
  ],
  hidden_trap: [
    'কোথায় ফাঁদ আছে কিছুই বুঝতে পারলি না, তাই না {NAME}? 😂',
    'একদম অদৃশ্য ফাঁদে পা দিলি, {NAME}! সাবধান!',
    'নিরাপদ ভেবে পা রাখলি, আর গেম তোকে উড়িয়ে দিল {NAME}!',
    'দেখে তো পুরো সাধারণ মনে হচ্ছিল... ওটাই ছিল আসল ধোঁকা, {NAME}!',
  ],
};

const ATTEMPT_TROLL_TEMPLATES = [
  'কিরে {NAME}, একই লেভেলে {DEATHS} বার?! মাথা ঠান্ডা রাখ!',
  '{DEATHS} বার মরেও হাল ছাড়িসনি—কিন্তু লেভেল {LEVEL} তোকে ছাড়বে না!',
  'এতক্ষণ খেলেও শিক্ষা হলো না, {NAME}? ({DEATHS} মৃত্যু!)',
  '{NAME}, {TIER} মোডে {DEATHS} বার হারাটা কিন্তু রেকর্ডের দিকে যাচ্ছে! 😂',
];

const QUICK_FAIL_TEMPLATES = [
  'বাহ {NAME}! ৩ সেকেন্ডও টিকলি না! ⚡',
  'স্পিডরান করছিস নাকি মরার, {NAME}? 😂',
  'শুরু হতে না হতেই শেষ, {NAME}!',
];

const SLOW_PROGRESS_TEMPLATES = [
  'এত আস্তে খেলে লাভ নেই {NAME}, ফাঁদ ঠিকই ধরবে!',
  'লেভেল {LEVEL}-এর {PCT}% এসে শেষ হয়ে গেলি, {NAME}! 😢',
  'আর মাত্র একটু পথ বাকি ছিল রে {NAME}!',
];

const LEVEL_CLEAR_ROASTS = [
  'এইবার বেঁচে গেলি, {NAME}!',
  'বাহ {NAME}, কোনোমতে পার হলি! পরের ম্যাপটা আরও বড় ও ভয়ংকর।',
  'জিতেছিস ভেবে খুশি হস না, পরের জগতে আসল ট্রল অপেক্ষা করছে!',
  'ভুল করে জিতে গেলি নাকি {NAME}?',
  'ঠিক আছে, মানলাম একটু বুদ্ধি আছে... কিন্তু পরের লেভেলে দেখা হবে!',
  'লেভেল পার হলি বটে, কিন্তু তোর আসল ধৈর্যের পরীক্ষা এখনো শুরুই হয়নি {NAME}!',
];

const IDLE_TAUNTS = [
  'ঘুমিয়ে পড়লি নাকি {NAME}?',
  'পা নড়া {NAME}, নইলে ছাদ থেকে কিছু পড়বে!',
  'চিন্তা করে লাভ নেই, ফাঁদ তো লুকানোই আছে!',
];

class TrollDeck {
  private lastMessages: string[] = [];
  private readonly historyLimit = 14;

  private pickFromPool(pool: string[], ctx: Partial<TrollContext>): string {
    const cleanName = (ctx.playerName || '').trim() || 'বীর';
    const available = pool.filter((tpl) => !this.lastMessages.includes(tpl));
    const candidates = available.length > 0 ? available : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    this.lastMessages.push(chosen);
    if (this.lastMessages.length > this.historyLimit) {
      this.lastMessages.shift();
    }

    return chosen
      .replaceAll('{NAME}', cleanName)
      .replaceAll('{DEATHS}', String(ctx.deathsThisLevel ?? 1))
      .replaceAll('{LEVEL}', String(ctx.levelId ?? 1))
      .replaceAll('{TIER}', ctx.difficultyNameBn ?? 'ট্রল')
      .replaceAll('{PCT}', String(Math.round(ctx.progressPct ?? 50)));
  }

  getDeathMessage(
    reasonOrCtx: DeathReason | TrollContext,
    playerNameFallback = 'বীর'
  ): string {
    const ctx: TrollContext =
      typeof reasonOrCtx === 'string'
        ? { reason: reasonOrCtx, playerName: playerNameFallback }
        : reasonOrCtx;

    const deathsHere = ctx.deathsThisLevel ?? 1;
    const timeSec = ctx.timeTakenSec ?? 10;
    const pct = ctx.progressPct ?? 0;

    // Smart contextual routing
    const roll = Math.random();
    if (ctx.aiHabitDetected && roll < 0.34) {
      return this.pickFromPool(AI_ADAPTED_TEMPLATES, ctx);
    }
    if (timeSec < 3.2 && roll < 0.48) {
      return this.pickFromPool(QUICK_FAIL_TEMPLATES, ctx);
    }
    if (deathsHere >= 4 && roll < 0.4) {
      return this.pickFromPool(ATTEMPT_TROLL_TEMPLATES, ctx);
    }
    if ((pct >= 72 || timeSec > 32) && roll < 0.38) {
      return this.pickFromPool(SLOW_PROGRESS_TEMPLATES, ctx);
    }
    if (roll < 0.65 && CONTEXTUAL_TROLL_TEMPLATES[ctx.reason]?.length > 0) {
      return this.pickFromPool(CONTEXTUAL_TROLL_TEMPLATES[ctx.reason], ctx);
    }
    return this.pickFromPool(GENERAL_TROLL_TEMPLATES, ctx);
  }

  getLevelClearRoast(playerName: string): string {
    return this.pickFromPool(LEVEL_CLEAR_ROASTS, { playerName });
  }

  getIdleTaunt(playerName: string): string {
    return this.pickFromPool(IDLE_TAUNTS, { playerName });
  }
}

export const trollDeck = new TrollDeck();
