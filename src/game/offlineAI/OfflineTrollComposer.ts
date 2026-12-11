import type { EyeMood } from '../character';
import type { HomeBehaviourId } from '../homeCharacterBrain';
import type { VictoryCharacterReaction } from '../types';
import type { AnalyzedVictoryContext } from '../victoryTrollBrain/GameContextAnalyzer';
import type { VictoryHumorStyle, VictoryMessageLength } from '../victoryTrollBrain/ConversationMemory';
import type { RepetitionDetector } from '../victoryTrollBrain/RepetitionDetector';
import type {
  LearnedPlayerPreferences,
  OfflineConversationTurn,
} from './OfflineMemoryStore';

export interface HomeOfflineComposeInput {
  trigger:
    | 'greeting'
    | 'returning_home'
    | 'spontaneous'
    | 'player_question'
    | 'mascot_tap'
    | 'mascot_surprise'
    | 'logo_tap'
    | 'logo_intro';
  lang: 'bn' | 'en';
  playerName?: string;
  playerSpeech?: string;
  stats: {
    unlockedLevel: number;
    totalDeaths: number;
    completedCount: number;
  };
  conversationHistory: OfflineConversationTurn[];
  recentSpokenTexts: string[];
  recentReplyIds: string[];
  preferences: LearnedPlayerPreferences;
}

export interface HomeOfflineComposeResult {
  message: string;
  emotion: EyeMood;
  pose: HomeBehaviourId;
  mappedAssetId: string | null;
  matchedTopic: string;
}

