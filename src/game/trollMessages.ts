import type { DeathReason, PrankCategoryId } from './types';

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
  prankCategoryId?: PrankCategoryId;
  prankVariationTitle?: string;
  evolutionScore?: number;
}

const GENERAL_TROLL_TEMPLATES = [
  'কিরে {NAME}, আবার ধরা খেলি! 😂',
  'এইবারও বুদ্ধি কাজে লাগল না, {NAME}?',
  'একই ভুল বারবার করিস কেন, {NAME}?',
  'ভাবছিলি এবার জিতবি, {NAME}?',
  'তোর জন্য নতুন ফাঁদ তৈরি হচ্ছে, {NAME}!',
  'কিরে {NAME}, নতুন ম্যাপেও একই অবস্থা! 😂',
  'এই লেভেল তোকে ছাড়বে না, {NAME}!',
  'আবার ভুল রাস্তা ধরলি, {NAME}!',
  'এতক্ষণ খেলেও শিক্ষা হলো না, {NAME}?',
  'ওস্তাদ, লাফটা তো দিলি—কিন্তু বুদ্ধিটা কোথায়?',
  'এই লেভেলেই তোর মাথা গরম, {NAME}?',
  'দরজা সামনে ছিল, তবুও হারলি {NAME}!',
  'তুই খেলছিস, নাকি গেম তোকে খেলাচ্ছে {NAME}?',
  'এত আত্মবিশ্বাস নিয়ে ঢুকেছিলি কেন, {NAME}?',
  'আরেকটু হলেই হতো—নাহ, তোর দ্বারা হতো না {NAME}!',
  '{NAME}, তোর হাত কি কাঁপছে নাকি?',
  'দেখ {NAME}, গেমটা হাসছে তোর দিকে তাকিয়ে!',
  'এত সোজা ফাঁদে কেউ পা দেয়, {NAME}?',
  'ধৈর্য ধর {NAME}, পরের বার ফন্দি আরও গভীর!',
  'ভাই {NAME}, এই গেম তোর ধৈর্যের শেষ পরীক্ষা নিচ্ছে!',
];

const AI_ADAPTED_TEMPLATES = [
  'এই গেমটা তোর খেলার ধরন বুঝে ফেলেছে, {NAME}! 🧠',
  'তুই প্রতিবার একই ছন্দে লাফাস, {NAME}—ডেভিল ব্রেইন ধরে ফেলেছে!',
  'তোর পরবর্তী চাল আগেই অনুমান করে ফেলেছিল ফাঁদটা, {NAME}! 😈',
  'একটা ফাঁদ আরেকটাকে তোর খবর পাঠিয়ে দিয়েছিল, {NAME}!',
  'একই রুট বারবার নিলে গেম তো চাল পাল্টাবেই, {NAME}!',
  'তোর আগের মৃত্যু দেখেই এই নতুন চক্রান্ত বানানো হয়েছে, {NAME}!',
];

