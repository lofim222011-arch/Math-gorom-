import { soundEngine } from '../audio';
import type { EyeMood } from '../character';
import {
  bengaliVoiceManager,
  type ResolvedVoiceLang,
} from './BengaliVoiceManager';

export type GameplayActionKind = 'running' | 'jumping' | 'falling' | 'winning' | 'losing';

interface ActionVoiceReaction {
  assetId: string;
  bn: string;
  en: string;
  emotion: EyeMood;
}

const ACTION_REACTIONS: Record<Exclude<GameplayActionKind, 'losing' | 'winning'>, ActionVoiceReaction[]> = {
  running: [
    {
      assetId: 'surp_fast',
      bn: 'ওহো! তোর আঙুল তো বেশ ফাস্ট দেখছি রে!',
      en: 'Easy there! Quick fingers you got!',
      emotion: 'excited',
    },
    {
      assetId: 'core_how_far',
      bn: 'চল, আজ একটু মজা করা যাক!',
      en: "Come on, let's have some fun today!",
      emotion: 'excited',
    },
    {
      assetId: 'chat_lets_play',
      bn: 'চল, আজ একটু মজা করা যাক! খেলা শুরু কর তো!',
      en: "Let's have some fun today! Go hit Play!",
      emotion: 'victory',
    },
  ],
  jumping: [
    {
      assetId: 'surp_whoa',
      bn: 'আরে! চমকে দিলি তো আমাকে!',
      en: 'Whoa! You totally caught me off guard!',
      emotion: 'surprised',
    },
    {
      assetId: 'tap_ready',
      bn: 'ফাঁদগুলো কিন্তু তোকেই খুঁজছে, সাবধান থাকিস!',
      en: 'The traps are already looking for you—stay sharp!',
      emotion: 'mischievous',
    },
    {
      assetId: 'chat_joke',
      bn: 'হাহা! তোকেই খুঁজছিল মাটির নিচের কাঁটাগুলো, সাবধানে লাফ দিস!',
      en: 'Haha! Even the underground spikes were asking about you—watch your jumps!',
      emotion: 'mischievous',
    },
  ],
  falling: [
    {
      assetId: 'core_danger_ahead',
      bn: 'সাবধান! সামনে কিন্তু তোর জন্য আসল ফাঁদ পাতা আছে!',
      en: 'Watch out! Something sneaky is waiting for you ahead!',
      emotion: 'surprised',
    },
    {
      assetId: 'core_careful',
      bn: 'শোন, এখানে কিন্তু সবকিছু তোর ভাবনার উল্টো হবে!',
      en: 'Listen, nothing in this game works the way you think!',
      emotion: 'curious',
    },
    {
      assetId: 'surp_whoa',
      bn: 'আরে! চমকে দিলি তো আমাকে!',
      en: 'Whoa! You totally caught me off guard!',
      emotion: 'surprised',
    },
  ],
};

let registered = false;
let lastDeathSpeakAt = -Infinity;
let lastActionGlobalAt = -Infinity;
const lastActionSpeakAt: Record<'running' | 'jumping' | 'falling', number> = {
  running: -Infinity,
  jumping: -Infinity,
  falling: -Infinity,
};
const actionCursor: Record<'running' | 'jumping' | 'falling', number> = {
  running: 0,
  jumping: 0,
  falling: 0,
};

const DEATH_COOLDOWN_MS = 2600;
const ACTION_GLOBAL_COOLDOWN_MS = 4800;
const PER_ACTION_COOLDOWN_MS: Record<'running' | 'jumping' | 'falling', number> = {
  running: 18000,
  jumping: 13500,
  falling: 10500,
};

function pickGameplayFallbackAssetId(text: string): string {
  const lower = text.toLowerCase();
  if (/(সাবধান|কাঁটা|ফাঁদ|spike|trap|danger|গর্ত|hole|লেজার|laser)/i.test(lower)) {
    return 'core_danger_ahead';
  }
  if (/(আবার|চলে এলি|back|again|মরলি|died|fall)/i.test(lower)) {
    return 'core_back_again';
  }
  if (/(হাহা|haha|lol|ভুল|ওহ|আরে)/i.test(lower)) {
    return 'chat_haha';
  }
  if (/(ভয়|চিন্তা|worry|ঠান্ডা|cool)/i.test(lower)) {
    return 'chat_dont_worry';
  }
  if (/(দ্রুত|স্পিড|ফাস্ট|fast|whoa)/i.test(lower)) {
    return 'surp_whoa';
  }
  return 'tap_ready';
}

export function speakGameplayTroll(text: string): void {
  const clean = text.trim();
  if (!clean) return;

  const cfg = bengaliVoiceManager.getConfig();
  if (!cfg.enabled || cfg.muted || cfg.volume <= 0.01) return;

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastDeathSpeakAt < DEATH_COOLDOWN_MS) return;
  if (bengaliVoiceManager.isPlaying('victory')) return;

  lastDeathSpeakAt = now;
  const fallbackAssetId = pickGameplayFallbackAssetId(clean);

  void bengaliVoiceManager.speak({
    owner: 'gameplay',
    text: clean,
    fallbackAssetId,
    emotion: 'mischievous',
    volume: cfg.volume,
    muted: false,
  });
}

export function reactGameplayAction(action: 'running' | 'jumping' | 'falling'): void {
  const cfg = bengaliVoiceManager.getConfig();
  if (!cfg.enabled || cfg.muted || cfg.volume <= 0.01) return;
  if (bengaliVoiceManager.isBusy()) return;

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastDeathSpeakAt < ACTION_GLOBAL_COOLDOWN_MS) return;
  if (now - lastActionGlobalAt < ACTION_GLOBAL_COOLDOWN_MS) return;
  if (now - lastActionSpeakAt[action] < PER_ACTION_COOLDOWN_MS[action]) return;

  const pool = ACTION_REACTIONS[action];
  const idx = actionCursor[action] % pool.length;
  actionCursor[action] += 1;
  const chosen = pool[idx];

  lastActionGlobalAt = now;
  lastActionSpeakAt[action] = now;

  const lang = cfg.resolved;
  void bengaliVoiceManager.speak({
    owner: 'gameplay',
    text: lang === 'bn' ? chosen.bn : chosen.en,
    assetId: chosen.assetId,
    fallbackAssetId: chosen.assetId,
    emotion: chosen.emotion,
    language: lang,
    volume: cfg.volume,
    muted: false,
  });
}

export function stopGameplayVoice(): void {
  bengaliVoiceManager.stopByOwner('gameplay');
}

export function releaseGameplayVoiceMemory(): void {
  bengaliVoiceManager.stopByOwner('gameplay');
  bengaliVoiceManager.releaseDecodedCache();
}

export function ensureGameplayVoiceRegistered(): void {
  if (registered) return;
  registered = true;
  soundEngine.registerGameplayVoiceHandler(
    (text: string) => speakGameplayTroll(text),
    () => bengaliVoiceManager.stopAll(),
    (action) => reactGameplayAction(action)
  );
}

export function getGameplayResolvedVoiceLang(): ResolvedVoiceLang {
  return bengaliVoiceManager.resolveEffectiveLanguage();
}
