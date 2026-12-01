import type {
  DifficultyTierInfo,
  GraphicsPreset,
  GraphicsSettings,
  WorldThemeId,
} from './types';

export type ThemeArchitectureStyle =
  | 'castle'
  | 'forest'
  | 'lava'
  | 'ice'
  | 'cyber'
  | 'lab'
  | 'toxic'
  | 'haunted'
  | 'sky'
  | 'temple'
  | 'factory'
  | 'desert'
  | 'glitch'
  | 'crystal'
  | 'devil';

export type ThemeWeatherKind =
  | 'embers'
  | 'fireflies'
  | 'snow'
  | 'rain'
  | 'bubbles'
  | 'spores'
  | 'sand'
  | 'shards'
  | 'glitch_bits'
  | 'mist';

export interface WorldTheme {
  id: WorldThemeId;
  nameBn: string;
  nameEn: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: string;
  abyssGlow: string;
  primaryAccent: string;
  secondaryAccent: string;
  lightBeamColor: string;
  platTop: string;
  platFront: string;
  platSide: string;
  platTrim: string;
  platCrack: string;
  silhouetteFar: string;
  silhouetteMid: string;
  particleColor: string;
  trapAccent: string;
  style: ThemeArchitectureStyle;
  weather: ThemeWeatherKind;
  musicBaseHz: number;
}