const CATEGORY_TROLL_TEMPLATES: Record<PrankCategoryId, string[]> = {
  invisible_trap: [
    'চোখে দেখা যায় না—তাই বলে ফাঁদ ছিল না ভাবলি {NAME}?',
    'অদৃশ্য কাঁটার ওপর ঠিক পা ফেলেছিস, সাবাস {NAME}!',
  ],
  fake_exit: [
    'চকচকে দরজা দেখলেই ঢুকে পড়বি, {NAME}? ওটা ছিল টোপ!',
    'আসল দরজা সরানো হয়েছে—এবার খুঁজতে থাক {NAME}!',
  ],
  disappearing_platform: [
    'পায়ের নিচের মাটি বিশ্বাসঘাতকতা করল, {NAME}!',
    'দাঁড়ানোর সময় ফুরিয়ে গেছিল, খেয়াল করেছিস {NAME}?',
  ],
  moving_platform: [
    'প্ল্যাটফর্মটা তোকে দেখেই উল্টো ঘুরল, {NAME}! 😂',
    'চলন্ত সেতুর তাল ধরতে পারলি না তো, {NAME}!',
  ],
  false_checkpoint: [
    'সবুজ পতাকা দেখেই নিরাপদ ভাবলি {NAME}? বেইমান চেকপয়েন্ট!',
    'সেভ করার বদলে নিজেই সেভ হয়ে গেলি ফাঁদে, {NAME}!',
  ],
  environmental_transformation: [
    'আবহাওয়াও তোর বিরুদ্ধে চলে গেছে, {NAME}!',
    'এক ঝটকা বাতাসেই তোর প্ল্যান উড়ে গেল, {NAME}!',
  ],
  fake_safe_zone: [
    'বিশ্রাম নেওয়ার জায়গাটাই ছিল সবচেয়ে বড় ফাঁদ, {NAME}!',
    'শান্ত দেখেই শান্তি পাবি ভেবেছিলি {NAME}?',
  ],
  unexpected_route: [
    'চেনা রাস্তাটাই এবার অচেনা হয়ে গেছে, {NAME}!',
    'সোজা পথ ছেড়ে একটু বাঁয়ে-ডানে ভাবলি না কেন {NAME}?',
  ],
  gravity_puzzle: [
    'মাথা উল্টে গেছে নাকি জগত উল্টে গেছে, {NAME}?',
    'নিউটনও তোর এই পতন দেখে হাসত, {NAME}!',
    'হালকা নাকি ভারী গ্রেভিটি—হিসাব গুলিয়ে ফেললি তো {NAME}!',
  ],
  timing_deception: [
    'ঠিক এক সেকেন্ডের ভুলে খেলা শেষ, {NAME}!',
    'তোর টাইমিং আর গেমের ফাঁদ—দুইয়ে মিলে দারুণ জুটি {NAME}!',
  ],
  multi_stage_trap: [
    'একটা বাঁচালি তো পরেরটা ধরে ফেলল, কেমন লাগল {NAME}?',
    'বহু-ধাপের চক্রান্তে একেবারে বন্দী হয়ে গেলি, {NAME}!',
  ],
  fake_victory: [
    'জিতে গেলি ভেবে নাচছিলি {NAME}? এখনো ঢের বাকি!',
    'বিজয়ের হাসি থামিয়ে দিলাম তো, {NAME}! 😈',
  ],
  illusion: [
    'চোখের ধাঁধায় পড়ে আসল পথ হারালে এমনই হয়, {NAME}!',
    'যা দেখছিস সব সত্যি না, {NAME}—এটাই মায়াজাল!',
    'নকল ছায়া আর বাঁকা দৃষ্টিকোণ দেখে পা ফসকে গেল নাকি, {NAME}?',
  ],
  character_control: [
    'হাত উল্টো চললে মাথাও গরম হয়, তাই না {NAME}?',
    'বাম-ডান গুলিয়ে ফেলেছিস নাকি {NAME}?',
  ],
  ai_coordinated: [
    'সব ফাঁদ মিলে তোর বিরুদ্ধে ষড়যন্ত্র করেছে, {NAME}!',
    'এআই নেটওয়ার্ক এবার তোকে এক ইঞ্চিও ছাড় দেয়নি, {NAME}!',
  ],
  hidden_alternate_route: [
    'আসল পথ তো লুকানো ছিল, সোজা পথে মরতে গেলি কেন {NAME}?',
    'চোখের আড়ালের শর্টকাটটা খুঁজে পাসনি, {NAME}!',
  ],
  unexpected_level_transition: [
    'এক মুহূর্তে সব নিয়ম বদলে গেল, ধরতে পারলি {NAME}?',
    'ম্যাপটা তোর সামনেই রূপ বদলেছে, {NAME}!',
  ],
  reverse_expectation: [
    'যা আশা করেছিলি তার ঠিক উল্টোটাই হয়েছে, {NAME}!',
    'গেম তোর প্রতিটি অনুমান উল্টে দিয়েছে, {NAME}!',
  ],
};

