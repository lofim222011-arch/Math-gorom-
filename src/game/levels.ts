import { devilBrain } from './devilBrain';
import { devilEvolution } from './devilEvolution';
import { expandStoryLevel, generateInfiniteLevel, validateAndRepairLevel } from './generator';
import { getDifficultyTier, getWorldThemeForLevel } from './themes';
import { EXTRA_LEVELS } from './extraLevels';
import type { LevelDef } from './types';

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 540;

export const LEVELS: LevelDef[] = [
  // LEVEL 1: Innocent start + 100% invisible pop-up spike right before the door
  {
    id: 1,
    title: 'সহজ শুরু?',
    subtitle: 'প্রথম লেভেল—কোনো ভয় নেই... নাকি আছে?',
    prankMechanic: 'অদৃশ্য পপ-আপ কাঁটা',
    spawn: { x: 70, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 320, h: 80, kind: 'solid' },
      { id: 'p2', x: 430, y: 460, w: 490, h: 80, kind: 'solid' },
    ],
    hazards: [
      { id: 'h1', x: 720, y: 440, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 100 },
    ],
    doors: [
      { id: 'd1', x: 850, y: 408, w: 36, h: 52 },
    ],
  },

  // LEVEL 2: Disguised collapsing safe-looking platforms + hidden exit spike
  {
    id: 2,
    title: 'ভরসা ভাঙা সেতু',
    subtitle: 'পা রাখার সাথে সাথেই নিচে তাকা!',
    prankMechanic: 'ছদ্মবেশী ভঙ্গুর প্ল্যাটফর্ম ও লুকানো কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 180, h: 80, kind: 'solid' },
      { id: 'p2', x: 260, y: 450, w: 120, h: 22, kind: 'crumble', disguised: true, crumbleDelay: 0.34 },
      { id: 'p3', x: 450, y: 430, w: 120, h: 22, kind: 'crumble', disguised: true, crumbleDelay: 0.28 },
      { id: 'p4', x: 640, y: 410, w: 100, h: 22, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'p5', x: 780, y: 440, w: 160, h: 100, kind: 'solid' },
    ],
    hazards: [
      { id: 'h1', x: 838, y: 420, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd1', x: 892, y: 388, w: 36, h: 52 },
    ],
  },

  // LEVEL 3: Fake Exit triggers hidden obstacle behind + stealth drop + upper exit pop-spike
  {
    id: 3,
    title: 'নকল দরজা',
    subtitle: 'সব চকচকে দরজাই মুক্তির পথ নয়!',
    prankMechanic: 'নকল দরজা ও অতর্কিত ফাঁদ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 420, h: 80, kind: 'solid' },
      { id: 'p2', x: 520, y: 460, w: 410, h: 80, kind: 'solid' },
      { id: 'p3', x: 350, y: 380, w: 110, h: 20, kind: 'solid' },
      { id: 'p4', x: 520, y: 310, w: 130, h: 20, kind: 'solid' },
      { id: 'p5', x: 720, y: 245, w: 190, h: 22, kind: 'solid' },
    ],
    hazards: [
      { id: 'h1', x: 230, y: 440, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85, triggerYMin: 350 },
      {
        id: 'h_fake3_back',
        x: 660,
        y: 440,
        w: 32,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        activateOnTriggerId: 'fake3_ambush',
      },
      {
        id: 'h_fake3_drop',
        x: 842,
        y: 285,
        w: 32,
        h: 24,
        dir: 'down',
        kind: 'falling_spike',
        stealth: true,
        activateOnTriggerId: 'fake3_ambush',
      },
      {
        id: 'h_top3',
        x: 785,
        y: 225,
        w: 28,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        triggerRadius: 72,
        triggerYMax: 265,
      },
    ],
    doors: [
      {
        id: 'd_fake',
        x: 840,
        y: 408,
        w: 36,
        h: 52,
        isFake: true,
        label: 'সহজ পথ',
        triggersOnApproachId: 'fake3_ambush',
      },
      { id: 'd_real', x: 860, y: 193, w: 36, h: 52 },
    ],
  },

  // LEVEL 4: Invisible bonk blocks + invisible hole opening in seemingly solid floor
  {
    id: 4,
    title: 'অদৃশ্য দেয়াল ও গর্ত',
    subtitle: 'মাথা ঠুকে গেলে বা পায়ের তলা সরে গেলে দোষ গেমের না!',
    prankMechanic: 'অদৃশ্য ব্লক ও লুকানো গর্ত',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 200, h: 80, kind: 'solid' },
      // Invisible bonk block right in the high-arc path of gap 1; low hop clears cleanly
      { id: 'inv1', x: 255, y: 355, w: 48, h: 24, kind: 'invisible_block' },
      // Seamless floor where the middle slab opens into a hidden hole!
      { id: 'p2a', x: 320, y: 460, w: 65, h: 80, kind: 'solid' },
      { id: 'p2_hole', x: 385, y: 460, w: 50, h: 80, kind: 'hidden_hole', crumbleDelay: 0.14 },
      { id: 'p2b', x: 435, y: 460, w: 65, h: 80, kind: 'solid' },
      { id: 'inv2', x: 535, y: 345, w: 48, h: 24, kind: 'invisible_block' },
      { id: 'p3', x: 595, y: 450, w: 130, h: 90, kind: 'solid' },
      { id: 'p4', x: 790, y: 430, w: 150, h: 110, kind: 'solid' },
    ],
    hazards: [
      { id: 'h1', x: 645, y: 430, w: 30, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 80 },
    ],
    doors: [
      { id: 'd1', x: 865, y: 378, w: 36, h: 52 },
    ],
  },

  // LEVEL 5: Evading Exit Door + Invisible trigger activating spikes & wall behind player
  {
    id: 5,
    title: 'দৌড়ানো দরজা',
    subtitle: 'দরজাটা তোর চেহারা দেখে পালাচ্ছে—পেছন সামলে রাখ!',
    prankMechanic: 'পালাতে থাকা দরজা ও পেছনে লুকানো ফাঁদ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 920, h: 80, kind: 'solid' },
      { id: 'p2', x: 160, y: 380, w: 130, h: 20, kind: 'solid' },
      { id: 'p3', x: 350, y: 310, w: 150, h: 20, kind: 'solid' },
      { id: 'p4', x: 570, y: 380, w: 140, h: 20, kind: 'solid' },
      { id: 'wall_5', x: 250, y: 400, w: 22, h: 60, kind: 'invisible_block', appearOnTriggerId: 'tz_behind_5' },
    ],
    triggers: [
      {
        id: 'tz_behind_5',
        x: 685,
        y: 340,
        w: 90,
        h: 120,
        effect: 'activate_traps',
        message: 'পেছনের রাস্তা কিন্তু এখন আর নিরাপদ নয়!',
      },
    ],
    hazards: [
      { id: 'h1', x: 290, y: 440, w: 44, h: 20, dir: 'up', kind: 'static_spike' },
      { id: 'h_back1', x: 515, y: 440, w: 32, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'tz_behind_5' },
      { id: 'h2', x: 620, y: 440, w: 42, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85, triggerYMin: 395 },
    ],
    doors: [
      {
        id: 'd_run',
        x: 840,
        y: 408,
        w: 36,
        h: 52,
        evadesApproach: true,
        evadeOffsets: [
          { x: 405, y: 258 },
          { x: 70, y: 408 },
        ],
      },
    ],
  },

  // LEVEL 6: Misleading Troll Checkpoint + stealth falling spike + hidden hole beneath it
  {
    id: 6,
    title: 'ভুল চেকপয়েন্ট',
    subtitle: 'সবুজ পতাকা মানেই কি নিরাপত্তা?',
    prankMechanic: 'বিশ্বাসঘাতক চেকপয়েন্ট ও অদৃশ্য ছাদ-কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 260, h: 80, kind: 'solid' },
      { id: 'p2a', x: 360, y: 440, w: 80, h: 100, kind: 'solid' },
      {
        id: 'p2_hole',
        x: 440,
        y: 440,
        w: 55,
        h: 100,
        kind: 'hidden_hole',
        openOnTriggerId: 'cp_troll_trap',
        crumbleDelay: 0.16,
      },
      { id: 'p2b', x: 495, y: 440, w: 85, h: 100, kind: 'solid' },
      { id: 'p3', x: 660, y: 420, w: 280, h: 120, kind: 'solid' },
      { id: 'p4', x: 420, y: 345, w: 100, h: 18, kind: 'solid' },
    ],
    hazards: [
      {
        id: 'h_cp',
        x: 455,
        y: 110,
        w: 32,
        h: 24,
        dir: 'down',
        kind: 'falling_spike',
        stealth: true,
        activateOnTriggerId: 'cp_troll_trap',
      },
      { id: 'h2', x: 740, y: 400, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85 },
    ],
    checkpoints: [
      { id: 'cp_troll', x: 465, y: 440, isTroll: true, activatesTriggerId: 'cp_troll_trap' },
      { id: 'cp_real', x: 685, y: 420, isTroll: false },
    ],
    doors: [
      { id: 'd1', x: 870, y: 368, w: 36, h: 52 },
    ],
  },

  // LEVEL 7: Gravity Flip Zone + Invisible ceiling spikes + hidden mid-air block
  {
    id: 7,
    title: 'উল্টো দুনিয়া',
    subtitle: 'নিচ আর উপর আজ গুলিয়ে যাবে!',
    prankMechanic: 'গ্রেভিটি উল্টানো ও অদৃশ্য ছাদ-কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 240, h: 80, kind: 'solid' },
      { id: 'c1', x: 280, y: 50, w: 360, h: 36, kind: 'solid' },
      { id: 'c2', x: 390, y: 140, w: 120, h: 20, kind: 'solid' },
      { id: 'inv_7', x: 575, y: 125, w: 34, h: 22, kind: 'invisible_block' },
      { id: 'p2', x: 670, y: 450, w: 270, h: 90, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz1', x: 260, y: 40, w: 380, h: 460, gravityScale: -1, label: 'উল্টো গ্রেভিটি' },
    ],
    hazards: [
      { id: 'h1', x: 430, y: 86, w: 48, h: 20, dir: 'down', kind: 'pop_spike', triggerRadius: 95 },
      { id: 'h2', x: 760, y: 430, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85 },
    ],
    doors: [
      { id: 'd1', x: 870, y: 398, w: 36, h: 52 },
    ],
  },

  // LEVEL 8: Jump-over invisible trigger -> Control Reversal + Disguised collapsing edge
  {
    id: 8,
    title: 'মাথার তার ছেঁড়া',
    subtitle: 'শূন্যে লাফ দিলেই খেলা উল্টে যায়!',
    prankMechanic: 'জাম্প-ট্রিগার উল্টো কন্ট্রোল ও ছদ্মবেশী পাথর',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 220, h: 80, kind: 'solid' },
      { id: 'p2', x: 300, y: 440, w: 140, h: 24, kind: 'solid' },
      { id: 'p3a', x: 500, y: 410, w: 90, h: 24, kind: 'solid' },
      { id: 'p3_edge', x: 590, y: 410, w: 55, h: 24, kind: 'crumble', disguised: true, crumbleDelay: 0.25 },
      { id: 'p4', x: 700, y: 440, w: 240, h: 100, kind: 'solid' },
    ],
    triggers: [
      {
        id: 'tz_rev',
        x: 240,
        y: 230,
        w: 140,
        h: 220,
        triggerWhen: 'jump_over',
        effect: 'reverse_controls',
        duration: 4.5,
        message: 'লাফ দেওয়ার সাথে সাথেই কন্ট্রোল উল্টে গেছে!',
      },
    ],
    hazards: [
      { id: 'h1', x: 775, y: 420, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85 },
    ],
    doors: [
      { id: 'd1', x: 870, y: 388, w: 36, h: 52 },
    ],
  },

  // LEVEL 9: Stealth Invisible Moving Obstacles + Hidden spike behind player
  {
    id: 9,
    title: 'ভুতুড়ে কাঁটা',
    subtitle: 'শূন্য থেকে হঠাৎ ছুটে আসবে—চোখ খোলা রাখ!',
    prankMechanic: 'অদৃশ্য চলমান ও তাড়া করা কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 920, h: 80, kind: 'solid' },
      { id: 'p2', x: 280, y: 380, w: 110, h: 20, kind: 'solid' },
      { id: 'p3', x: 560, y: 370, w: 120, h: 20, kind: 'solid' },
    ],
    hazards: [
      {
        id: 'ms1',
        x: 420,
        y: 440,
        w: 36,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        moveRangeX: 160,
        moveSpeed: 150,
      },
      {
        id: 'ms2',
        x: 720,
        y: 440,
        w: 36,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        stealth: true,
        triggerX: 540,
        moveRangeX: 115,
        moveSpeed: 185,
      },
      {
        id: 'h_back9',
        x: 610,
        y: 440,
        w: 30,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        triggerX: 660,
      },
    ],
    doors: [
      { id: 'd1', x: 875, y: 408, w: 36, h: 52 },
    ],
  },

  // LEVEL 10: Safe Fake Spikes vs 100% Disguised Collapsing Bridge (NO warning label!)
  {
    id: 10,
    title: 'নিরাপদ কাঁটা?!',
    subtitle: 'যেটাকে ভয় পাচ্ছিস, সেটাই আসলে তোর বন্ধু!',
    prankMechanic: 'ছদ্মবেশী ভুয়া সেতু বনাম নিরাপদ কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 220, h: 80, kind: 'solid' },
      // Lower path covered in FAKE spikes—completely safe!
      { id: 'p_safe', x: 300, y: 460, w: 300, h: 80, kind: 'solid' },
      // Upper tempting clean bridge looks 100% solid!
      { id: 'p_trap', x: 330, y: 365, w: 220, h: 22, kind: 'fake_solid', disguised: true },
      { id: 'p3', x: 680, y: 450, w: 260, h: 90, kind: 'solid' },
    ],
    hazards: [
      { id: 'fs1', x: 330, y: 440, w: 240, h: 20, dir: 'up', kind: 'fake_spike' },
      { id: 'real1', x: 760, y: 430, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85 },
    ],
    doors: [
      { id: 'd1', x: 875, y: 398, w: 36, h: 52 },
    ],
  },

  // LEVEL 11: Troll Button + Disguised ceiling slab + Real switch wakes stealth moving spike
  {
    id: 11,
    title: 'ট্রল বোতাম',
    subtitle: 'বড় লাল বোতাম দেখলেই হাত চুলকায়, তাই না?',
    prankMechanic: 'ভুয়া বোতাম ও সুইচ-সক্রিয় অদৃশ্য কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 920, h: 80, kind: 'solid' },
      { id: 'p2', x: 140, y: 375, w: 120, h: 20, kind: 'solid' },
      { id: 'p3', x: 320, y: 300, w: 130, h: 20, kind: 'solid' },
      { id: 'p_ceil', x: 460, y: 210, w: 150, h: 24, kind: 'falling_trap', disguised: true },
    ],
    buttons: [
      {
        id: 'btn_troll',
        x: 515,
        y: 444,
        w: 56,
        h: 16,
        label: 'দরজা খোলো',
        action: 'drop_ceiling',
        targetId: 'p_ceil',
      },
      {
        id: 'btn_real',
        x: 360,
        y: 284,
        w: 44,
        h: 16,
        label: 'আসল সুইচ',
        action: 'open_door',
        targetId: 'd_locked',
      },
    ],
    hazards: [
      { id: 'h1', x: 690, y: 440, w: 40, h: 20, dir: 'up', kind: 'static_spike' },
      {
        id: 'ms_11',
        x: 565,
        y: 440,
        w: 32,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        stealth: true,
        activateOnTriggerId: 'btn_real',
        moveRangeX: 85,
        moveSpeed: 145,
      },
    ],
    doors: [
      { id: 'd_locked', x: 865, y: 408, w: 36, h: 52, requiresSwitchId: 'btn_real' },
    ],
  },

  // LEVEL 12: Jump Counter Trap + Hidden Wait-Zone Eruption
  {
    id: 12,
    title: 'লাফালেই বিপদ',
    subtitle: 'দাঁড়ালেও বিপদ, বেশি লাফালেও বিপদ!',
    prankMechanic: 'লাফ-গণনা ও অপেক্ষা-বিরোধী অদৃশ্য ফাঁদ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 280, h: 80, kind: 'solid' },
      { id: 'p2', x: 370, y: 450, w: 240, h: 90, kind: 'solid' },
      { id: 'p3', x: 680, y: 440, w: 260, h: 100, kind: 'solid' },
    ],
    triggers: [
      {
        id: 'tz_jump',
        x: 350,
        y: 240,
        w: 280,
        h: 220,
        effect: 'jump_counter_trap',
        message: 'একই জায়গায় বারবার লাফালি কেন!',
      },
      {
        id: 'tz_wait_12',
        x: 375,
        y: 390,
        w: 190,
        h: 65,
        triggerWhen: 'wait',
        waitSeconds: 0.9,
        effect: 'activate_traps',
        message: 'এক জায়গায় দাঁড়িয়ে ভাবছিস?!',
      },
    ],
    hazards: [
      {
        id: 'h_wait12',
        x: 405,
        y: 430,
        w: 32,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        activateOnTriggerId: 'tz_wait_12',
      },
      { id: 'h1', x: 475, y: 430, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 78 },
      { id: 'h2', x: 765, y: 420, w: 36, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 85 },
    ],
    doors: [
      { id: 'd1', x: 870, y: 388, w: 36, h: 52 },
    ],
  },

  // LEVEL 13: Hidden floor opening followed by a moving platform + reversing platform
  {
    id: 13,
    title: 'চলন্ত ফাঁদ',
    subtitle: 'পায়ের নিচের মাটি আর চলন্ত পাথর—দুটোই বিশ্বাসঘাতক!',
    prankMechanic: 'গর্ত খুলে চলন্ত প্ল্যাটফর্ম সক্রিয় হওয়া',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1a', x: 20, y: 460, w: 105, h: 80, kind: 'solid' },
      { id: 'p1_hole', x: 125, y: 460, w: 65, h: 80, kind: 'hidden_hole', crumbleDelay: 0.14 },
      {
        id: 'm1',
        x: 230,
        y: 430,
        w: 110,
        h: 22,
        kind: 'moving',
        dx: 150,
        speed: 1.35,
        reverseOnMid: true,
        activateOnTriggerId: 'tz_13',
      },
      { id: 'p2', x: 480, y: 410, w: 100, h: 24, kind: 'solid' },
      { id: 'm2', x: 630, y: 390, w: 105, h: 22, kind: 'moving', dx: 120, dy: -45, speed: 1.5 },
      { id: 'p3', x: 820, y: 360, w: 120, h: 180, kind: 'solid' },
    ],
    triggers: [
      {
        id: 'tz_13',
        x: 115,
        y: 380,
        w: 90,
        h: 85,
        effect: 'activate_traps',
        silent: true,
      },
    ],
    hazards: [
      { id: 'h1', x: 515, y: 390, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd1', x: 865, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 14: Camera Zoom Distortion + Disguised Collapse + Stealth Falling Spike
  {
    id: 14,
    title: 'ক্যামেরা জুম বিভ্রাট',
    subtitle: 'হঠাৎ জুম হলে মাথা ঘোরাস না!',
    prankMechanic: 'হঠাৎ জুম ও অদৃশ্য ছাদ-কাঁটা',
    spawn: { x: 60, y: 420 },
    cameraZoomOnApproach: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 190, h: 80, kind: 'solid' },
      { id: 'p2', x: 280, y: 430, w: 85, h: 110, kind: 'solid' },
      { id: 'p3', x: 440, y: 395, w: 85, h: 145, kind: 'crumble', disguised: true, crumbleDelay: 0.34 },
      { id: 'p4', x: 600, y: 365, w: 85, h: 175, kind: 'solid' },
      { id: 'p5', x: 760, y: 400, w: 180, h: 140, kind: 'solid' },
    ],
    triggers: [
      {
        id: 'tz_zoom',
        x: 340,
        y: 200,
        w: 360,
        h: 260,
        effect: 'camera_zoom',
        duration: 2.5,
        message: 'একটু কাছ থেকে দেখ!',
      },
    ],
    hazards: [
      {
        id: 'fs_14',
        x: 785,
        y: 110,
        w: 28,
        h: 24,
        dir: 'down',
        kind: 'falling_spike',
        stealth: true,
        triggerX: 725,
      },
      { id: 'h1', x: 825, y: 380, w: 30, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 75 },
    ],
    doors: [
      { id: 'd1', x: 885, y: 348, w: 36, h: 52 },
    ],
  },

  // LEVEL 15: Falling Sky Corridor (disguised ceiling traps + stealth falling spikes)
  {
    id: 15,
    title: 'ছাদ ভেঙে পড়ল',
    subtitle: 'থেমে থাকলে মাথার ওপর ছাদ নেমে আসবে!',
    prankMechanic: 'অদৃশ্য পতনশীল ছাদ ও আকাশ-কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 920, h: 80, kind: 'solid' },
      { id: 'ft1', x: 270, y: 120, w: 70, h: 28, kind: 'falling_trap', disguised: true },
      { id: 'ft2', x: 450, y: 120, w: 70, h: 28, kind: 'falling_trap', disguised: true },
      { id: 'ft3', x: 630, y: 120, w: 70, h: 28, kind: 'falling_trap', disguised: true },
    ],
    hazards: [
      { id: 'fs1', x: 360, y: 110, w: 32, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 335 },
      { id: 'fs2', x: 545, y: 110, w: 32, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 520 },
      { id: 'fs3', x: 725, y: 110, w: 32, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 700 },
      { id: 'sp_end', x: 785, y: 440, w: 32, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 78 },
    ],
    doors: [
      { id: 'd1', x: 875, y: 408, w: 36, h: 52 },
    ],
  },

  // LEVEL 16: Ghost Stairs (100% disguised fake floor with NO warning label + invisible safe steps)
  {
    id: 16,
    title: 'ভূতের সিঁড়ি',
    subtitle: 'দৃশ্যমান সেতু ধোঁকা দেয়—অদৃশ্য পথে পা রাখ!',
    prankMechanic: 'ভুয়া মেঝে ও অদৃশ্য নিরাপদ সিঁড়ি',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 180, h: 80, kind: 'solid' },
      // Looks 100% like solid bridge—collapses the instant you step on it!
      { id: 'trap_b', x: 250, y: 460, w: 480, h: 26, kind: 'fake_solid', disguised: true },
      // Invisible safe stepping stones above!
      { id: 'is1', x: 260, y: 390, w: 95, h: 20, kind: 'invisible_safe' },
      { id: 'is2', x: 425, y: 345, w: 95, h: 20, kind: 'invisible_safe' },
      { id: 'is3', x: 590, y: 380, w: 95, h: 20, kind: 'invisible_safe' },
      { id: 'p2', x: 760, y: 420, w: 180, h: 120, kind: 'solid' },
    ],
    hazards: [
      { id: 'pop_16', x: 810, y: 400, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd1', x: 885, y: 368, w: 36, h: 52 },
    ],
  },

  // LEVEL 17: Disguised Fast Crumbling Stones + Wait-Zone Trap + Exit Approach Ambush
  {
    id: 17,
    title: 'সময়ের ফাঁদ',
    subtitle: 'এক সেকেন্ড দেরি মানেই সব শেষ!',
    prankMechanic: 'ছদ্মবেশী দ্রুত ভাঙা পাথর ও দরজার ফাঁদ',
    spawn: { x: 60, y: 420 },
    idlePrankEnabled: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 150, h: 80, kind: 'solid' },
      { id: 'c1', x: 230, y: 435, w: 85, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'c2', x: 375, y: 400, w: 85, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'c3', x: 520, y: 365, w: 85, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'c4', x: 665, y: 400, w: 85, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'p2', x: 800, y: 420, w: 140, h: 120, kind: 'solid' },
    ],
    triggers: [
      {
        id: 'tz_wait_17',
        x: 25,
        y: 390,
        w: 140,
        h: 75,
        triggerWhen: 'wait',
        waitSeconds: 1.4,
        effect: 'activate_traps',
        message: 'দেরি করলেই পায়ের নিচ থেকে কাঁটা উঠবে!',
      },
    ],
    hazards: [
      { id: 'h_wait17', x: 105, y: 440, w: 30, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'tz_wait_17' },
      { id: 'h1', x: 825, y: 400, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'exit_17' },
    ],
    doors: [
      { id: 'd1', x: 882, y: 368, w: 36, h: 52, triggersOnApproachId: 'exit_17' },
    ],
  },

  // LEVEL 18: Gravity + Hidden Checkpoint Prank -> Surprise Transition Glitch + Evading Door
  {
    id: 18,
    title: 'দ্বৈত উল্টাপাল্টা',
    subtitle: 'উপর-নিচ, ডান-বাম আর চেকপয়েন্ট—সবই আজ শত্রু!',
    prankMechanic: 'গ্রেভিটি + নকল ট্রানজিশন চেকপয়েন্ট + পালানো দরজা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 200, h: 80, kind: 'solid' },
      { id: 'c1', x: 260, y: 50, w: 300, h: 36, kind: 'solid' },
      { id: 'p2', x: 610, y: 440, w: 330, h: 100, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz1', x: 240, y: 40, w: 340, h: 460, gravityScale: -1, label: 'উল্টো গ্রেভিটি' },
    ],
    checkpoints: [
      {
        id: 'cp_18_fake',
        x: 645,
        y: 440,
        isTroll: true,
        surpriseShift: true,
        activatesTriggerId: 'cp18_shift',
      },
    ],
    triggers: [
      {
        id: 'tz_rev',
        x: 660,
        y: 250,
        w: 180,
        h: 200,
        effect: 'reverse_controls',
        duration: 3.5,
        message: 'এবার ডান-বামও উল্টে গেল!',
      },
    ],
    hazards: [
      { id: 'h1', x: 390, y: 86, w: 40, h: 20, dir: 'down', kind: 'pop_spike', triggerRadius: 92 },
      {
        id: 'h_18_back',
        x: 715,
        y: 420,
        w: 32,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        activateOnTriggerId: 'cp18_shift',
      },
    ],
    doors: [
      {
        id: 'd1',
        x: 875,
        y: 388,
        w: 36,
        h: 52,
        evadesApproach: true,
        evadeOffsets: [{ x: 630, y: 388 }],
      },
    ],
  },

  // LEVEL 19: Ultimate Gauntlet (Fake exit obstacle + Switch-triggered stealth mover + Real Checkpoint)
  {
    id: 19,
    title: 'ধৈর্যের চরম পরীক্ষা',
    subtitle: 'আসল চেকপয়েন্টটা বাঁচিয়ে রাখিস!',
    prankMechanic: 'সব অদৃশ্য ফাঁদের মহাযুদ্ধ',
    spawn: { x: 55, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 160, h: 80, kind: 'solid' },
      { id: 'c1', x: 240, y: 435, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.28 },
      { id: 'inv_b', x: 355, y: 335, w: 40, h: 22, kind: 'invisible_block' },
      { id: 'p2', x: 400, y: 430, w: 160, h: 110, kind: 'solid' },
      { id: 'm1', x: 610, y: 390, w: 100, h: 22, kind: 'moving', dx: 95, speed: 1.6 },
      { id: 'p3', x: 765, y: 370, w: 180, h: 170, kind: 'solid' },
      { id: 'wall_19', x: 874, y: 318, w: 16, h: 52, kind: 'invisible_block', appearOnTriggerId: 'fake19_trap' },
    ],
    checkpoints: [
      { id: 'cp_real', x: 465, y: 430, isTroll: false },
    ],
    hazards: [
      { id: 'h1', x: 515, y: 410, w: 32, h: 20, dir: 'up', kind: 'fake_spike' },
      {
        id: 'ms_19',
        x: 492,
        y: 410,
        w: 30,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        stealth: true,
        activateOnTriggerId: 'btn_19',
        moveRangeX: 52,
        moveSpeed: 145,
      },
      { id: 'h2', x: 785, y: 350, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'fake19_trap' },
    ],
    doors: [
      { id: 'd_fake', x: 896, y: 318, w: 36, h: 52, isFake: true, triggersOnApproachId: 'fake19_trap' },
      { id: 'd_real', x: 410, y: 378, w: 36, h: 52, requiresSwitchId: 'btn_19' },
    ],
    buttons: [
      { id: 'btn_19', x: 830, y: 354, w: 38, h: 16, label: 'খোলো', action: 'open_door', targetId: 'd_real' },
    ],
  },

  // LEVEL 20: Final Boss Level + Fake Victory + Hidden Phase 2 Challenge!
  {
    id: 20,
    title: 'শেষ খেলা (ফাইনাল বস)',
    subtitle: 'অবশেষে শেষ দরজার সামনে... নাকি এটাই শুরু?',
    prankMechanic: 'ফাইনাল বস, নকল বিজয় ও দ্বৈত অদৃশ্য ফাঁদ',
    spawn: { x: 55, y: 420 },
    idlePrankEnabled: true,
    cameraZoomOnApproach: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 200, h: 80, kind: 'solid' },
      { id: 'c1', x: 270, y: 425, w: 100, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.25 },
      { id: 'p2', x: 430, y: 390, w: 150, h: 24, kind: 'solid' },
      { id: 'm1', x: 630, y: 360, w: 100, h: 22, kind: 'moving', dx: 80, speed: 1.75 },
      { id: 'p3', x: 785, y: 350, w: 160, h: 190, kind: 'solid' },
    ],
    hazards: [
      {
        id: 'boss1',
        x: 450,
        y: 370,
        w: 36,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        stealth: true,
        triggerX: 330,
        moveRangeX: 90,
        moveSpeed: 170,
      },
      { id: 'fs_boss', x: 808, y: 330, w: 28, h: 20, dir: 'up', kind: 'fake_spike' },
      { id: 'p3_pop', x: 842, y: 330, w: 26, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd_phase1', x: 885, y: 298, w: 36, h: 52, isFinalPhase1Door: true },
    ],
    phase2Override: {
      spawn: { x: 65, y: 420 },
      platforms: [
        { id: 'p2_start', x: 20, y: 460, w: 170, h: 80, kind: 'solid' },
        { id: 'p2_inv', x: 245, y: 410, w: 95, h: 20, kind: 'invisible_safe' },
        { id: 'p2_ceil', x: 370, y: 55, w: 240, h: 32, kind: 'solid' },
        { id: 'p2_crumble', x: 630, y: 380, w: 105, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
        { id: 'p2_goal', x: 785, y: 330, w: 155, h: 210, kind: 'solid' },
      ],
      gravityZones: [
        { id: 'gz_boss', x: 370, y: 45, w: 240, h: 460, gravityScale: -1, label: 'বস গ্রেভিটি' },
      ],
      triggers: [
        {
          id: 'tz_boss_rev',
          x: 625,
          y: 220,
          w: 140,
          h: 220,
          effect: 'reverse_controls',
          duration: 2.2,
          message: 'শেষ মুহূর্তের ঝটকা!',
        },
      ],
      hazards: [
        {
          id: 'b_sweep',
          x: 420,
          y: 87,
          w: 40,
          h: 20,
          dir: 'down',
          kind: 'boss_sweeper',
          stealth: true,
          triggerX: 365,
          moveRangeX: 140,
          moveSpeed: 195,
        },
        {
          id: 'b_pop',
          x: 810,
          y: 310,
          w: 28,
          h: 20,
          dir: 'up',
          kind: 'pop_spike',
          activateOnTriggerId: 'boss_final_ambush',
        },
        {
          id: 'b_drop',
          x: 845,
          y: 100,
          w: 28,
          h: 24,
          dir: 'down',
          kind: 'falling_spike',
          stealth: true,
          activateOnTriggerId: 'boss_final_ambush',
        },
      ],
      doors: [
        { id: 'd_true_final', x: 882, y: 278, w: 36, h: 52, triggersOnApproachId: 'boss_final_ambush' },
      ],
    },
  },
  ...EXTRA_LEVELS,
];

