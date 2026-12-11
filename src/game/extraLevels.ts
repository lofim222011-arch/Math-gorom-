import type { LevelDef } from './types';

/**
 * Handcrafted Expansion Pack: Levels 21..50
 * Uses canonical 960x540 base coordinates so expandStoryLevel seamlessly
 * expands each stage into a full multi-screen world with mid-checkpoint,
 * optical illusions, and physics prank interactions.
 */
export const EXTRA_LEVELS: LevelDef[] = [
  // LEVEL 21
  {
    id: 21,
    title: 'পিছল বরফের মায়া',
    subtitle: 'বরফের মতো পিছলে যাবি—নাকি ছায়াটাই মিথ্যা?',
    prankMechanic: 'পিচ্ছিল মেঝে + ভ্রান্ত ছায়া + ক্ষণস্থায়ী সেতু',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 190, h: 80, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'p2', x: 270, y: 440, w: 130, h: 22, kind: 'temp_safe', activeDuration: 2.0, offDuration: 1.0, illusionType: 'false_shadow' },
      { id: 'p3', x: 465, y: 420, w: 145, h: 22, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'p4', x: 685, y: 395, w: 250, h: 145, kind: 'solid', physicsVariant: 'slippery', slippery: true },
    ],
    hazards: [
      { id: 'h21_1', x: 525, y: 400, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 76, hunterType: 'slow_hunter', minX: 475, maxX: 595 },
      { id: 'h21_2', x: 810, y: 375, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 70 },
    ],
    doors: [
      { id: 'd21', x: 882, y: 343, w: 36, h: 52 },
    ],
  },

  // LEVEL 22
  {
    id: 22,
    title: 'স্প্রিং ও বাউন্সার',
    subtitle: 'বেশি লাফালেই উপরের অদৃশ্য ছাদে ধাক্কা!',
    prankMechanic: 'বাউন্সি প্ল্যাটফর্ম + বাউন্সি অর্ব + মাথার উপর ফাঁদ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 170, h: 80, kind: 'solid' },
      { id: 'b1', x: 255, y: 450, w: 115, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.18 },
      { id: 'ov1', x: 285, y: 318, w: 48, h: 22, kind: 'invisible_block' },
      { id: 'p2', x: 435, y: 380, w: 165, h: 24, kind: 'solid' },
      { id: 'b2', x: 660, y: 420, w: 100, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.2 },
      { id: 'p3', x: 800, y: 350, w: 145, h: 190, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'orb22',
        kind: 'bouncy_orb',
        x: 515,
        y: 340,
        radius: 15,
        vx: 95,
        vy: -140,
        bounciness: 0.92,
        patrolMinX: 445,
        patrolMaxX: 590,
        surfaceY: 380,
        canReboundPlayer: true,
      },
    ],
    hazards: [
      { id: 'fs22', x: 495, y: 360, w: 28, h: 20, dir: 'up', kind: 'fake_spike' },
      { id: 'h22', x: 828, y: 330, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd22', x: 888, y: 298, w: 36, h: 52 },
    ],
  },

  // LEVEL 23
  {
    id: 23,
    title: 'দোলনা সেতুর ধোঁকা',
    subtitle: 'পা রাখলেই মেঝে হেলে পড়বে বা বেঁকে যাবে!',
    prankMechanic: 'টিল্টিং ও বেন্ডিং প্ল্যাটফর্ম + পড়ন্ত ফাঁদ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 170, h: 80, kind: 'solid' },
      { id: 't1', x: 255, y: 440, w: 120, h: 22, kind: 'solid', physicsVariant: 'tilting', tiltOnStep: true },
      { id: 'f_trap', x: 430, y: 440, w: 80, h: 22, kind: 'falling_trap', disguised: true },
      { id: 's_up', x: 420, y: 365, w: 105, h: 20, kind: 'solid', physicsVariant: 'bending', bendOnStep: true },
      { id: 't2', x: 595, y: 350, w: 120, h: 22, kind: 'solid', physicsVariant: 'tilting', tiltOnStep: true },
      { id: 'p2', x: 775, y: 370, w: 165, h: 170, kind: 'solid' },
    ],
    hazards: [
      { id: 'h23_1', x: 635, y: 330, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 70 },
      { id: 'h23_drop', x: 850, y: 120, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 810 },
    ],
    doors: [
      { id: 'd23', x: 886, y: 318, w: 36, h: 52 },
    ],
  },

  // LEVEL 24
  {
    id: 24,
    title: 'গোলকধাঁধার সুইচ',
    subtitle: 'পাথরের গোলা থেকে বেঁচে চাবি খোল!',
    prankMechanic: 'গড়ানো বোল্ডার + তালাবদ্ধ দরজা + ভুয়া মেঝে',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 280, h: 80, kind: 'solid' },
      { id: 'fake24', x: 355, y: 455, w: 120, h: 22, kind: 'fake_solid', disguised: true },
      { id: 'safe24', x: 360, y: 385, w: 110, h: 20, kind: 'invisible_safe' },
      { id: 'p2', x: 525, y: 420, w: 240, h: 120, kind: 'solid' },
      { id: 'p3', x: 815, y: 390, w: 130, h: 150, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'boulder24',
        kind: 'rolling_boulder',
        x: 680,
        y: 395,
        radius: 17,
        vx: -115,
        vy: 0,
        bounciness: 0.45,
        patrolMinX: 540,
        patrolMaxX: 748,
        surfaceY: 420,
      },
    ],
    buttons: [
      { id: 'btn24', x: 700, y: 404, w: 38, h: 16, label: 'সুইচ', action: 'open_door', targetId: 'd24_real' },
    ],
    hazards: [
      { id: 'h24', x: 185, y: 440, w: 30, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'stalker', minX: 110, maxX: 280, triggerRadius: 78 },
    ],
    doors: [
      { id: 'd24_fake', x: 882, y: 338, w: 36, h: 52, isFake: true },
      { id: 'd24_real', x: 545, y: 368, w: 36, h: 52, requiresSwitchId: 'btn24' },
    ],
  },

  // LEVEL 25
  {
    id: 25,
    title: 'অর্ধ-গ্রেভিটি চ্যালেঞ্জ',
    subtitle: 'ভাসতে ভাসতেই কাঁটার ফাঁদ পার হতে হবে!',
    prankMechanic: 'লো-গ্রেভিটি জোন + গভীরতার বিভ্রম + ঘূর্ণায়মান মঞ্চ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 185, h: 80, kind: 'solid' },
      { id: 'r1', x: 315, y: 385, w: 95, h: 22, kind: 'rotating', pivotX: 360, pivotY: 385, orbitRadiusX: 52, orbitRadiusY: 44, speed: 1.5, illusionType: 'fake_depth' },
      { id: 'p2', x: 495, y: 340, w: 135, h: 22, kind: 'solid' },
      { id: 'p3', x: 710, y: 360, w: 230, h: 180, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz25', x: 230, y: 80, w: 420, h: 420, gravityScale: 0.48, variant: 'low_gravity', label: 'হালকা গ্রেভিটি' },
    ],
    hazards: [
      { id: 'h25_1', x: 540, y: 320, w: 30, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
      { id: 'h25_2', x: 785, y: 340, w: 28, h: 20, dir: 'up', kind: 'moving_spike', stealth: true, triggerX: 700, moveRangeX: 60, moveSpeed: 145 },
    ],
    doors: [
      { id: 'd25', x: 882, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 26
  {
    id: 26,
    title: 'উল্টো ছায়ার খেলা',
    subtitle: 'ছায়া নড়ে একদিকে—প্ল্যাটফর্ম যায় অন্যদিকে!',
    prankMechanic: 'মুভিং বিভ্রম + দ্রুত ভঙ্গুর সেতু + পতনশীল কাঁটা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'm1', x: 245, y: 430, w: 100, h: 22, kind: 'moving', dx: 88, speed: 1.65, illusionType: 'shadow_movement' },
      { id: 'c1', x: 475, y: 395, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.24 },
      { id: 'm2', x: 625, y: 375, w: 95, h: 22, kind: 'moving', dy: -48, speed: 1.8, illusionType: 'perspective_illusion' },
      { id: 'p2', x: 780, y: 360, w: 160, h: 180, kind: 'solid' },
    ],
    hazards: [
      { id: 'h26_1', x: 805, y: 110, w: 30, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 760 },
      { id: 'h26_2', x: 840, y: 340, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd26', x: 888, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 27
  {
    id: 27,
    title: 'অবশ সময়ের সেতু',
    subtitle: 'দাঁড়িয়ে পড়লেই পাথর গায়েব—সময় মেপে দৌড়া!',
    prankMechanic: 'ডিলেইড-মুভ ও টাইমড-শিফট + অপেক্ষার ফাঁদ',
    spawn: { x: 60, y: 420 },
    idlePrankEnabled: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 160, h: 80, kind: 'solid' },
      { id: 'dm1', x: 235, y: 435, w: 105, h: 22, kind: 'moving', dx: 65, speed: 1.5, physicsVariant: 'delayed_move', moveDelaySec: 0.55 },
      { id: 'ts1', x: 435, y: 405, w: 110, h: 22, kind: 'solid', physicsVariant: 'timed_shift', timedShiftDelaySec: 0.75, dx: 55, dy: -22 },
      { id: 'ts2', x: 635, y: 380, w: 100, h: 22, kind: 'temp_safe', activeDuration: 1.8, offDuration: 1.0 },
      { id: 'p2', x: 790, y: 380, w: 150, h: 160, kind: 'solid' },
    ],
    triggers: [
      { id: 'tz27', x: 30, y: 380, w: 140, h: 85, triggerWhen: 'wait', waitSeconds: 1.5, effect: 'activate_traps', message: 'দেরি করলেই কাঁটা!' },
    ],
    hazards: [
      { id: 'h27_wait', x: 95, y: 440, w: 30, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'tz27' },
      { id: 'h27_end', x: 825, y: 360, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd27', x: 886, y: 328, w: 36, h: 52 },
    ],
  },

  // LEVEL 28
  {
    id: 28,
    title: 'ভারী পাথরের চাপ',
    subtitle: 'ভারী গ্রেভিটিতে ছোট লাফেই সব শেষ হতে পারে!',
    prankMechanic: 'হাই-গ্রেভিটি + বাউন্সি উদ্ধার পথ + অ্যাম্বুশ হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 180, h: 80, kind: 'solid' },
      { id: 'p2', x: 255, y: 455, w: 120, h: 24, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.24 },
      { id: 'p3', x: 430, y: 420, w: 145, h: 24, kind: 'solid' },
      { id: 'p4', x: 630, y: 435, w: 115, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.25 },
      { id: 'p5', x: 790, y: 390, w: 155, h: 150, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz28', x: 240, y: 120, w: 510, h: 400, gravityScale: 1.48, variant: 'high_gravity', label: 'ভারী গ্রেভিটি' },
    ],
    hazards: [
      { id: 'h28_1', x: 485, y: 400, w: 30, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'ambush_hunter', minX: 440, maxX: 560, triggerRadius: 82 },
      { id: 'h28_2', x: 825, y: 370, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd28', x: 888, y: 338, w: 36, h: 52 },
    ],
  },

  // LEVEL 29
  {
    id: 29,
    title: 'মায়াবী আয়না কক্ষ',
    subtitle: 'একই রকম দেখতে দুটি পথ—একটা সরাসরি খাদ!',
    prankMechanic: 'ডুপ্লিকেট বিভ্রম + অদৃশ্য নিরাপদ পাথর + ভুয়া মেঝে',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'fk1', x: 245, y: 440, w: 135, h: 22, kind: 'fake_solid', disguised: true, illusionType: 'duplicate_platform' },
      { id: 'is1', x: 255, y: 370, w: 105, h: 20, kind: 'invisible_safe' },
      { id: 'mid', x: 445, y: 410, w: 140, h: 24, kind: 'solid' },
      { id: 'fk2', x: 645, y: 430, w: 115, h: 22, kind: 'fake_solid', disguised: true, illusionType: 'duplicate_platform' },
      { id: 'is2', x: 645, y: 350, w: 105, h: 20, kind: 'invisible_safe' },
      { id: 'p2', x: 795, y: 365, w: 145, h: 175, kind: 'solid' },
    ],
    hazards: [
      { id: 'h29', x: 500, y: 390, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd29', x: 885, y: 313, w: 36, h: 52 },
    ],
  },

  // LEVEL 30
  {
    id: 30,
    title: 'ধোঁকাবাজ বস দুর্গ',
    subtitle: 'দরজা নিজেই পালাবে, আর বাক্স এসে ধাক্কা দেবে!',
    prankMechanic: 'বস সুইপার + রিকোশে ক্রেট + পালানো দরজা',
    spawn: { x: 55, y: 420 },
    cameraZoomOnApproach: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 200, h: 80, kind: 'solid' },
      { id: 'c1', x: 270, y: 425, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.23 },
      { id: 'p2', x: 420, y: 400, w: 215, h: 24, kind: 'solid' },
      { id: 'p3', x: 695, y: 380, w: 245, h: 160, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'crate30',
        kind: 'ricochet_crate',
        x: 520,
        y: 370,
        radius: 16,
        vx: 118,
        vy: 0,
        bounciness: 0.85,
        patrolMinX: 432,
        patrolMaxX: 620,
        surfaceY: 400,
        canReboundPlayer: true,
      },
    ],
    hazards: [
      { id: 'boss30', x: 730, y: 360, w: 36, h: 20, dir: 'up', kind: 'boss_sweeper', stealth: true, triggerX: 645, moveRangeX: 140, moveSpeed: 180 },
      { id: 'h30_fs', x: 470, y: 380, w: 28, h: 20, dir: 'up', kind: 'fake_spike' },
    ],
    doors: [
      { id: 'd30_real', x: 882, y: 328, w: 36, h: 52, evadesApproach: true, evadeOffsets: [{ x: 715, y: 328 }] },
    ],
  },

  // LEVEL 31
  {
    id: 31,
    title: 'বিষাক্ত নর্দমার ফাঁদ',
    subtitle: 'পিচ্ছিল মেঝের ভেতর লুকানো গর্ত আর স্টকার কাঁটা!',
    prankMechanic: 'হিডেন হোল + পিচ্ছিল পথ + স্টকার হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 175, h: 80, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'hh1', x: 195, y: 460, w: 72, h: 80, kind: 'hidden_hole', disguised: true },
      { id: 'p2', x: 267, y: 460, w: 185, h: 80, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'ts1', x: 515, y: 420, w: 100, h: 22, kind: 'temp_safe', activeDuration: 1.7, offDuration: 1.0 },
      { id: 'p3', x: 685, y: 390, w: 255, h: 150, kind: 'solid' },
    ],
    hazards: [
      { id: 'h31_st', x: 350, y: 440, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'stalker', minX: 285, maxX: 435, triggerRadius: 85 },
      { id: 'h31_2', x: 785, y: 370, w: 30, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'fast_hunter', minX: 705, maxX: 855, triggerRadius: 76 },
    ],
    doors: [
      { id: 'd31', x: 886, y: 338, w: 36, h: 52 },
    ],
  },

  // LEVEL 32
  {
    id: 32,
    title: 'আত্মার প্রাসাদ',
    subtitle: 'মাঝপথে কন্ট্রোল উল্টাবে—নকল ফ্ল্যাগ থেকে সাবধান!',
    prankMechanic: 'অদৃশ্য হওয়ার বিভ্রম + রিভার্স কন্ট্রোল + ট্রল চেকপয়েন্ট',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 180, h: 80, kind: 'solid' },
      { id: 'd1', x: 260, y: 425, w: 110, h: 22, kind: 'solid', illusionType: 'disappearing_visual' },
      { id: 'p2', x: 435, y: 410, w: 190, h: 130, kind: 'solid' },
      { id: 'd2', x: 685, y: 380, w: 95, h: 22, kind: 'solid', illusionType: 'disappearing_visual' },
      { id: 'p3', x: 815, y: 365, w: 125, h: 175, kind: 'solid' },
    ],
    checkpoints: [
      { id: 'cp32_fake', x: 510, y: 410, isTroll: true, activatesTriggerId: 'cp32_trap' },
    ],
    triggers: [
      { id: 'tz32_rev', x: 440, y: 240, w: 165, h: 180, effect: 'reverse_controls', duration: 2.8, message: 'আবার উল্টো কন্ট্রোল!' },
    ],
    hazards: [
      { id: 'h32_1', x: 560, y: 390, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'cp32_trap' },
      { id: 'h32_2', x: 840, y: 345, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd32', x: 888, y: 313, w: 36, h: 52 },
    ],
  },

  // LEVEL 33
  {
    id: 33,
    title: 'মেঘের ওপর দৌড়',
    subtitle: 'ভাসমান টেলিপোর্ট মঞ্চে চোখের পলকে জায়গা বদল!',
    prankMechanic: 'টেলিপোর্ট প্ল্যাটফর্ম + লো-গ্রেভিটি + মুভিং ব্যাকগ্রাউন্ড মায়া',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'tp1', x: 245, y: 420, w: 95, h: 22, kind: 'teleport', dx: 65, dy: -45, teleportInterval: 2.3, illusionType: 'moving_background' },
      { id: 'tp2', x: 475, y: 370, w: 95, h: 22, kind: 'teleport', dx: 70, dy: 30, teleportInterval: 2.1, illusionType: 'moving_background' },
      { id: 'p2', x: 730, y: 350, w: 210, h: 190, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz33', x: 230, y: 80, w: 460, h: 420, gravityScale: 0.58, variant: 'low_gravity', label: 'আকাশী ভাসমান' },
    ],
    hazards: [
      { id: 'h33_drop', x: 785, y: 110, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 745 },
      { id: 'h33_end', x: 830, y: 330, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd33', x: 886, y: 298, w: 36, h: 52 },
    ],
  },

  // LEVEL 34
  {
    id: 34,
    title: 'প্রাচীন মন্দিরের সুইচ',
    subtitle: 'উপরের সুইচ চেপে নিচের আসল দরজা খোল!',
    prankMechanic: 'দ্বৈত দরজা + পাথরের গোলা + ছদ্মবেশী ভঙ্গুর পথ',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 215, h: 80, kind: 'solid' },
      { id: 'c1', x: 295, y: 420, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.25 },
      { id: 'p_up', x: 450, y: 335, w: 185, h: 22, kind: 'solid' },
      { id: 'p_low', x: 440, y: 455, w: 245, h: 85, kind: 'solid' },
      { id: 'p_end', x: 745, y: 410, w: 195, h: 130, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'boulder34',
        kind: 'rolling_boulder',
        x: 640,
        y: 430,
        radius: 16,
        vx: -108,
        vy: 0,
        bounciness: 0.5,
        patrolMinX: 455,
        patrolMaxX: 670,
        surfaceY: 455,
      },
    ],
    buttons: [
      { id: 'btn34', x: 525, y: 319, w: 38, h: 16, label: 'তালা খোল', action: 'open_door', targetId: 'd34_real' },
    ],
    hazards: [
      { id: 'h34_drop', x: 830, y: 120, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 785 },
      { id: 'h34_amb', x: 790, y: 390, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'fake34_trap' },
    ],
    doors: [
      { id: 'd34_fake', x: 882, y: 358, w: 36, h: 52, isFake: true, triggersOnApproachId: 'fake34_trap' },
      { id: 'd34_real', x: 115, y: 408, w: 36, h: 52, requiresSwitchId: 'btn34' },
    ],
  },

  // LEVEL 35
  {
    id: 35,
    title: 'যান্ত্রিক কারখানা',
    subtitle: 'ঘূর্ণায়মান চাকা আর রিকোশে বাক্সের তালে পা ফেল!',
    prankMechanic: 'দ্বৈত রোটেটিং + রিকোশে ক্রেট + ফাস্ট হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'r1', x: 270, y: 410, w: 92, h: 22, kind: 'rotating', pivotX: 305, pivotY: 410, orbitRadiusX: 48, orbitRadiusY: 36, speed: 1.7 },
      { id: 'p2', x: 430, y: 380, w: 185, h: 24, kind: 'solid' },
      { id: 'r2', x: 690, y: 355, w: 92, h: 22, kind: 'rotating', pivotX: 725, pivotY: 355, orbitRadiusX: 44, orbitRadiusY: 34, speed: 1.9, phaseOffset: 1.5 },
      { id: 'p3', x: 810, y: 360, w: 135, h: 180, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'crate35',
        kind: 'ricochet_crate',
        x: 520,
        y: 352,
        radius: 15,
        vx: -115,
        vy: 0,
        bounciness: 0.9,
        patrolMinX: 442,
        patrolMaxX: 605,
        surfaceY: 380,
        canReboundPlayer: true,
      },
    ],
    hazards: [
      { id: 'h35_1', x: 840, y: 340, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'fast_hunter', minX: 815, maxX: 878, triggerRadius: 72 },
    ],
    doors: [
      { id: 'd35', x: 892, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 36
  {
    id: 36,
    title: 'মরুভূমির মরীচিকা',
    subtitle: 'দূরের দরজাটা আসলে মরীচিকা—উপরের অদৃশ্য সেতু ধর!',
    prankMechanic: 'মিথ্যা এক্সিট বিভ্রম + ভুয়া মেঝে + গোপন উপরের রুট',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 190, h: 80, kind: 'solid' },
      { id: 'fk36', x: 270, y: 455, w: 220, h: 24, kind: 'fake_solid', disguised: true, illusionType: 'false_exit_visual' },
      { id: 'is1', x: 265, y: 380, w: 95, h: 20, kind: 'invisible_safe' },
      { id: 'is2', x: 415, y: 325, w: 95, h: 20, kind: 'invisible_safe' },
      { id: 'p_up', x: 575, y: 295, w: 185, h: 22, kind: 'solid' },
      { id: 'p_low', x: 560, y: 455, w: 370, h: 85, kind: 'solid' },
    ],
    hazards: [
      { id: 'h36_1', x: 815, y: 435, w: 30, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'fake36_amb' },
      { id: 'h36_2', x: 635, y: 275, w: 26, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68, triggerYMax: 315 },
    ],
    doors: [
      { id: 'd36_fake', x: 875, y: 403, w: 36, h: 52, isFake: true, triggersOnApproachId: 'fake36_amb' },
      { id: 'd36_real', x: 705, y: 243, w: 36, h: 52 },
    ],
  },

  // LEVEL 37
  {
    id: 37,
    title: 'গ্লিচ ডাইমেনশন',
    subtitle: 'সেতু সরে যাবে, কন্ট্রোল উল্টাবে—মাথা ঠান্ডা রাখ!',
    prankMechanic: 'টাইমড-শিফট + টেলিপোর্ট + সারপ্রাইজ চেকপয়েন্ট',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'ts1', x: 245, y: 430, w: 105, h: 22, kind: 'solid', physicsVariant: 'timed_shift', timedShiftDelaySec: 0.65, dx: 60, dy: -28 },
      { id: 'p2', x: 430, y: 410, w: 155, h: 130, kind: 'solid' },
      { id: 'tp1', x: 645, y: 385, w: 95, h: 22, kind: 'teleport', dx: 55, dy: -32, teleportInterval: 1.9 },
      { id: 'p3', x: 810, y: 350, w: 135, h: 190, kind: 'solid' },
    ],
    checkpoints: [
      { id: 'cp37_troll', x: 500, y: 410, isTroll: true, surpriseShift: true, activatesTriggerId: 'cp37_shift' },
    ],
    triggers: [
      { id: 'tz37_rev', x: 445, y: 240, w: 135, h: 180, effect: 'reverse_controls', duration: 2.6, message: 'গ্লিচ! ডান-বাম উল্টে গেল!' },
    ],
    hazards: [
      { id: 'h37_1', x: 545, y: 390, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'cp37_shift' },
      { id: 'h37_2', x: 838, y: 330, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd37', x: 888, y: 298, w: 36, h: 52 },
    ],
  },

  // LEVEL 38
  {
    id: 38,
    title: 'স্ফটিক গুহার প্রতিধ্বনি',
    subtitle: 'পিচ্ছিল ও বাউন্সি স্ফটিকের মাঝে লাফানো গোলক!',
    prankMechanic: 'স্লিপারি + বাউন্সি কম্বো + বাউন্সি অর্ব + অ্যাডাপ্টিভ হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'b1', x: 250, y: 445, w: 105, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.22 },
      { id: 'p2', x: 425, y: 365, w: 195, h: 24, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'b2', x: 685, y: 405, w: 95, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.18 },
      { id: 'p3', x: 815, y: 335, w: 130, h: 205, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'orb38',
        kind: 'bouncy_orb',
        x: 520,
        y: 325,
        radius: 15,
        vx: -110,
        vy: -145,
        bounciness: 0.94,
        patrolMinX: 435,
        patrolMaxX: 608,
        surfaceY: 365,
        canReboundPlayer: true,
      },
    ],
    hazards: [
      { id: 'h38_ad', x: 545, y: 345, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'adaptive_hunter', minX: 440, maxX: 605, triggerRadius: 82 },
      { id: 'h38_2', x: 838, y: 315, w: 26, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd38', x: 888, y: 283, w: 36, h: 52 },
    ],
  },

  // LEVEL 39
  {
    id: 39,
    title: 'ভ্রান্ত দূরত্ব',
    subtitle: 'সেতু যত কাছে দেখাচ্ছে, লাফ দিতে গেলে বুঝবি আসল দূরত্ব!',
    prankMechanic: 'দূরত্বের বিভ্রম + টিল্টিং সেতু + ডিকয় দরজা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 't1', x: 250, y: 435, w: 115, h: 22, kind: 'solid', physicsVariant: 'tilting', tiltOnStep: true, illusionType: 'fake_distance' },
      { id: 't2', x: 430, y: 395, w: 115, h: 22, kind: 'solid', physicsVariant: 'tilting', tiltOnStep: true, illusionType: 'fake_distance' },
      { id: 'p_up', x: 615, y: 335, w: 155, h: 22, kind: 'solid' },
      { id: 'p_low', x: 615, y: 445, w: 325, h: 95, kind: 'solid' },
    ],
    hazards: [
      { id: 'h39_1', x: 785, y: 425, w: 30, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'fake39_trap' },
      { id: 'h39_2', x: 650, y: 315, w: 26, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 66, triggerYMax: 355 },
    ],
    doors: [
      { id: 'd39_fake', x: 878, y: 393, w: 36, h: 52, isFake: true, triggersOnApproachId: 'fake39_trap' },
      { id: 'd39_real', x: 718, y: 283, w: 36, h: 52 },
    ],
  },

  // LEVEL 40
  {
    id: 40,
    title: 'অগ্নিগিরির মাঝারি বস',
    subtitle: 'ভারী তাপ, গড়ানো পাথর আর পালানো বস দরজা!',
    prankMechanic: 'মাইলস্টোন বস: হাই-গ্রেভিটি + বোল্ডার + বস সুইপার + পালানো দরজা',
    spawn: { x: 55, y: 420 },
    cameraZoomOnApproach: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 185, h: 80, kind: 'solid' },
      { id: 'c1', x: 265, y: 425, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.22 },
      { id: 'p2', x: 420, y: 405, w: 205, h: 24, kind: 'solid' },
      { id: 'p3', x: 690, y: 385, w: 255, h: 155, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz40', x: 250, y: 120, w: 200, h: 380, gravityScale: 1.38, variant: 'high_gravity', label: 'আগ্নেয় চাপ' },
    ],
    physicsObjects: [
      {
        id: 'boulder40',
        kind: 'rolling_boulder',
        x: 590,
        y: 380,
        radius: 17,
        vx: -125,
        vy: 0,
        bounciness: 0.5,
        patrolMinX: 432,
        patrolMaxX: 615,
        surfaceY: 405,
      },
    ],
    hazards: [
      { id: 'boss40', x: 720, y: 365, w: 36, h: 20, dir: 'up', kind: 'boss_sweeper', stealth: true, triggerX: 635, moveRangeX: 150, moveSpeed: 195 },
      { id: 'h40_drop', x: 840, y: 105, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 790 },
    ],
    doors: [
      { id: 'd40_real', x: 882, y: 333, w: 36, h: 52, evadesApproach: true, evadeOffsets: [{ x: 705, y: 333 }] },
    ],
  },

  // LEVEL 41
  {
    id: 41,
    title: 'টেলি-গ্রেভিটি গোলক',
    subtitle: 'ভাসতে ভাসতে উল্টো ছাদে—তারপর টেলিপোর্ট সেতু!',
    prankMechanic: 'উল্টো + লো-গ্রেভিটি + টেলিপোর্ট + অদৃশ্য ব্লক',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 170, h: 80, kind: 'solid' },
      { id: 'ceil41', x: 245, y: 60, w: 265, h: 32, kind: 'solid' },
      { id: 'inv41', x: 210, y: 340, w: 42, h: 20, kind: 'invisible_block' },
      { id: 'tp41', x: 565, y: 400, w: 95, h: 22, kind: 'teleport', dx: 65, dy: -28, teleportInterval: 1.9 },
      { id: 'p2', x: 750, y: 375, w: 190, h: 165, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz41_inv', x: 245, y: 50, w: 265, h: 450, gravityScale: -1, variant: 'invert', label: 'উল্টো গ্রেভিটি' },
      { id: 'gz41_low', x: 545, y: 120, w: 185, h: 380, gravityScale: 0.55, variant: 'low_gravity', label: 'হালকা গ্রেভিটি' },
    ],
    hazards: [
      { id: 'h41_ceil', x: 365, y: 92, w: 36, h: 20, dir: 'down', kind: 'pop_spike', triggerRadius: 85 },
      { id: 'h41_end', x: 815, y: 355, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 70 },
    ],
    doors: [
      { id: 'd41', x: 886, y: 323, w: 36, h: 52 },
    ],
  },

  // LEVEL 42
  {
    id: 42,
    title: 'নিরাপদ ছলনা',
    subtitle: 'যে পথটাকে সবচেয়ে নিরাপদ ভাববি, ঠিক ওটাই গর্ত!',
    prankMechanic: 'নকল নিরাপদ বিভ্রম + লুকানো গর্ত + স্টকার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 190, h: 80, kind: 'solid' },
      { id: 'hh42', x: 210, y: 460, w: 72, h: 80, kind: 'hidden_hole', disguised: true, illusionType: 'fake_safe_visual' },
      { id: 'p2', x: 282, y: 460, w: 175, h: 80, kind: 'solid', illusionType: 'fake_safe_visual' },
      { id: 'c42', x: 520, y: 420, w: 95, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.22 },
      { id: 'p3', x: 685, y: 390, w: 255, h: 150, kind: 'solid' },
    ],
    hazards: [
      { id: 'h42_1', x: 360, y: 440, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'stalker', minX: 295, maxX: 440, triggerRadius: 82 },
      { id: 'h42_2', x: 785, y: 370, w: 30, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd42', x: 886, y: 338, w: 36, h: 52 },
    ],
  },

  // LEVEL 43
  {
    id: 43,
    title: 'স্কেলের ভেলকি',
    subtitle: 'সেতুর আকার চোখের সামনেই বড়-ছোট হবে—সুইচ খুঁজিস!',
    prankMechanic: 'ভিজ্যুয়াল স্কেল বিভ্রম + বেন্ডিং মঞ্চ + সুইচ তালা',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 185, h: 80, kind: 'solid' },
      { id: 'b1', x: 265, y: 430, w: 110, h: 22, kind: 'solid', physicsVariant: 'bending', bendOnStep: true, illusionType: 'visual_scale' },
      { id: 'p2', x: 445, y: 395, w: 165, h: 24, kind: 'solid', illusionType: 'visual_scale' },
      { id: 'p3', x: 675, y: 355, w: 265, h: 185, kind: 'solid' },
    ],
    buttons: [
      { id: 'btn43', x: 785, y: 339, w: 38, h: 16, label: 'দরজা খোল', action: 'open_door', targetId: 'd43_real' },
    ],
    hazards: [
      { id: 'h43_1', x: 500, y: 375, w: 30, h: 20, dir: 'up', kind: 'moving_spike', stealth: true, triggerX: 425, moveRangeX: 72, moveSpeed: 165 },
      { id: 'h43_2', x: 720, y: 335, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'btn43' },
    ],
    doors: [
      { id: 'd43_fake', x: 882, y: 303, w: 36, h: 52, isFake: true },
      { id: 'd43_real', x: 550, y: 343, w: 36, h: 52, requiresSwitchId: 'btn43' },
    ],
  },

  // LEVEL 44
  {
    id: 44,
    title: 'পেন্ডুলাম কারাগার',
    subtitle: 'তিনটি ঘূর্ণায়মান দোলনায় চড়ে মাথার ওপর থেকে কাঁটা এড়া!',
    prankMechanic: 'ট্রিপল রোটেটিং + বাউন্সি অর্ব + ফলিং স্পাইক',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 155, h: 80, kind: 'solid' },
      { id: 'r1', x: 245, y: 415, w: 92, h: 22, kind: 'rotating', pivotX: 285, pivotY: 415, orbitRadiusX: 44, orbitRadiusY: 32, speed: 1.7 },
      { id: 'r2', x: 430, y: 385, w: 92, h: 22, kind: 'rotating', pivotX: 470, pivotY: 385, orbitRadiusX: 46, orbitRadiusY: 34, speed: 1.85, phaseOffset: 1.6 },
      { id: 'r3', x: 615, y: 365, w: 92, h: 22, kind: 'rotating', pivotX: 655, pivotY: 365, orbitRadiusX: 44, orbitRadiusY: 32, speed: 1.95, phaseOffset: 3.1 },
      { id: 'p2', x: 765, y: 360, w: 180, h: 180, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'orb44',
        kind: 'bouncy_orb',
        x: 840,
        y: 315,
        radius: 15,
        vx: -90,
        vy: -130,
        bounciness: 0.9,
        patrolMinX: 775,
        patrolMaxX: 905,
        surfaceY: 360,
        canReboundPlayer: true,
      },
    ],
    hazards: [
      { id: 'h44_drop', x: 800, y: 100, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 755 },
    ],
    doors: [
      { id: 'd44', x: 888, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 45
  {
    id: 45,
    title: 'চক্রব্যূহের তালা',
    subtitle: 'অদৃশ্য পথে উঠে সুইচ চাপ—নয়তো বাক্স তোকে খাঁচায় ফেলবে!',
    prankMechanic: 'ভুয়া মেঝে + অদৃশ্য সেতু + রিকোশে ক্রেট + অ্যাডাপ্টিভ হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 175, h: 80, kind: 'solid' },
      { id: 'fk45', x: 255, y: 455, w: 135, h: 22, kind: 'fake_solid', disguised: true },
      { id: 'is45', x: 265, y: 380, w: 105, h: 20, kind: 'invisible_safe' },
      { id: 'p2', x: 445, y: 395, w: 235, h: 24, kind: 'solid' },
      { id: 'p3', x: 745, y: 365, w: 195, h: 175, kind: 'solid' },
    ],
    physicsObjects: [
      {
        id: 'crate45',
        kind: 'ricochet_crate',
        x: 560,
        y: 367,
        radius: 16,
        vx: 112,
        vy: 0,
        bounciness: 0.88,
        patrolMinX: 455,
        patrolMaxX: 668,
        surfaceY: 395,
        canReboundPlayer: true,
      },
    ],
    buttons: [
      { id: 'btn45', x: 815, y: 349, w: 38, h: 16, label: 'চাবি', action: 'open_door', targetId: 'd45_real' },
    ],
    hazards: [
      { id: 'h45_ad', x: 600, y: 375, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'adaptive_hunter', minX: 460, maxX: 660, triggerRadius: 82 },
      { id: 'h45_amb', x: 855, y: 345, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'fake45_trap' },
    ],
    doors: [
      { id: 'd45_fake', x: 886, y: 313, w: 36, h: 52, isFake: true, triggersOnApproachId: 'fake45_trap' },
      { id: 'd45_real', x: 460, y: 343, w: 36, h: 52, requiresSwitchId: 'btn45' },
    ],
  },

  // LEVEL 46
  {
    id: 46,
    title: 'ঘূর্ণি মেঝে',
    subtitle: 'সেতু বাঁকলে সাথে কন্ট্রোলও উল্টে যেতে পারে!',
    prankMechanic: 'পার্সপেক্টিভ রোটেশন + ডিলেইড-মুভ + রিভার্স কন্ট্রোল',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid' },
      { id: 'dm46', x: 245, y: 430, w: 105, h: 22, kind: 'moving', dx: 70, speed: 1.6, physicsVariant: 'delayed_move', moveDelaySec: 0.5, illusionType: 'perspective_rotation' },
      { id: 'p2', x: 455, y: 405, w: 185, h: 24, kind: 'solid', illusionType: 'perspective_rotation' },
      { id: 't46', x: 695, y: 375, w: 100, h: 22, kind: 'solid', physicsVariant: 'tilting', tiltOnStep: true },
      { id: 'p3', x: 825, y: 360, w: 120, h: 180, kind: 'solid' },
    ],
    triggers: [
      { id: 'tz46', x: 465, y: 240, w: 160, h: 170, effect: 'reverse_controls', duration: 2.5, message: 'ঘূর্ণি মোড়—কন্ট্রোল উল্টাল!' },
    ],
    hazards: [
      { id: 'h46_1', x: 540, y: 385, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
      { id: 'h46_2', x: 845, y: 340, w: 26, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 68 },
    ],
    doors: [
      { id: 'd46', x: 892, y: 308, w: 36, h: 52 },
    ],
  },

  // LEVEL 47
  {
    id: 47,
    title: 'ক্ষুদ্র শূন্যতা',
    subtitle: 'সেতু একের পর এক উধাও হবে—গোপন পথ ধরলে তবেই বাঁচবি!',
    prankMechanic: 'স্ট্যাগার্ড টেম্প-সেফ + অদৃশ্য উপরের পথ + ফাস্ট হান্টার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 160, h: 80, kind: 'solid' },
      { id: 'ts1', x: 240, y: 430, w: 95, h: 22, kind: 'temp_safe', activeDuration: 1.65, offDuration: 0.95, phaseOffset: 0 },
      { id: 'ts2', x: 395, y: 395, w: 95, h: 22, kind: 'temp_safe', activeDuration: 1.65, offDuration: 0.95, phaseOffset: 0.9 },
      { id: 'is_up', x: 430, y: 315, w: 95, h: 20, kind: 'invisible_safe', isSecret: true },
      { id: 'ts3', x: 550, y: 370, w: 95, h: 22, kind: 'temp_safe', activeDuration: 1.65, offDuration: 0.95, phaseOffset: 1.8 },
      { id: 'p2', x: 715, y: 365, w: 225, h: 175, kind: 'solid' },
    ],
    hazards: [
      { id: 'h47_fh', x: 785, y: 345, w: 30, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'fast_hunter', minX: 730, maxX: 865, triggerRadius: 80 },
    ],
    doors: [
      { id: 'd47', x: 886, y: 313, w: 36, h: 52 },
    ],
  },

  // LEVEL 48
  {
    id: 48,
    title: 'গ্রেভিটি বিভ্রম',
    subtitle: 'ভালো করে দেখ—কোন দিকটা আসল নিচে আর কোনটা ধোঁকা!',
    prankMechanic: 'গ্রেভিটি বিভ্রম + ইনভার্ট ছাদ + বস সুইপার',
    spawn: { x: 60, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 185, h: 80, kind: 'solid' },
      { id: 'p_ill', x: 255, y: 440, w: 130, h: 22, kind: 'solid', illusionType: 'fake_depth' },
      { id: 'ceil48', x: 425, y: 55, w: 255, h: 32, kind: 'solid' },
      { id: 'p2', x: 730, y: 380, w: 215, h: 160, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz48_ill', x: 245, y: 120, w: 155, h: 360, gravityScale: 0.85, variant: 'gravity_illusion', label: 'ভ্রান্ত গ্রেভিটি' },
      { id: 'gz48_inv', x: 420, y: 45, w: 265, h: 460, gravityScale: -1, variant: 'invert', label: 'উল্টো ছাদ' },
    ],
    hazards: [
      { id: 'h48_sw', x: 465, y: 87, w: 36, h: 20, dir: 'down', kind: 'boss_sweeper', stealth: true, triggerX: 420, moveRangeX: 145, moveSpeed: 185 },
      { id: 'h48_end', x: 810, y: 360, w: 28, h: 20, dir: 'up', kind: 'pop_spike', triggerRadius: 72 },
    ],
    doors: [
      { id: 'd48', x: 886, y: 328, w: 36, h: 52 },
    ],
  },

  // LEVEL 49
  {
    id: 49,
    title: 'চূড়ান্ত মহাপরীক্ষা',
    subtitle: 'পিচ্ছিল বরফ, বাউন্স, টেলিপোর্ট ও পালাতে থাকা দরজা—এক সাথে সব!',
    prankMechanic: 'সব ফিজিক্স ও বিভ্রম কৌশল + পালানো দরজা',
    spawn: { x: 55, y: 420 },
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 165, h: 80, kind: 'solid', physicsVariant: 'slippery', slippery: true },
      { id: 'b1', x: 245, y: 440, w: 100, h: 22, kind: 'solid', physicsVariant: 'bouncy', bounceFactor: 1.22 },
      { id: 'tp1', x: 415, y: 360, w: 95, h: 22, kind: 'teleport', dx: 65, dy: -22, teleportInterval: 1.85 },
      { id: 'c1', x: 590, y: 350, w: 90, h: 20, kind: 'crumble', disguised: true, crumbleDelay: 0.22 },
      { id: 'p2', x: 740, y: 355, w: 205, h: 185, kind: 'solid' },
    ],
    hazards: [
      { id: 'h49_1', x: 775, y: 335, w: 28, h: 20, dir: 'up', kind: 'pop_spike', hunterType: 'adaptive_hunter', minX: 748, maxX: 870, triggerRadius: 78 },
      { id: 'h49_drop', x: 855, y: 100, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, triggerX: 810 },
    ],
    doors: [
      { id: 'd49', x: 888, y: 303, w: 36, h: 52, evadesApproach: true, evadeOffsets: [{ x: 755, y: 303 }] },
    ],
  },

  // LEVEL 50
  {
    id: 50,
    title: 'মহা-অভিশপ্ত সম্রাট',
    subtitle: 'পঞ্চাশতম মহা-বস—সব ফাঁদ আজ একসাথে তোর সামনে!',
    prankMechanic: 'গ্র্যান্ড বস: বোল্ডার + অর্ব + উল্টো গ্রেভিটি + বস সুইপার + নকল দরজা',
    spawn: { x: 55, y: 420 },
    idlePrankEnabled: true,
    cameraZoomOnApproach: true,
    platforms: [
      { id: 'p1', x: 20, y: 460, w: 185, h: 80, kind: 'solid' },
      { id: 'ts50', x: 260, y: 420, w: 95, h: 22, kind: 'solid', physicsVariant: 'timed_shift', timedShiftDelaySec: 0.65, dx: 55, dy: -25 },
      { id: 'p2', x: 430, y: 390, w: 195, h: 24, kind: 'solid' },
      { id: 'ceil50', x: 440, y: 65, w: 175, h: 30, kind: 'solid' },
      { id: 'p3', x: 685, y: 350, w: 260, h: 190, kind: 'solid' },
    ],
    gravityZones: [
      { id: 'gz50', x: 435, y: 55, w: 185, h: 420, gravityScale: -1, variant: 'invert', label: 'সম্রাট গ্রেভিটি' },
    ],
    physicsObjects: [
      {
        id: 'boulder50',
        kind: 'rolling_boulder',
        x: 785,
        y: 325,
        radius: 17,
        vx: -125,
        vy: 0,
        bounciness: 0.55,
        patrolMinX: 695,
        patrolMaxX: 865,
        surfaceY: 350,
      },
      {
        id: 'orb50',
        kind: 'bouncy_orb',
        x: 525,
        y: 340,
        radius: 14,
        vx: 95,
        vy: -135,
        bounciness: 0.9,
        patrolMinX: 440,
        patrolMaxX: 610,
        surfaceY: 390,
        canReboundPlayer: true,
      },
    ],
    triggers: [
      { id: 'tz50_rev', x: 690, y: 190, w: 115, h: 165, effect: 'reverse_controls', duration: 2.2, message: 'সম্রাটের শেষ ধাক্কা!' },
    ],
    hazards: [
      { id: 'boss50_ceil', x: 465, y: 95, w: 34, h: 20, dir: 'down', kind: 'boss_sweeper', stealth: true, triggerX: 425, moveRangeX: 110, moveSpeed: 185 },
      { id: 'boss50_amb', x: 825, y: 330, w: 28, h: 20, dir: 'up', kind: 'pop_spike', activateOnTriggerId: 'boss50_exit' },
      { id: 'boss50_drop', x: 860, y: 95, w: 28, h: 24, dir: 'down', kind: 'falling_spike', stealth: true, activateOnTriggerId: 'boss50_exit' },
    ],
    doors: [
      { id: 'd50_fake', x: 892, y: 298, w: 36, h: 52, isFake: true, triggersOnApproachId: 'boss50_exit' },
      { id: 'd50_real', x: 705, y: 298, w: 36, h: 52, evadesApproach: true, evadeOffsets: [{ x: 855, y: 298 }] },
    ],
  },
];