const CONTEXTUAL_TROLL_TEMPLATES: Record<DeathReason, string[]> = {
  spike: [
    'কাঁটাটা দেখতে পাসনি, নাকি জড়িয়ে ধরতে গেলি {NAME}?',
    'ওস্তাদ, কাঁটার ওপর পা দিলে একটু ব্যথা তো লাগবেই!',
    'চোখ খুলে লাফ দে {NAME}, অন্ধকারেও কাঁটা চকচক করে!',
  ],
  pit: [
    'নিচে কি গুপ্তধন লুকানো ছিল, {NAME}?',
    'প্ল্যাটফর্ম শেষ হয়ে গেছিল, খেয়াল করেছিস {NAME}?',
    'গ্রেভিটি তোকে খুব ভালোবাসে, {NAME}!',
  ],
  fake_door: [
    'হা হা! নকল দরজায় কড়া নাড়লি, {NAME}!',
    'সব চকচকে দরজা আসল হয় না, {NAME}!',
    'আবার ভুল রাস্তা ধরলি {NAME}—ওটা তো ফাঁদ ছিল! 😂',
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
  '{DEATHS} বার মরেও হাল ছাড়িসনি {NAME}—কিন্তু লেভেল {LEVEL} তোকে ছাড়বে না!',
  'এতক্ষণ খেলেও শিক্ষা হলো না, {NAME}? ({DEATHS} মৃত্যু!)',
  '{NAME}, {TIER} মোডে {DEATHS} বার হারাটা কিন্তু রেকর্ডের দিকে যাচ্ছে! 😂',
];

const QUICK_FAIL_TEMPLATES = [
  'বাহ {NAME}! ৩ সেকেন্ডও টিকলি না! ⚡',
  'স্পিডরান করছিস নাকি মরার, {NAME}? 😂',
  'শুরু হতে না হতেই শেষ, {NAME}!',
];

const SLOW_PROGRESS_TEMPLATES = [
  'এত আস্তে খেলে লাভ নেই {NAME}, নতুন ফাঁদ ঠিকই ধরবে!',
  'লেভেল {LEVEL}-এর {PCT}% এসে শেষ হয়ে গেলি, {NAME}! 😢',
  'আর মাত্র একটু পথ বাকি ছিল রে {NAME}!',
];

const LEVEL_CLEAR_ROASTS = [
  'বাহ {NAME}! অবশেষে বুদ্ধি কাজ করল!',
  'আজকে ভাগ্য তোর পক্ষে ছিল, {NAME}!',
  'কী ব্যাপার {NAME}! আজকে তোকে হারানো গেল না!',
  'এত কষ্ট করে জিতলি? বাহ {NAME}!',
  'আজকের জন্য বেঁচে গেলি, {NAME}!',
  'নিজেকে খুব চালাক ভাবছিস, তাই না {NAME}?',
  'জিতেছিস ঠিকই {NAME}, কিন্তু পরের লেভেলে দেখা হবে!',
  'এই প্রথম তোকে দেখে Trap-গুলোও অবাক, {NAME}!',
  'অভিনন্দন {NAME}! এবার অহংকার করিস না!',
  'ভুল করে জিতে গেলি নাকি {NAME}?',
];

const IDLE_TAUNTS = [
  'ঘুমিয়ে পড়লি নাকি {NAME}?',
  'পা নড়া {NAME}, নইলে ছাদ থেকে কিছু পড়বে!',
  'চিন্তা করে লাভ নেই, ফাঁদ তো লুকানোই আছে!',
];

class TrollDeck {
  private lastMessages: string[] = [];
  private readonly historyLimit = 28;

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

    // Build priority pools while respecting anti-repetition across 28 recent calls
    const categoryPool = ctx.prankCategoryId ? CATEGORY_TROLL_TEMPLATES[ctx.prankCategoryId] ?? [] : [];
    const availableCategory = categoryPool.filter((t) => !this.lastMessages.includes(t));

    const roll = Math.random();
    if (availableCategory.length > 0 && roll < 0.36) {
      return this.pickFromPool(availableCategory, ctx);
    }
    if (ctx.aiHabitDetected && roll < 0.52) {
      const availAi = AI_ADAPTED_TEMPLATES.filter((t) => !this.lastMessages.includes(t));
      if (availAi.length > 0) return this.pickFromPool(availAi, ctx);
    }
    if (timeSec < 3.2 && roll < 0.6) {
      const availQuick = QUICK_FAIL_TEMPLATES.filter((t) => !this.lastMessages.includes(t));
      if (availQuick.length > 0) return this.pickFromPool(availQuick, ctx);
    }
    if (deathsHere >= 4 && roll < 0.65) {
      const availAtt = ATTEMPT_TROLL_TEMPLATES.filter((t) => !this.lastMessages.includes(t));
      if (availAtt.length > 0) return this.pickFromPool(availAtt, ctx);
    }
    if ((pct >= 72 || timeSec > 32) && roll < 0.68) {
      const availSlow = SLOW_PROGRESS_TEMPLATES.filter((t) => !this.lastMessages.includes(t));
      if (availSlow.length > 0) return this.pickFromPool(availSlow, ctx);
    }
    if (roll < 0.78 && CONTEXTUAL_TROLL_TEMPLATES[ctx.reason]?.length > 0) {
      const availCtx = CONTEXTUAL_TROLL_TEMPLATES[ctx.reason].filter((t) => !this.lastMessages.includes(t));
      if (availCtx.length > 0) return this.pickFromPool(availCtx, ctx);
    }

    const combinedFallback = [
      ...GENERAL_TROLL_TEMPLATES,
      ...AI_ADAPTED_TEMPLATES,
      ...categoryPool,
      ...(CONTEXTUAL_TROLL_TEMPLATES[ctx.reason] ?? []),
    ];
    return this.pickFromPool(combinedFallback, ctx);
  }

  getLevelClearRoast(playerName: string): string {
    return this.pickFromPool(LEVEL_CLEAR_ROASTS, { playerName });
  }

  getIdleTaunt(playerName: string): string {
    return this.pickFromPool(IDLE_TAUNTS, { playerName });
  }

  resetHistory(): void {
    this.lastMessages = [];
  }
}

export const trollDeck = new TrollDeck();