export const WORLD_THEMES: Record<WorldThemeId, WorldTheme> = {
  abandoned_castle: {
    id: 'abandoned_castle',
    nameBn: 'পরিত্যক্ত দুর্গ',
    nameEn: 'Abandoned Castle',
    skyTop: '#07080e',
    skyMid: '#101421',
    skyBottom: '#1c1824',
    fogColor: 'rgba(148, 163, 184, 0.12)',
    abyssGlow: 'rgba(245, 158, 11, 0.2)',
    primaryAccent: '#f59e0b',
    secondaryAccent: '#94a3b8',
    lightBeamColor: 'rgba(251, 191, 36, 0.08)',
    platTop: '#3e4254',
    platFront: '#202330',
    platSide: '#14161f',
    platTrim: '#f59e0b',
    platCrack: 'rgba(245, 158, 11, 0.24)',
    silhouetteFar: '#10131e',
    silhouetteMid: '#181c2b',
    particleColor: '#fbbf24',
    trapAccent: '#ff2e4c',
    style: 'castle',
    weather: 'embers',
    musicBaseHz: 110,
  },
  dark_forest: {
    id: 'dark_forest',
    nameBn: 'অন্ধকার জঙ্গল',
    nameEn: 'Dark Forest',
    skyTop: '#040908',
    skyMid: '#091614',
    skyBottom: '#102420',
    fogColor: 'rgba(52, 211, 153, 0.12)',
    abyssGlow: 'rgba(16, 185, 129, 0.24)',
    primaryAccent: '#34d399',
    secondaryAccent: '#a3e635',
    lightBeamColor: 'rgba(110, 231, 183, 0.08)',
    platTop: '#294237',
    platFront: '#15251e',
    platSide: '#0d1813',
    platTrim: '#34d399',
    platCrack: 'rgba(163, 230, 53, 0.26)',
    silhouetteFar: '#081411',
    silhouetteMid: '#0e201b',
    particleColor: '#a3e635',
    trapAccent: '#f43f5e',
    style: 'forest',
    weather: 'fireflies',
    musicBaseHz: 103.83,
  },
  lava_kingdom: {
    id: 'lava_kingdom',
    nameBn: 'লাভা রাজ্য',
    nameEn: 'Lava Kingdom',
    skyTop: '#0d0304',
    skyMid: '#1c0708',
    skyBottom: '#330d0b',
    fogColor: 'rgba(249, 115, 22, 0.16)',
    abyssGlow: 'rgba(255, 72, 36, 0.36)',
    primaryAccent: '#ff4d2e',
    secondaryAccent: '#facc15',
    lightBeamColor: 'rgba(251, 146, 60, 0.09)',
    platTop: '#47251f',
    platFront: '#25120f',
    platSide: '#170a08',
    platTrim: '#ff6b35',
    platCrack: 'rgba(255, 107, 53, 0.4)',
    silhouetteFar: '#180607',
    silhouetteMid: '#260b0c',
    particleColor: '#fb923c',
    trapAccent: '#facc15',
    style: 'lava',
    weather: 'embers',
    musicBaseHz: 98,
  },
  frozen_mountain: {
    id: 'frozen_mountain',
    nameBn: 'হিমশীতল পর্বত',
    nameEn: 'Frozen Mountain',
    skyTop: '#050b14',
    skyMid: '#0b1829',
    skyBottom: '#142a42',
    fogColor: 'rgba(125, 211, 252, 0.14)',
    abyssGlow: 'rgba(56, 189, 248, 0.24)',
    primaryAccent: '#38bdf8',
    secondaryAccent: '#e0f2fe',
    lightBeamColor: 'rgba(186, 230, 253, 0.09)',
    platTop: '#42617d',
    platFront: '#1f3246',
    platSide: '#13202e',
    platTrim: '#7dd3fc',
    platCrack: 'rgba(186, 230, 253, 0.35)',
    silhouetteFar: '#0b1726',
    silhouetteMid: '#12243a',
    particleColor: '#e0f2fe',
    trapAccent: '#ff2e63',
    style: 'ice',
    weather: 'snow',
    musicBaseHz: 123.47,
  },
  cyberpunk_city: {
    id: 'cyberpunk_city',
    nameBn: 'সাইবারপাঙ্ক শহর',
    nameEn: 'Cyberpunk City',
    skyTop: '#05040f',
    skyMid: '#0d0924',
    skyBottom: '#190e36',
    fogColor: 'rgba(236, 72, 153, 0.14)',
    abyssGlow: 'rgba(34, 211, 238, 0.25)',
    primaryAccent: '#22d3ee',
    secondaryAccent: '#f43f5e',
    lightBeamColor: 'rgba(236, 72, 153, 0.08)',
    platTop: '#2b2b4a',
    platFront: '#16162b',
    platSide: '#0e0e1c',
    platTrim: '#f43f5e',
    platCrack: 'rgba(34, 211, 238, 0.32)',
    silhouetteFar: '#0b081c',
    silhouetteMid: '#140f30',
    particleColor: '#22d3ee',
    trapAccent: '#ff2e4c',
    style: 'cyber',
    weather: 'rain',
    musicBaseHz: 116.54,
  },
  underground_lab: {
    id: 'underground_lab',
    nameBn: 'পাতাল ল্যাবরেটরি',
    nameEn: 'Underground Laboratory',
    skyTop: '#040910',
    skyMid: '#091421',
    skyBottom: '#102033',
    fogColor: 'rgba(56, 189, 248, 0.12)',
    abyssGlow: 'rgba(168, 85, 247, 0.22)',
    primaryAccent: '#60a5fa',
    secondaryAccent: '#a855f7',
    lightBeamColor: 'rgba(96, 165, 250, 0.08)',
    platTop: '#33445c',
    platFront: '#1a2433',
    platSide: '#111822',
    platTrim: '#60a5fa',
    platCrack: 'rgba(96, 165, 250, 0.28)',
    silhouetteFar: '#0a121f',
    silhouetteMid: '#111e30',
    particleColor: '#93c5fd',
    trapAccent: '#ff2e4c',
    style: 'lab',
    weather: 'spores',
    musicBaseHz: 110,
  },
  toxic_sewer: {
    id: 'toxic_sewer',
    nameBn: 'বিষাক্ত নর্দমা',
    nameEn: 'Toxic Sewer',
    skyTop: '#030a06',
    skyMid: '#07170e',
    skyBottom: '#0e2919',
    fogColor: 'rgba(34, 255, 136, 0.15)',
    abyssGlow: 'rgba(34, 255, 136, 0.3)',
    primaryAccent: '#22ff88',
    secondaryAccent: '#84cc16',
    lightBeamColor: 'rgba(34, 255, 136, 0.08)',
    platTop: '#2a4033',
    platFront: '#15221a',
    platSide: '#0d1610',
    platTrim: '#22ff88',
    platCrack: 'rgba(132, 204, 22, 0.35)',
    silhouetteFar: '#08140d',
    silhouetteMid: '#0e2116',
    particleColor: '#4ade80',
    trapAccent: '#ff2e4c',
    style: 'toxic',
    weather: 'bubbles',
    musicBaseHz: 92.5,
  },
  haunted_mansion: {
    id: 'haunted_mansion',
    nameBn: 'ভুতুড়ে প্রাসাদ',
    nameEn: 'Haunted Mansion',
    skyTop: '#06050b',
    skyMid: '#100c1c',
    skyBottom: '#1c142b',
    fogColor: 'rgba(167, 139, 250, 0.14)',
    abyssGlow: 'rgba(139, 92, 246, 0.25)',
    primaryAccent: '#c084fc',
    secondaryAccent: '#2dd4bf',
    lightBeamColor: 'rgba(192, 132, 252, 0.08)',
    platTop: '#352b47',
    platFront: '#1b1526',
    platSide: '#110d18',
    platTrim: '#a855f7',
    platCrack: 'rgba(192, 132, 252, 0.28)',
    silhouetteFar: '#0d0917',
    silhouetteMid: '#150f24',
    particleColor: '#c4b5fd',
    trapAccent: '#ff2e4c',
    style: 'haunted',
    weather: 'mist',
    musicBaseHz: 98,
  },
  floating_sky: {
    id: 'floating_sky',
    nameBn: 'ভাসমান আকাশদ্বীপ',
    nameEn: 'Floating Sky Islands',
    skyTop: '#071124',
    skyMid: '#0f203d',
    skyBottom: '#1b3159',
    fogColor: 'rgba(147, 197, 253, 0.15)',
    abyssGlow: 'rgba(56, 189, 248, 0.24)',
    primaryAccent: '#fbbf24',
    secondaryAccent: '#38bdf8',
    lightBeamColor: 'rgba(253, 224, 71, 0.08)',
    platTop: '#4c5b78',
    platFront: '#253147',
    platSide: '#182030',
    platTrim: '#38bdf8',
    platCrack: 'rgba(251, 191, 36, 0.28)',
    silhouetteFar: '#0d1b36',
    silhouetteMid: '#15284d',
    particleColor: '#fde68a',
    trapAccent: '#ff2e4c',
    style: 'sky',
    weather: 'spores',
    musicBaseHz: 130.81,
  },
  ancient_temple: {
    id: 'ancient_temple',
    nameBn: 'প্রাচীন মন্দির',
    nameEn: 'Ancient Temple',
    skyTop: '#080705',
    skyMid: '#14120c',
    skyBottom: '#211c12',
    fogColor: 'rgba(234, 179, 8, 0.12)',
    abyssGlow: 'rgba(234, 179, 8, 0.24)',
    primaryAccent: '#eab308',
    secondaryAccent: '#22c55e',
    lightBeamColor: 'rgba(250, 204, 21, 0.08)',
    platTop: '#4a422f',
    platFront: '#262218',
    platSide: '#18150e',
    platTrim: '#eab308',
    platCrack: 'rgba(234, 179, 8, 0.3)',
    silhouetteFar: '#12100a',
    silhouetteMid: '#1c1810',
    particleColor: '#facc15',
    trapAccent: '#ff2e4c',
    style: 'temple',
    weather: 'spores',
    musicBaseHz: 110,
  },
  mechanical_factory: {
    id: 'mechanical_factory',
    nameBn: 'যান্ত্রিক কারখানা',
    nameEn: 'Mechanical Factory',
    skyTop: '#080708',
    skyMid: '#141114',
    skyBottom: '#22191c',
    fogColor: 'rgba(251, 146, 60, 0.12)',
    abyssGlow: 'rgba(249, 115, 22, 0.25)',
    primaryAccent: '#fb923c',
    secondaryAccent: '#94a3b8',
    lightBeamColor: 'rgba(251, 146, 60, 0.08)',
    platTop: '#473c3a',
    platFront: '#241f1e',
    platSide: '#171312',
    platTrim: '#fb923c',
    platCrack: 'rgba(251, 146, 60, 0.3)',
    silhouetteFar: '#120e10',
    silhouetteMid: '#1c1618',
    particleColor: '#fdba74',
    trapAccent: '#ff2e4c',
    style: 'factory',
    weather: 'embers',
    musicBaseHz: 103.83,
  },
  desert_ruins: {
    id: 'desert_ruins',
    nameBn: 'মরু ধ্বংসাবশেষ',
    nameEn: 'Desert Ruins',
    skyTop: '#0d0805',
    skyMid: '#1c120a',
    skyBottom: '#2e1d0f',
    fogColor: 'rgba(245, 158, 11, 0.14)',
    abyssGlow: 'rgba(245, 158, 11, 0.26)',
    primaryAccent: '#f59e0b',
    secondaryAccent: '#fb7185',
    lightBeamColor: 'rgba(251, 191, 36, 0.09)',
    platTop: '#59422b',
    platFront: '#302216',
    platSide: '#1e150d',
    platTrim: '#fbbf24',
    platCrack: 'rgba(251, 191, 36, 0.3)',
    silhouetteFar: '#170f08',
    silhouetteMid: '#24170c',
    particleColor: '#fcd34d',
    trapAccent: '#ff2e4c',
    style: 'desert',
    weather: 'sand',
    musicBaseHz: 116.54,
  },
  glitch_dimension: {
    id: 'glitch_dimension',
    nameBn: 'গ্লিচ ডাইমেনশন',
    nameEn: 'Glitch Dimension',
    skyTop: '#08040e',
    skyMid: '#120820',
    skyBottom: '#1d0a29',
    fogColor: 'rgba(232, 121, 249, 0.14)',
    abyssGlow: 'rgba(232, 121, 249, 0.28)',
    primaryAccent: '#e879f9',
    secondaryAccent: '#22d3ee',
    lightBeamColor: 'rgba(232, 121, 249, 0.09)',
    platTop: '#362247',
    platFront: '#1b1026',
    platSide: '#110a19',
    platTrim: '#e879f9',
    platCrack: 'rgba(34, 211, 238, 0.36)',
    silhouetteFar: '#10071c',
    silhouetteMid: '#190c2b',
    particleColor: '#e879f9',
    trapAccent: '#ff2e4c',
    style: 'glitch',
    weather: 'glitch_bits',
    musicBaseHz: 123.47,
  },
  crystal_cavern: {
    id: 'crystal_cavern',
    nameBn: 'স্ফটিক গুহা',
    nameEn: 'Crystal Cavern',
    skyTop: '#040812',
    skyMid: '#0a1226',
    skyBottom: '#131d3b',
    fogColor: 'rgba(168, 85, 247, 0.14)',
    abyssGlow: 'rgba(56, 189, 248, 0.28)',
    primaryAccent: '#38bdf8',
    secondaryAccent: '#c084fc',
    lightBeamColor: 'rgba(192, 132, 252, 0.09)',
    platTop: '#323f66',
    platFront: '#192138',
    platSide: '#101524',
    platTrim: '#818cf8',
    platCrack: 'rgba(56, 189, 248, 0.35)',
    silhouetteFar: '#091024',
    silhouetteMid: '#111b38',
    particleColor: '#a5b4fc',
    trapAccent: '#ff2e4c',
    style: 'crystal',
    weather: 'shards',
    musicBaseHz: 130.81,
  },
  devils_kingdom: {
    id: 'devils_kingdom',
    nameBn: 'শয়তানের সাম্রাজ্য',
    nameEn: "Devil's Kingdom",
    skyTop: '#090206',
    skyMid: '#17050f',
    skyBottom: '#2b0716',
    fogColor: 'rgba(255, 46, 76, 0.17)',
    abyssGlow: 'rgba(255, 46, 76, 0.35)',
    primaryAccent: '#ff2e4c',
    secondaryAccent: '#facc15',
    lightBeamColor: 'rgba(255, 46, 76, 0.1)',
    platTop: '#421a28',
    platFront: '#210c14',
    platSide: '#14060c',
    platTrim: '#ff2e4c',
    platCrack: 'rgba(250, 204, 21, 0.4)',
    silhouetteFar: '#14040c',
    silhouetteMid: '#210714',
    particleColor: '#ff4764',
    trapAccent: '#facc15',
    style: 'devil',
    weather: 'embers',
    musicBaseHz: 92.5,
  },
};

