import type { EyeMood } from './character';
import type { HomeBehaviourId } from './homeCharacterBrain';

export type ResolvedVoiceLang = 'bn' | 'en';

export type HomeDialogueCategory =
  | 'greeting'
  | 'idle'
  | 'mascot_tap'
  | 'mascot_surprise'
  | 'logo_tap'
  | 'button_touch'
  | 'audio_toggle'
  | 'language_test'
  | 'mic_listening'
  | 'chat_reply';

export interface HomeVoiceLine {
  id: string;
  category: HomeDialogueCategory;
  bn: string;
  en: string;
  emotion: EyeMood;
  poseHint: HomeBehaviourId;
  rateBn?: number;
  pitchBn?: number;
  rateEn?: number;
  pitchEn?: number;
}

export const HOME_VOICE_DIALOGUES: HomeVoiceLine[] = [
  // Core Signature Informal Male-Friend Greetings ("তুই" style)
  {
    id: 'core_came_to_play',
    category: 'greeting',
    bn: 'কী রে! আবার খেলতে চলে এলি?',
    en: 'Hey! Back for another round?',
    emotion: 'excited',
    poseHint: 'look_at_player',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'core_ki_khobor',
    category: 'greeting',
    bn: 'কিরে, কী খবর তোর?',
    en: "Yo buddy, what's up with you?",
    emotion: 'curious',
    poseHint: 'look_at_player',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'core_danger_ahead',
    category: 'greeting',
    bn: 'সাবধান! সামনে কিন্তু তোর জন্য আসল ফাঁদ পাতা আছে!',
    en: 'Watch out! Something sneaky is waiting for you ahead!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.02,
    pitchBn: 0.99,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'core_back_again',
    category: 'greeting',
    bn: 'আবার ফিরে এলি? এবার দেখা যাক কতদূর যাস!',
    en: "Back again, huh? Let's see how far you make it this time!",
    emotion: 'excited',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'core_looking',
    category: 'greeting',
    bn: 'এই যে! আমার দিকে এভাবে তাকিয়ে আছিস কেন রে?',
    en: 'Hey! Why are you staring at me like that?',
    emotion: 'curious',
    poseHint: 'look_at_player',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'core_how_far',
    category: 'greeting',
    bn: 'চল, আজ একটু মজা করা যাক!',
    en: "Come on, let's have some fun today!",
    emotion: 'excited',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },

  // Idle & Teasing Lines ("তুই" style)
  {
    id: 'core_careful',
    category: 'idle',
    bn: 'শোন, এখানে কিন্তু সবকিছু তোর ভাবনার উল্টো হবে!',
    en: 'Listen, nothing in this game works the way you think!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.01,
    pitchBn: 0.99,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'core_lose_again',
    category: 'idle',
    bn: 'আবার ট্রলের শিকার হতে এলি নাকি তুই?',
    en: 'Ready to fall for my traps again, bro?',
    emotion: 'mischievous',
    poseHint: 'body_shift',
    rateBn: 1.02,
    pitchBn: 0.99,
    rateEn: 1.02,
    pitchEn: 1.0,
  },
  {
    id: 'core_surprise_waiting',
    category: 'idle',
    bn: 'তোর জন্য দারুণ একটা চমক রেডি করে রেখেছি!',
    en: "I've got a nasty little surprise waiting just for you!",
    emotion: 'excited',
    poseHint: 'funny_idle',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'core_start_game',
    category: 'idle',
    bn: 'খেলা শুরু চাপ দে, দেখি তোর কত সাহস!',
    en: "Hit Start Game, let's see what you've actually got!",
    emotion: 'victory',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'idle_sleep',
    category: 'idle',
    bn: 'কী ভাবছিস এত?',
    en: 'What are you thinking about so hard?',
    emotion: 'curious',
    poseHint: 'bored_sigh',
    rateBn: 1.01,
    pitchBn: 1.0,
    rateEn: 1.02,
    pitchEn: 1.0,
  },
  {
    id: 'idle_waiting',
    category: 'idle',
    bn: 'ঘুমিয়ে পড়লি নাকি রে? চল শুরু কর!',
    en: 'Did you zone out, dude? Let us roll!',
    emotion: 'mischievous',
    poseHint: 'bored_sigh',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'idle_question_prompt',
    category: 'idle',
    bn: 'তুই কি আমাকে কোনো প্রশ্ন করতে চাস?',
    en: 'Got a question you wanna ask me?',
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },

  // Mascot Poke & Touch Reactions
  {
    id: 'tap_play',
    category: 'mascot_tap',
    bn: 'আমাকে খোঁচা দিচ্ছিস কেন রে? সাহস থাকলে খেল!',
    en: 'Why poke me, dude? Tap Start if you dare!',
    emotion: 'mischievous',
    poseHint: 'touch_react',
    rateBn: 1.05,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'tap_cool_head',
    category: 'mascot_tap',
    bn: 'মাথা ঠান্ডা রাখ ভাই, ভেতরে কিন্তু আসল খেলা!',
    en: 'Keep your cool, bro—the real madness is inside!',
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'tap_ready',
    category: 'mascot_tap',
    bn: 'ফাঁদগুলো কিন্তু তোকেই খুঁজছে, সাবধান থাকিস!',
    en: 'The traps are already looking for you—stay sharp!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },

  // Double-Tap Surprise Reactions
  {
    id: 'surp_whoa',
    category: 'mascot_surprise',
    bn: 'আরে! চমকে দিলি তো আমাকে!',
    en: 'Whoa! You totally caught me off guard!',
    emotion: 'surprised',
    poseHint: 'surprise_pop',
    rateBn: 1.07,
    pitchBn: 1.02,
    rateEn: 1.07,
    pitchEn: 1.02,
  },
  {
    id: 'surp_fast',
    category: 'mascot_surprise',
    bn: 'ওহো! তোর আঙুল তো বেশ ফাস্ট দেখছি রে!',
    en: 'Easy there! Quick fingers you got!',
    emotion: 'surprised',
    poseHint: 'surprise_pop',
    rateBn: 1.06,
    pitchBn: 1.01,
    rateEn: 1.06,
    pitchEn: 1.01,
  },

  // Logo Tap Reactions
  {
    id: 'logo_shine',
    category: 'logo_tap',
    bn: 'নামটা তো জোস, তাই না? মাথা গরম!',
    en: 'Pretty sick title, right? Matha Gorom!',
    emotion: 'excited',
    poseHint: 'logo_salute',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'logo_warning',
    category: 'logo_tap',
    bn: 'লোগোতে হাত দিয়ে লাভ নেই, তোর আসল পরীক্ষা লেভেলে!',
    en: "Quit admiring the logo—your real test is inside!",
    emotion: 'mischievous',
    poseHint: 'logo_salute',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },

  // Menu Button Reactions
  {
    id: 'btn_curious',
    category: 'button_touch',
    bn: 'ওই বাটনে কী খুঁজছিস তুই?',
    en: 'Ooh, curious what that button does?',
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'btn_pick',
    category: 'button_touch',
    bn: 'যেদিকেই যাস, চমক কিন্তু তোর পিছু ছাড়বে না!',
    en: 'Wherever you click, chaos is following you!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'audio_vibe',
    category: 'audio_toggle',
    bn: 'সাউন্ড ঠিকঠাক আছে তো? এবার আসল ধাক্কা সামলা!',
    en: 'Sound check feels good! Ready for some chaos?',
    emotion: 'excited',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },

  // Ear Double-Tap Microphone Listening Prompts
  {
    id: 'mic_listen_1',
    category: 'mic_listening',
    bn: 'আমি শুনছি, বল!',
    en: "I'm listening, go ahead!",
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'mic_listen_2',
    category: 'mic_listening',
    bn: 'বল, কী বলতে চাস?',
    en: 'Talk to me, what do you wanna say?',
    emotion: 'curious',
    poseHint: 'look_at_player',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'mic_ask_me',
    category: 'mic_listening',
    bn: 'তুই কি আমাকে কোনো প্রশ্ন করতে চাস?',
    en: 'Hey, got something you wanna ask me?',
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },

  // Natural Conversational Buddy Replies (Bangla, English & Banglish context)
  {
    id: 'chat_haha',
    category: 'chat_reply',
    bn: 'হাহা! এটা আবার কী বললি রে!',
    en: 'Haha! What on earth did you just say?!',
    emotion: 'excited',
    poseHint: 'funny_idle',
    rateBn: 1.05,
    pitchBn: 1.01,
    rateEn: 1.06,
    pitchEn: 1.01,
  },
  {
    id: 'chat_understood',
    category: 'chat_reply',
    bn: 'আচ্ছা, বুঝেছি তোর কথা।',
    en: 'Alright, I hear you loud and clear!',
    emotion: 'calm',
    poseHint: 'look_at_player',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'chat_i_am_good',
    category: 'chat_reply',
    bn: 'আমি তো একদম ঝাক্কাস আছি রে! তুই কেমন আছিস বল?',
    en: "I'm doing awesome, bro! How about you?",
    emotion: 'victory',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'chat_who_am_i',
    category: 'chat_reply',
    bn: 'আমি তোর গেমের দোস্ত—আর লেভেলে তোর মাথা গরম করার ওস্তাদ!',
    en: "I'm your game buddy—and the guy about to troll you in every level!",
    emotion: 'mischievous',
    poseHint: 'logo_salute',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'chat_dont_worry',
    category: 'chat_reply',
    bn: 'আরে চিন্তা করিস না, দু-চারবার মরবি, তারপর তুই নিজেই প্রো হয়ে যাবি!',
    en: "Don't sweat it, man—fall a few times and you'll breeze right through!",
    emotion: 'victory',
    poseHint: 'playful_dance',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'chat_trap_tip',
    category: 'chat_reply',
    bn: 'একটা সিক্রেট বলি—যে পথটা বেশি সহজ মনে হয়, ওখানেই কিন্তু ফাঁদ!',
    en: 'Quick secret—whichever path looks super easy is probably a trap!',
    emotion: 'mischievous',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.02,
    pitchBn: 0.99,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'chat_lets_play',
    category: 'chat_reply',
    bn: 'চল, আজ একটু মজা করা যাক! খেলা শুরু কর তো!',
    en: "Let's have some fun today! Go hit Play!",
    emotion: 'excited',
    poseHint: 'playful_dance',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'chat_tease_scared',
    category: 'chat_reply',
    bn: 'কী রে, এখনই ভয় পেয়ে গেলি নাকি? সাহস রাখ!',
    en: 'Wait, getting nervous already? Show some guts, man!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.05,
    pitchEn: 1.0,
  },
  {
    id: 'chat_no_hear',
    category: 'chat_reply',
    bn: 'কী বললি ভালোমতো শুনতে পাইনি রে, আরেকবার স্পষ্ট করে বল!',
    en: "Didn't quite catch that, buddy—say it one more time!",
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.02,
    pitchBn: 1.0,
    rateEn: 1.03,
    pitchEn: 1.0,
  },
  {
    id: 'chat_joke',
    category: 'chat_reply',
    bn: 'হাহা! তোকেই খুঁজছিল মাটির নিচের কাঁটাগুলো, সাবধানে লাফ দিস!',
    en: 'Haha! Even the underground spikes were asking about you—watch your jumps!',
    emotion: 'mischievous',
    poseHint: 'funny_idle',
    rateBn: 1.04,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },

  // Settings Test / Language Switch Lines (Strict Informal "তুই" Style)
  {
    id: 'test_ready',
    category: 'language_test',
    bn: 'কিরে, কী খবর তোর? চল, আজ একটু মজা করা যাক!',
    en: "Yo! What's up? Ready for another challenge?",
    emotion: 'excited',
    poseHint: 'playful_dance',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'test_danger',
    category: 'language_test',
    bn: 'বল, কী বলতে চাস? আমি শুনছি, বল!',
    en: "Talk to me! I'm listening, go ahead!",
    emotion: 'curious',
    poseHint: 'head_tilt_ponder',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
  {
    id: 'test_back',
    category: 'language_test',
    bn: 'কী রে! আবার খেলতে চলে এলি? হাহা! এটা আবার কী বললি রে!',
    en: 'Back again, bro? Careful—something sneaky is waiting for you!',
    emotion: 'victory',
    poseHint: 'playful_dance',
    rateBn: 1.03,
    pitchBn: 1.0,
    rateEn: 1.04,
    pitchEn: 1.0,
  },
];

const RECENT_HISTORY_LIMIT = 8;
const recentIds: string[] = [];

export function getDialogueById(id: string): HomeVoiceLine | undefined {
  return HOME_VOICE_DIALOGUES.find((d) => d.id === id);
}

export function selectHomeVoiceDialogue(
  category: HomeDialogueCategory,
  preferredIds?: string[]
): HomeVoiceLine {
  let pool = HOME_VOICE_DIALOGUES.filter((d) => d.category === category);

  if (category === 'greeting') {
    pool = HOME_VOICE_DIALOGUES.filter(
      (d) => d.category === 'greeting' || d.id === 'core_surprise_waiting'
    );
  } else if (category === 'idle') {
    pool = HOME_VOICE_DIALOGUES.filter(
      (d) =>
        d.category === 'idle' ||
        d.id === 'core_looking' ||
        d.id === 'core_danger_ahead' ||
        d.id === 'core_ki_khobor'
    );
  }

  if (preferredIds && preferredIds.length > 0) {
    const prefMatches = pool.filter((d) => preferredIds.includes(d.id));
    if (prefMatches.length > 0) pool = prefMatches;
  }

  if (pool.length === 0) {
    pool = HOME_VOICE_DIALOGUES;
  }

  const fresh = pool.filter((d) => !recentIds.includes(d.id));
  const candidates =
    fresh.length > 0 ? fresh : pool.filter((d) => d.id !== recentIds[recentIds.length - 1]);
  const finalPool = candidates.length > 0 ? candidates : pool;

  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  recentIds.push(picked.id);
  if (recentIds.length > RECENT_HISTORY_LIMIT) {
    recentIds.shift();
  }
  return picked;
}

export function getDialogueText(line: HomeVoiceLine, lang: ResolvedVoiceLang): string {
  return lang === 'bn' ? line.bn : line.en;
}

export function getDialogueAudioUrl(lineId: string, lang: ResolvedVoiceLang): string {
  return `/audio/voices/${lang}/${lineId}.mp3`;
}