function pickFresh<T>(
  items: T[],
  avoidTexts: string[],
  extractText: (item: T) => string
): T {
  const avoidLower = new Set(avoidTexts.map((t) => t.trim().toLowerCase()));
  const fresh = items.filter((it) => !avoidLower.has(extractText(it).trim().toLowerCase()));
  const pool = fresh.length > 0 ? fresh : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generates contextual, fact-grounded, informal "তুই/তোর" Bengali & playful English dialogue
 * completely offline using actual game context, conversation memory, and repetition checks.
 */
export function composeOfflineVictoryTroll(opts: {
  ctx: AnalyzedVictoryContext;
  recentMessages: string[];
  humorStyle: VictoryHumorStyle;
  lengthStyle: VictoryMessageLength;
  detector: RepetitionDetector;
}): {
  message: string;
  emotion: VictoryCharacterReaction;
  humorStyle: VictoryHumorStyle;
  suggestedVoiceAssetId: string;
} {
  const { ctx, recentMessages, humorStyle, lengthStyle, detector } = opts;
  const name = ctx.playerName || 'বীর';
  const timeStr = `${ctx.completionTimeSec.toFixed(1)} সেকেন্ড`;
  const attempts = ctx.attemptsCount;
  const deaths = ctx.deathsThisLevel;
  const hasTraps = ctx.trapTypesEncountered.length > 0;
  const trap = hasTraps ? ctx.trapTypesEncountered[0] : '';

  const pool: Array<{
    message: string;
    emotion: VictoryCharacterReaction;
    style: VictoryHumorStyle;
    assetId: string;
  }> = [];

  // 1. Flawless zero-death / speedrun angle
  if (deaths === 0) {
    pool.push(
      {
        message:
          lengthStyle === 'expressive'
            ? `আরে ${name}! লেভেল ${ctx.levelId}-এ একবারও না মরে ${timeStr}-এ বেরিয়ে গেলি? তোর এই চালাকি দেখে আমার ফাঁদগুলোও ভাবনায় পড়ে গেছে!`
            : `${name}, লেভেল ${ctx.levelId}-এ শূন্য মৃত্যু? তুই তো আজ ভেলকি দেখালি!`,
        emotion: 'surprised',
        style: 'shocked_ai',
        assetId: 'surp_whoa',
      },
      {
        message: `কী স্পিড রে ${name}! ${timeStr}-এ একটাও মৃত্যু ছাড়া লেভেল ${ctx.levelId} শেষ? দাড়া, পরের লেভেলে তোর ছন্দ ভাঙছি!`,
        emotion: 'surprised',
        style: 'dramatic_surprise',
        assetId: 'surp_fast',
      }
    );
  }

  // 2. Grueling comeback angle (only when deaths >= 4)
  if (deaths >= 4) {
    pool.push(
      {
        message:
          lengthStyle === 'expressive'
            ? `কী রে ${name}, ${attempts} চেষ্টায় আর ${timeStr} সময় নিয়ে অবশেষে লেভেল ${ctx.levelId} জিতলি! এতক্ষণ কী ফাঁদগুলোর সাথে গল্প করছিলি নাকি?`
            : `${name}, ${attempts} বারের মাথায় অবশেষে লেভেল ${ctx.levelId} পার হলি—বাহ!`,
        emotion: 'mischievous',
        style: 'sarcastic',
        assetId: 'chat_dont_worry',
      },
      {
        message: `অবশেষে ${name}! ${deaths} বার মাটিতে গড়াগড়ি খেয়ে ${timeStr}-এ দরজা খুঁজে পেলি? ধৈর্য আছে বটে তোর!`,
        emotion: 'mischievous',
        style: 'friendly_roast',
        assetId: 'core_back_again',
      }
    );
  } else if (deaths >= 1) {
    pool.push({
      message: `বাহ ${name}! ${attempts} চেষ্টাতেই ${timeStr}-এ লেভেল ${ctx.levelId} পার—ভাগ্য আজ তোর দিকে একটু নরম ছিল মনে হয়!`,
      emotion: 'mischievous',
      style: 'playful_tease',
      assetId: 'chat_haha',
    });
  }

  // 3. Trap-aware commentary using REAL encountered traps
  if (hasTraps) {
    pool.push({
      message: `দেখলি তো ${name}, "${trap}" সামলেও ${timeStr}-এ জিতে গেলি—পরের লেভেলে কিন্তু আরও চালাক ফাঁদ অপেক্ষা করছে!`,
      emotion: 'excited',
      style: 'playful_tease',
      assetId: 'core_surprise_waiting',
    });
  }

  // 4. Record or Rare Victory angle
  if (ctx.isNewBestTime) {
    pool.push({
      message: `${name}! ${timeStr}-এ লেভেল ${ctx.levelId}-এর নতুন সেরা সময় গড়লি—কিন্তু অহংকার করিস না, পরের মোড়ে চমক আছে!`,
      emotion: 'victory',
      style: 'proud_frenemy',
      assetId: 'surp_fast',
    });
  }

  if (ctx.isRareVictory) {
    pool.push({
      message: `${name}, কী রাজকীয় ফিনিশ দিলি রে লেভেল ${ctx.levelId}-এ! ${timeStr}-এর এই জয় দেখে তো আমিও অবাক!`,
      emotion: 'victory',
      style: 'dramatic_surprise',
      assetId: 'logo_shine',
    });
  }

  // 5. Secrets or pace angle
  if (ctx.secretsFound > 0) {
    pool.push({
      message: `আরে গোয়েন্দা ${name}! ${ctx.secretsFound}টি গোপন পথ খুঁজে ${timeStr}-এ লেভেল ${ctx.levelId} জিতে নিলি? চোখ তো বেশ ধারালো!`,
      emotion: 'excited',
      style: 'proud_frenemy',
      assetId: 'chat_trap_tip',
    });
  }

  // 6. General fallback always grounded in real levelId & time
  pool.push({
    message: `চমৎকার ${name}! লেভেল ${ctx.levelId} তো ${timeStr}-এ পার করে দিলি, দেখি পরের ধাপে কতদূর টিকিস!`,
    emotion: 'mischievous',
    style: humorStyle,
    assetId: 'core_how_far',
  });

  // Rank candidates by repetition avoidance & preferred humorStyle
  let best = pool[0];
  let bestScore = -999;

  for (const cand of pool) {
    const rep = detector.check(cand.message, recentMessages);
    let score = rep.isRepeated ? -200 : 100 - rep.highestSimilarity * 100;
    if (cand.style === humorStyle) score += 25;
    score += Math.random() * 14;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return {
    message: best.message,
    emotion: best.emotion,
    humorStyle: best.style,
    suggestedVoiceAssetId: best.assetId,
  };
}

export function composeOfflineHomeReply(input: HomeOfflineComposeInput): HomeOfflineComposeResult {
  const {
    trigger,
    lang,
    playerName,
    playerSpeech,
    stats,
    conversationHistory,
    recentSpokenTexts,
  } = input;

  const cleanSpeech = (playerSpeech || '').trim();
  const lower = cleanSpeech.toLowerCase();
  const nameTag = playerName?.trim() ? `${playerName.trim()}, ` : '';
  const nameOnly = playerName?.trim() || 'দোস্ত';

  // Handle Logo Intro sequence
  if (trigger === 'logo_intro') {
    const introPool =
      lang === 'bn'
        ? [
            {
              msg: `${nameTag}দৌড়ে চলে এলাম! মাথা গরম-এর আসল ফাঁদ সামলাতে পারবি তো?`,
              assetId: 'logo_shine',
            },
            {
              msg: `ওই দেখ মাথা গরম! আজকে তোর ধৈর্যের আসল পরীক্ষা হবে রে ${nameOnly}!`,
              assetId: 'logo_warning',
            },
            {
              msg: `তৈরি তো ${nameOnly}? চল, মাথা গরম-এ তোর বুদ্ধি দেখা যাক!`,
              assetId: 'core_how_far',
            },
          ]
        : [
            {
              msg: `${nameTag}made it just in time! Ready to survive Matha Gorom traps?`,
              assetId: 'logo_shine',
            },
            {
              msg: `Right beside the title—step into Matha Gorom if you dare!`,
              assetId: 'logo_warning',
            },
          ];
    const picked = pickFresh(introPool, recentSpokenTexts, (i) => i.msg);
    return {
      message: picked.msg,
      emotion: 'excited',
      pose: 'logo_salute',
      mappedAssetId: picked.assetId,
      matchedTopic: 'logo_intro',
    };
  }

  // Handle Spoken / Conversational Player Input (Bengali, English, or Banglish)
  if (trigger === 'player_question') {
    if (!cleanSpeech) {
      return {
        message:
          lang === 'bn'
            ? 'কী বললি ভালোমতো শুনতে পাইনি রে, আরেকবার স্পষ্ট করে বল!'
            : "Didn't quite catch that, buddy—say it one more time!",
        emotion: 'curious',
        pose: 'head_tilt_ponder',
        mappedAssetId: 'chat_no_hear',
        matchedTopic: 'unclear_speech',
      };
    }

    // Check recent player turns so character remembers context
    const prevPlayerTurns = conversationHistory.filter((t) => t.role === 'player');
    const isRepeatQuestion =
      prevPlayerTurns.length >= 2 &&
      prevPlayerTurns[prevPlayerTurns.length - 2]?.text.toLowerCase() === lower;

    if (isRepeatQuestion) {
      return {
        message:
          lang === 'bn'
            ? `একই কথা দুবার জিজ্ঞেস করলি কেন রে ${nameOnly}? মাথা কি এখনই গরম হয়ে গেল?`
            : `Asking me twice already, ${nameOnly}? Wait till you see the traps inside!`,
        emotion: 'mischievous',
        pose: 'funny_idle',
        mappedAssetId: 'chat_haha',
        matchedTopic: 'memory_repeat',
      };
    }

    if (
      /(কেমন আছ|কি খবর|কী খবর|কিরে|kemon|khobor|how are you|what'?s up|sup|hello|hi|hey|হ্যালো|হাই|সালাম)/i.test(
        cleanSpeech
      )
    ) {
      const options =
        lang === 'bn'
          ? [
              {
                msg: `${nameTag}আমি তো একদম ঝাক্কাস আছি রে! তুই কেমন আছিস বল?`,
                assetId: 'chat_i_am_good',
              },
              {
                msg: `কিরে ${nameOnly}, কী খবর তোর? নতুন লেভেলে যাবি নাকি?`,
                assetId: 'core_ki_khobor',
              },
            ]
          : [
              {
                msg: `${nameTag}I'm doing awesome, bro! How about you?`,
                assetId: 'chat_i_am_good',
              },
              {
                msg: `Yo ${nameOnly}, what's up? Ready to dodge some sneaky traps?`,
                assetId: 'core_ki_khobor',
              },
            ];
      const chosen = pickFresh(options, recentSpokenTexts, (i) => i.msg);
      return {
        message: chosen.msg,
        emotion: 'victory',
        pose: 'playful_dance',
        mappedAssetId: chosen.assetId,
        matchedTopic: 'greeting_chat',
      };
    }

    if (/(তুই কে|কে তুই|তোর নাম|who are you|your name|what are you|tor nam)/i.test(cleanSpeech)) {
      return {
        message:
          lang === 'bn'
            ? 'আমি তোর গেমের দোস্ত—আর লেভেলে তোর মাথা গরম করার ওস্তাদ!'
            : "I'm your game buddy—and the guy about to troll you in every level!",
        emotion: 'mischievous',
        pose: 'logo_salute',
        mappedAssetId: 'chat_who_am_i',
        matchedTopic: 'identity',
      };
    }

    if (
      /(ভয়|কঠিন|হার|মর|পারব না|ভয়|hard|difficult|scared|lose|die|bhoy|voy|parbo na|impossible)/i.test(
        cleanSpeech
      )
    ) {
      const options =
        lang === 'bn'
          ? [
              {
                msg: 'আরে চিন্তা করিস না, দু-চারবার মরবি, তারপর তুই নিজেই প্রো হয়ে যাবি!',
                assetId: 'chat_dont_worry',
              },
              {
                msg: 'কী রে, এখনই ভয় পেয়ে গেলি নাকি? সাহস রাখ!',
                assetId: 'chat_tease_scared',
              },
            ]
          : [
              {
                msg: "Don't sweat it, man—fall a few times and you'll breeze right through!",
                assetId: 'chat_dont_worry',
              },
              {
                msg: 'Wait, getting nervous already? Show some guts, man!',
                assetId: 'chat_tease_scared',
              },
            ];
      const chosen = pickFresh(options, recentSpokenTexts, (i) => i.msg);
      return {
        message: chosen.msg,
        emotion: 'mischievous',
        pose: 'funny_idle',
        mappedAssetId: chosen.assetId,
        matchedTopic: 'encouragement_tease',
      };
    }

    if (
      /(টিপস|বুদ্ধি|ফাঁদ|কিভাবে|কীভাবে|help|tip|hint|secret|trick|trap|fad)/i.test(cleanSpeech)
    ) {
      const options =
        lang === 'bn'
          ? [
              {
                msg: 'একটা সিক্রেট বলি—যে পথটা বেশি সহজ মনে হয়, ওখানেই কিন্তু ফাঁদ!',
                assetId: 'chat_trap_tip',
              },
              {
                msg: 'হাহা! তোকেই খুঁজছিল মাটির নিচের কাঁটাগুলো, সাবধানে লাফ দিস!',
                assetId: 'chat_joke',
              },
            ]
          : [
              {
                msg: 'Quick secret—whichever path looks super easy is probably a trap!',
                assetId: 'chat_trap_tip',
              },
              {
                msg: 'Haha! Even the underground spikes were asking about you—watch your jumps!',
                assetId: 'chat_joke',
              },
            ];
      const chosen = pickFresh(options, recentSpokenTexts, (i) => i.msg);
      return {
        message: chosen.msg,
        emotion: 'mischievous',
        pose: 'head_tilt_ponder',
        mappedAssetId: chosen.assetId,
        matchedTopic: 'trap_tips',
      };
    }

    if (/(লেভেল|মৃত্যু|রেকর্ড|স্কোর|level|death|score|record|stats)/i.test(cleanSpeech)) {
      return {
        message:
          lang === 'bn'
            ? `তুই এখন লেভেল ${stats.unlockedLevel}-এ আছিস আর মোট ${stats.totalDeaths} বার ফাঁদে পড়েছিস—এবার আরও সাবধানে খেল!`
            : `You're on level ${stats.unlockedLevel} with ${stats.totalDeaths} wipeouts so far—keep your eyes open!`,
        emotion: 'curious',
        pose: 'look_at_player',
        mappedAssetId: 'core_how_far',
        matchedTopic: 'player_stats',
      };
    }

    if (/(খেল|শুরু|মজা|game|play|start|fun|khel|moja|maja)/i.test(cleanSpeech)) {
      return {
        message:
          lang === 'bn'
            ? 'চল, আজ একটু মজা করা যাক! খেলা শুরু কর তো!'
            : "Let's have some fun today! Go hit Play!",
        emotion: 'excited',
        pose: 'playful_dance',
        mappedAssetId: 'chat_lets_play',
        matchedTopic: 'start_play',
      };
    }

    if (/(হাহা|মজার|হাসি|কমেডি|haha|lol|funny|joke|prank|তোর)/i.test(cleanSpeech)) {
      return {
        message:
          lang === 'bn'
            ? 'হাহা! এটা আবার কী বললি রে!'
            : 'Haha! What on earth did you just say?!',
        emotion: 'excited',
        pose: 'funny_idle',
        mappedAssetId: 'chat_haha',
        matchedTopic: 'laugh',
      };
    }

    const fallbackPool =
      lang === 'bn'
        ? [
            { msg: 'আচ্ছা, বুঝেছি তোর কথা।', assetId: 'chat_understood' },
            { msg: 'তুই কি আমাকে কোনো প্রশ্ন করতে চাস?', assetId: 'idle_question_prompt' },
            { msg: 'হাহা! এটা আবার কী বললি রে!', assetId: 'chat_haha' },
          ]
        : [
            { msg: 'Alright, I hear you loud and clear!', assetId: 'chat_understood' },
            { msg: 'Got a question you wanna ask me?', assetId: 'idle_question_prompt' },
            { msg: 'Haha! What on earth did you just say?!', assetId: 'chat_haha' },
          ];
    const chosen = pickFresh(fallbackPool, recentSpokenTexts, (i) => i.msg);
    return {
      message: chosen.msg,
      emotion: 'curious',
      pose: 'look_at_player',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'general_chat',
    };
  }

  // Handle Greetings, Return-from-game, Mascot Taps, Logo Taps, Idle Comments
  if (trigger === 'returning_home') {
    const pool =
      lang === 'bn'
        ? [
            {
              msg: `আবার ফিরে এলি ${nameOnly}? লেভেল ${stats.unlockedLevel} কিন্তু এখনো অপেক্ষা করছে!`,
              assetId: 'core_back_again',
            },
            {
              msg: `কী রে ${nameOnly}! আবার খেলতে চলে এলি?`,
              assetId: 'core_came_to_play',
            },
          ]
        : [
            {
              msg: `Back again, ${nameOnly}? Level ${stats.unlockedLevel} is still waiting!`,
              assetId: 'core_back_again',
            },
            {
              msg: `Hey ${nameOnly}! Ready for another round?`,
              assetId: 'core_came_to_play',
            },
          ];
    const chosen = pickFresh(pool, recentSpokenTexts, (i) => i.msg);
    return {
      message: chosen.msg,
      emotion: 'excited',
      pose: 'playful_dance',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'returning_home',
    };
  }

  if (trigger === 'greeting') {
    const pool =
      lang === 'bn'
        ? [
            { msg: 'কীরে, কী খবর তোর?', assetId: 'core_ki_khobor' },
            {
              msg: 'সাবধান! সামনে কিন্তু তোর জন্য আসল ফাঁদ পাতা আছে!',
              assetId: 'core_danger_ahead',
            },
            { msg: 'চল, আজ একটু মজা করা যাক!', assetId: 'core_how_far' },
          ]
        : [
            { msg: "Yo buddy, what's up with you?", assetId: 'core_ki_khobor' },
            {
              msg: 'Watch out! Something sneaky is waiting for you ahead!',
              assetId: 'core_danger_ahead',
            },
            { msg: "Come on, let's have some fun today!", assetId: 'core_how_far' },
          ];
    const chosen = pickFresh(pool, recentSpokenTexts, (i) => i.msg);
    return {
      message: chosen.msg,
      emotion: 'excited',
      pose: 'look_at_player',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'greeting',
    };
  }

  if (trigger === 'mascot_surprise') {
    const chosen = pickFresh(
      lang === 'bn'
        ? [
            { msg: 'আরে! চমকে দিলি তো আমাকে!', assetId: 'surp_whoa' },
            { msg: 'ওহো! তোর আঙুল তো বেশ ফাস্ট দেখছি রে!', assetId: 'surp_fast' },
          ]
        : [
            { msg: 'Whoa! You totally caught me off guard!', assetId: 'surp_whoa' },
            { msg: 'Easy there! Quick fingers you got!', assetId: 'surp_fast' },
          ],
      recentSpokenTexts,
      (i) => i.msg
    );
    return {
      message: chosen.msg,
      emotion: 'surprised',
      pose: 'surprise_pop',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'mascot_surprise',
    };
  }

  if (trigger === 'mascot_tap') {
    const chosen = pickFresh(
      lang === 'bn'
        ? [
            { msg: 'আমাকে খোঁচা দিচ্ছিস কেন রে? সাহস থাকলে খেল!', assetId: 'tap_play' },
            { msg: 'মাথা ঠান্ডা রাখ ভাই, ভেতরে কিন্তু আসল খেলা!', assetId: 'tap_cool_head' },
            { msg: 'ফাঁদগুলো কিন্তু তোকেই খুঁজছে, সাবধান থাকিস!', assetId: 'tap_ready' },
          ]
        : [
            { msg: 'Why poke me, dude? Tap Start if you dare!', assetId: 'tap_play' },
            { msg: 'Keep your cool, bro—the real madness is inside!', assetId: 'tap_cool_head' },
            { msg: 'The traps are already looking for you—stay sharp!', assetId: 'tap_ready' },
          ],
      recentSpokenTexts,
      (i) => i.msg
    );
    return {
      message: chosen.msg,
      emotion: 'mischievous',
      pose: 'touch_react',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'mascot_tap',
    };
  }

  if (trigger === 'logo_tap') {
    const chosen = pickFresh(
      lang === 'bn'
        ? [
            { msg: 'নামটা তো জোস, তাই না? মাথা গরম!', assetId: 'logo_shine' },
            { msg: 'লোগোতে হাত দিয়ে লাভ নেই, তোর আসল পরীক্ষা লেভেলে!', assetId: 'logo_warning' },
          ]
        : [
            { msg: 'Pretty sick title, right? Matha Gorom!', assetId: 'logo_shine' },
            { msg: "Quit admiring the logo—your real test is inside!", assetId: 'logo_warning' },
          ],
      recentSpokenTexts,
      (i) => i.msg
    );
    return {
      message: chosen.msg,
      emotion: 'excited',
      pose: 'logo_salute',
      mappedAssetId: chosen.assetId,
      matchedTopic: 'logo_tap',
    };
  }

  // Spontaneous idle banter
  const idleChosen = pickFresh(
    lang === 'bn'
      ? [
          { msg: 'ঘুমিয়ে পড়লি নাকি রে? চল শুরু কর!', assetId: 'idle_waiting' },
          { msg: 'তুই কি আমাকে কোনো প্রশ্ন করতে চাস?', assetId: 'idle_question_prompt' },
          { msg: 'আবার ট্রলের শিকার হতে এলি নাকি তুই?', assetId: 'core_lose_again' },
        ]
      : [
          { msg: 'Did you zone out, dude? Let us roll!', assetId: 'idle_waiting' },
          { msg: 'Got a question you wanna ask me?', assetId: 'idle_question_prompt' },
          { msg: 'Ready to fall for my traps again, bro?', assetId: 'core_lose_again' },
        ],
    recentSpokenTexts,
    (i) => i.msg
  );
  return {
    message: idleChosen.msg,
    emotion: 'curious',
    pose: 'head_tilt_ponder',
    mappedAssetId: idleChosen.assetId,
    matchedTopic: 'spontaneous',
  };
}