export const THEME_ORDER: WorldThemeId[] = [
  'abandoned_castle',
  'dark_forest',
  'lava_kingdom',
  'frozen_mountain',
  'cyberpunk_city',
  'underground_lab',
  'toxic_sewer',
  'haunted_mansion',
  'floating_sky',
  'ancient_temple',
  'mechanical_factory',
  'desert_ruins',
  'glitch_dimension',
  'crystal_cavern',
  'devils_kingdom',
];

export function getWorldThemeById(id: WorldThemeId): WorldTheme {
  return WORLD_THEMES[id] ?? WORLD_THEMES.abandoned_castle;
}

export function getWorldThemeForLevel(levelId: number, isPhase2 = false): WorldTheme {
  if (isPhase2) return WORLD_THEMES.devils_kingdom;
  if (levelId >= 1 && levelId <= THEME_ORDER.length) {
    return WORLD_THEMES[THEME_ORDER[levelId - 1]];
  }
  // Deterministic non-repeating theme selection across infinite levels (never repeats previous level!)
  const idx = ((levelId * 7 + Math.floor(levelId / 15) * 3) % THEME_ORDER.length);
  const prevIdx = (((levelId - 1) * 7 + Math.floor((levelId - 1) / 15) * 3) % THEME_ORDER.length);
  const finalIdx = idx === prevIdx ? (idx + 1) % THEME_ORDER.length : idx;
  return WORLD_THEMES[THEME_ORDER[finalIdx]];
}