const LEVEL_CACHE = new Map<string, LevelDef>();

export function getLevel(levelId: number): LevelDef {
  const safeId = Math.max(1, Math.floor(levelId));
  const profile = devilBrain.getProfile();
  const directive = devilEvolution.getDirective(safeId, profile);
  const cacheKey = `${safeId}:${devilBrain.getProfileVersion()}:${devilEvolution.getVersion()}`;
  const cached = LEVEL_CACHE.get(cacheKey);
  if (cached) return cached;

  const built =
    safeId <= LEVELS.length
      ? expandStoryLevel(LEVELS[safeId - 1], profile, directive)
      : generateInfiniteLevel(safeId, profile, directive);

  if (LEVEL_CACHE.size >= 16) {
    const oldestKey = LEVEL_CACHE.keys().next().value;
    if (oldestKey !== undefined) LEVEL_CACHE.delete(oldestKey);
  }
  LEVEL_CACHE.set(cacheKey, built);
  return built;
}

/**
 * Keeps the player's saved checkpoint platform anchored while swapping in newly evolved
 * platforms, traps, doors, and triggers ahead of the checkpoint after an elimination.
 * Prevents deleting platforms spanning across the checkpoint split boundary and deduplicates IDs.
 */
export function getEvolvedLevelFromCheckpoint(
  prevLevel: LevelDef,
  activeSpawn: { x: number; y: number }
): LevelDef {
  const fresh = getLevel(prevLevel.id);
  const splitX = activeSpawn.x + 85;

  const boundaryX = splitX + 40;

  // Keep every platform starting at or before boundaryX (including wide floors spanning past it)
  // and fetch every fresh evolved platform strictly past boundaryX so zero platforms drop in a dead zone.
  const keptPlatforms = prevLevel.platforms.filter((p) => p.x <= boundaryX);
  const keptIds = new Set(keptPlatforms.map((p) => p.id));

  const evolvedPlatforms = fresh.platforms.filter(
    (p) => p.x > boundaryX && !keptIds.has(p.id)
  );

  const keptHazards = prevLevel.hazards.filter((h) => h.x <= boundaryX);
  const keptHazardIds = new Set(keptHazards.map((h) => h.id));
  const evolvedHazards = fresh.hazards.filter(
    (h) => h.x > boundaryX && !keptHazardIds.has(h.id)
  );

  const dedupeById = <T extends { id: string }>(items: T[]): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
    return out;
  };

  const evolvedDoors = fresh.doors.filter((d) => d.x >= splitX - 40);
  const hasRealAhead = evolvedDoors.some((d) => !d.isFake);
  const prevRealDoors = prevLevel.doors.filter((d) => !d.isFake);
  const doors = hasRealAhead
    ? dedupeById(evolvedDoors)
    : dedupeById([
        ...(prevRealDoors.length > 0 ? prevRealDoors : fresh.doors.filter((d) => !d.isFake)),
        ...evolvedDoors,
      ]);

  const allPlatforms = [...keptPlatforms, ...evolvedPlatforms];
  let maxPlatRight = fresh.worldWidth ?? prevLevel.worldWidth ?? 960;
  for (const p of allPlatforms) {
    maxPlatRight = Math.max(maxPlatRight, p.x + p.w + 80);
  }
  for (const d of doors) {
    maxPlatRight = Math.max(maxPlatRight, d.x + d.w + 90);
  }

  const stitchedForCheckpoint: LevelDef = {
    ...fresh,
    worldWidth: Math.max(prevLevel.worldWidth ?? 960, fresh.worldWidth ?? 960, maxPlatRight),
    worldHeight: Math.max(prevLevel.worldHeight ?? 720, fresh.worldHeight ?? 720),
    spawn: { ...activeSpawn },
    platforms: allPlatforms,
    hazards: [...keptHazards, ...evolvedHazards],
    doors: dedupeById(doors),
    checkpoints: dedupeById([
      ...(prevLevel.checkpoints ?? []).filter((c) => c.x <= boundaryX),
      ...(fresh.checkpoints ?? []).filter((c) => c.x > boundaryX),
    ]),
    gravityZones: dedupeById([
      ...(prevLevel.gravityZones ?? []).filter((g) => g.x <= boundaryX),
      ...(fresh.gravityZones ?? []).filter((g) => g.x > boundaryX),
    ]),
    physicsObjects: dedupeById([
      ...(prevLevel.physicsObjects ?? []).filter((po) => po.x <= boundaryX),
      ...(fresh.physicsObjects ?? []).filter((po) => po.x > boundaryX),
    ]),
    buttons: dedupeById([
      ...(prevLevel.buttons ?? []).filter((b) => b.x <= boundaryX),
      ...(fresh.buttons ?? []).filter((b) => b.x > boundaryX),
    ]),
    triggers: dedupeById([
      ...(prevLevel.triggers ?? []).filter((t) => t.x <= boundaryX),
      ...(fresh.triggers ?? []).filter((t) => t.x > boundaryX),
    ]),
  };

  const validated = validateAndRepairLevel(stitchedForCheckpoint);
  validated.spawn = { ...prevLevel.spawn };
  return validated;
}

export interface LevelSummaryInfo {
  id: number;
  title: string;
  subtitle: string;
  worldNameBn: string;
  themeAccent: string;
  difficultyNameBn: string;
  difficultyColor: string;
}

export function getLevelSummary(levelId: number): LevelSummaryInfo {
  const safeId = Math.max(1, Math.floor(levelId));
  const theme = getWorldThemeForLevel(safeId, false);
  const tier = getDifficultyTier(safeId);

  if (safeId <= LEVELS.length) {
    const base = LEVELS[safeId - 1];
    return {
      id: safeId,
      title: base.title,
      subtitle: base.subtitle,
      worldNameBn: theme.nameBn,
      themeAccent: theme.primaryAccent,
      difficultyNameBn: tier.nameBn,
      difficultyColor: tier.color,
    };
  }

  const lvl = getLevel(safeId);
  return {
    id: safeId,
    title: lvl.title,
    subtitle: lvl.subtitle,
    worldNameBn: theme.nameBn,
    themeAccent: theme.primaryAccent,
    difficultyNameBn: tier.nameBn,
    difficultyColor: tier.color,
  };
}