export function getDifficultyTier(levelId: number): DifficultyTierInfo {
  if (levelId <= 10) {
    return {
      id: 'beginner_troll',
      nameBn: 'শুরুয়াতি ট্রল',
      color: '#22ff88',
      levelRange: '১–১০',
    };
  }
  if (levelId <= 30) {
    return {
      id: 'advanced_troll',
      nameBn: 'উন্নত ট্রল',
      color: '#38bdf8',
      levelRange: '১১–৩০',
    };
  }
  if (levelId <= 60) {
    return {
      id: 'extreme',
      nameBn: 'এক্সট্রিম',
      color: '#a855f7',
      levelRange: '৩১–৬০',
    };
  }
  if (levelId <= 100) {
    return {
      id: 'nightmare',
      nameBn: 'নাইটমেয়ার',
      color: '#f97316',
      levelRange: '৬১–১০০',
    };
  }
  if (levelId <= 250) {
    return {
      id: 'devil',
      nameBn: 'ডেভিল',
      color: '#ff2e4c',
      levelRange: '১০১–২৫০',
    };
  }
  if (levelId <= 500) {
    return {
      id: 'chaos',
      nameBn: 'কেয়স',
      color: '#e879f9',
      levelRange: '২৫১–৫০০',
    };
  }
  if (levelId <= 1000) {
    return {
      id: 'insanity',
      nameBn: 'ইনস্যানিটি',
      color: '#facc15',
      levelRange: '৫০১–১০০০',
    };
  }
  return {
    id: 'infinite_hell',
    nameBn: 'অনন্ত নরক',
    color: '#ff1e42',
    levelRange: '১০০১+',
  };
}

export function getPresetGraphics(preset: GraphicsPreset): GraphicsSettings {
  switch (preset) {
    case 'low':
      return {
        preset: 'low',
        particleQuality: 'low',
        shadowQuality: 'off',
        bloom: false,
        motionEffects: false,
        backgroundDetail: 'low',
        performanceMode: true,
      };
    case 'medium':
      return {
        preset: 'medium',
        particleQuality: 'medium',
        shadowQuality: 'soft',
        bloom: true,
        motionEffects: true,
        backgroundDetail: 'medium',
        performanceMode: false,
      };
    case 'high':
      return {
        preset: 'high',
        particleQuality: 'high',
        shadowQuality: 'full',
        bloom: true,
        motionEffects: true,
        backgroundDetail: 'high',
        performanceMode: false,
      };
    case 'ultra':
      return {
        preset: 'ultra',
        particleQuality: 'high',
        shadowQuality: 'full',
        bloom: true,
        motionEffects: true,
        backgroundDetail: 'high',
        performanceMode: false,
      };
  }
}

export function detectRecommendedGraphics(): GraphicsSettings {
  if (typeof navigator === 'undefined') {
    return getPresetGraphics('high');
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;

  if (isAndroid && (cores <= 4 || mem <= 3)) {
    return getPresetGraphics('medium');
  }
  if (cores <= 2 || mem <= 2) {
    return getPresetGraphics('low');
  }
  return getPresetGraphics('high');
}
