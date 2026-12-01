import type {
  DeathHistoryEntry,
  DeathReason,
  EvolutionDebugSummary,
  EvolutionDirective,
  HabitCounterMode,
  PlayerBehaviorProfile,
  PrankCategoryId,
  PrankPresentationStyle,
  PrankVariation,
  TrapPersonality,
} from './types';

const EVOLUTION_STORAGE_KEY = 'matha_gorom_devil_evolution';
const MAX_HISTORY_ENTRIES = 50;

export const ALL_PRANK_CATEGORIES: PrankCategoryId[] = [
  'invisible_trap',
  'fake_exit',
  'disappearing_platform',
  'moving_platform',
  'false_checkpoint',
  'environmental_transformation',
  'fake_safe_zone',
  'unexpected_route',
  'gravity_puzzle',
  'timing_deception',
  'multi_stage_trap',
  'fake_victory',
  'illusion',
  'character_control',
  'ai_coordinated',
  'hidden_alternate_route',
  'unexpected_level_transition',
  'reverse_expectation',
];

export const PRANK_CATEGORY_LABELS: Record<PrankCategoryId, string> = {
  invisible_trap: 'অদৃশ্য ফাঁদ প্র্যাংক',
  fake_exit: 'নকল দরজা প্র্যাংক',
  disappearing_platform: 'ভ্যানিশ প্ল্যাটফর্ম প্র্যাংক',
  moving_platform: 'চলন্ত প্ল্যাটফর্ম চক্রান্ত',
  false_checkpoint: 'ভুয়া চেকপয়েন্ট প্র্যাংক',
  environmental_transformation: 'পরিবেশগত বদল প্র্যাংক',
  fake_safe_zone: 'নকল নিরাপদ স্থান',
  unexpected_route: 'অপ্রত্যাশিত রুট প্র্যাংক',
  gravity_puzzle: 'মাধ্যাকর্ষণ ধাঁধা প্র্যাংক',
  timing_deception: 'সময়ের বিভ্রান্তি প্র্যাংক',
  multi_stage_trap: 'বহু-ধাপ ফাঁদ প্র্যাংক',
  fake_victory: 'নকল বিজয় ধোঁকা',
  illusion: 'মায়াজাল প্র্যাংক',
  character_control: 'কন্ট্রোল চ্যালেঞ্জ প্র্যাংক',
  ai_coordinated: 'এআই সমন্বিত ফাঁদ',
  hidden_alternate_route: 'গোপন বিকল্প পথ প্র্যাংক',
  unexpected_level_transition: 'অপ্রত্যাশিত লেভেল বদল',
  reverse_expectation: 'উল্টো প্রত্যাশা প্র্যাংক',
};

const ALL_PRESENTATION_STYLES: PrankPresentationStyle[] = [
  'glitch_shift',
  'fake_restart',
  'character_mock',
  'fake_victory_troll',
  'mysterious_countdown',
  'title_hijack',
  'devil_card_flip',
  'surprise_reveal',
];

function makeVar(
  id: string,
  categoryId: PrankCategoryId,
  titleBn: string,
  subtitleTwistBn: string,
  minEvolutionTier: number,
  presentationStyle: PrankPresentationStyle,
  habitCounters: HabitCounterMode[],
  preferredPersonality: TrapPersonality,
  preferredModule: string,
  mechanicNote: string
): PrankVariation {
  return {
    id,
    categoryId,
    categoryBn: PRANK_CATEGORY_LABELS[categoryId],
    titleBn,
    subtitleTwistBn,
    minEvolutionTier,
    presentationStyle,
    habitCounters,
    preferredPersonality,
    preferredModule,
    mechanicNote,
  };
}

/**
 * 54 Distinct Prank Variations across all 18 Categories (3 unique variations per category).
 */
export const PRANK_CATALOG: PrankVariation[] = [
  // 1. Invisible Trap Prank
  makeVar(
    'inv_1_floor_erupt',
    'invisible_trap',
    'গুপ্ত মেঝের কাঁটা',
    'নিরাপদ মেঝে ভেবে পা রাখলেই কাঁটা উঠবে!',
    1,
    'surprise_reveal',
    ['continuous_run', 'memorizer'],
    'hunter',
    'ambush',
    'stealth pop_spike placed along smooth solid pads'
  ),
  makeVar(
    'inv_2_overhead_bonk',
    'invisible_trap',
    'অদৃশ্য আকাশ-বাঁধা',
    'উঁচু লাফ দিলেই অদৃশ্য ব্লকে ধাক্কা!',
    1,
    'character_mock',
    ['early_jump', 'balanced'],
    'predictor',
    'gap_run',
    'invisible_block positioned on common jump arcs'
  ),
  makeVar(
    'inv_3_exit_perimeter',
    'invisible_trap',
    'দরজার সামনে অদৃশ্য পাহারা',
    'দরজা ছোঁয়ার ঠিক আগেই অদৃশ্য ফাঁদ জেগে ওঠে!',
    2,
    'glitch_shift',
    ['continuous_run', 'route_locked'],
    'guardian',
    'ambush',
    'exit proximity pop_spike ambush before true exit'
  ),

  // 2. Fake Exit Prank
  makeVar(
    'fex_1_twin_swap',
    'fake_exit',
    'যমজ দরজার প্রতারণা',
    'দুটো দরজা—আসলটা এবার জায়গা বদলেছে!',
    1,
    'devil_card_flip',
    ['route_locked', 'memorizer'],
    'deception',
    'gap_run',
    'swaps upper/lower door height cleanly against preferred route'
  ),
  makeVar(
    'fex_2_runner_door',
    'fake_exit',
    'পলাতক শেষ দরজা',
    'কাছে গেলেই দরজা সরে যায়!',
    2,
    'character_mock',
    ['continuous_run', 'early_jump'],
    'chaos',
    'kinetic',
    'evading real door with safe fallback pad'
  ),
  makeVar(
    'fex_3_bait_switch_exit',
    'fake_exit',
    'সুইচ-খোলা ভুয়া দরজা',
    'সহজ দরজাটা নকল—গোপন সুইচেই আসল পথ!',
    3,
    'title_hijack',
    ['route_locked', 'waiter'],
    'deception',
    'puzzle_switch',
    'fake door bait paired with reachable real switch door'
  ),

  // 3. Disappearing Platform Prank
  makeVar(
    'dis_1_quick_crumble',
    'disappearing_platform',
    'ভঙ্গুর প্রতারক পাথর',
    'পা রাখার এক পলকেই মাটি গায়েব!',
    1,
    'fake_restart',
    ['waiter', 'continuous_run'],
    'deception',
    'gap_run',
    'disguised crumble bridge with nearby fallback stepping pad'
  ),
  makeVar(
    'dis_2_phase_blink',
    'disappearing_platform',
    'লুকোচুরি সেতু',
    'কখন থাকে, কখন নেই—তাল মেলাতে পারবি?',
    1,
    'mysterious_countdown',
    ['early_jump', 'waiter'],
    'intelligent_platform',
    'temp_safe',
    'staggered temp_safe phase intervals'
  ),
  makeVar(
    'dis_3_chain_collapse',
    'disappearing_platform',
    'ধারাবাহিক ভাঙা সেতু',
    'দাঁড়ালেই পরের প্ল্যাটফর্ম ভাঙতে শুরু করে!',
    2,
    'glitch_shift',
    ['waiter', 'memorizer'],
    'intelligent_platform',
    'temp_safe',
    'alternating phaseOffsets on multi-pad temp_safe run'
  ),

  // 4. Moving Platform Prank
  makeVar(
    'mov_1_mid_reverse',
    'moving_platform',
    'মাঝপথে ইউ-টার্ন সেতু',
    'মাঝখানে পৌঁছাতেই প্ল্যাটফর্ম উল্টো ছোটে!',
    1,
    'devil_card_flip',
    ['continuous_run', 'early_jump'],
    'intelligent_platform',
    'kinetic',
    'moving platform with reverseOnMid surprise twist'
  ),
  makeVar(
    'mov_2_orbit_wheel',
    'moving_platform',
    'ঘূর্ণি আকাশ-চাকা',
    'বৃত্তাকার পথে ঘুরছে—ঠিক সময়ে লাফ দে!',
    2,
    'surprise_reveal',
    ['early_jump', 'waiter'],
    'intelligent_platform',
    'kinetic',
    'rotating orbit platform with dynamic tempo'
  ),
  makeVar(
    'mov_3_blink_ferry',
    'moving_platform',
    'টেলিপোর্ট ফেরি',
    'চোখের পলকে প্ল্যাটফর্ম অন্য পারে চলে যায়!',
    3,
    'glitch_shift',
    ['waiter', 'memorizer'],
    'chaos',
    'kinetic',
    'teleporting kinetic ferry platform across chasm'
  ),

  // 5. False Checkpoint Prank
  makeVar(
    'fcp_1_traitor_flag',
    'false_checkpoint',
    'বেইমান সবুজ পতাকা',
    'নিরাপদ ভেবে সেভ করলি? ওটাই ফাঁদ ট্রিগার!',
    1,
    'character_mock',
    ['waiter', 'route_locked'],
    'deception',
    'ambush',
    'troll checkpoint activating nearby falling spike + real checkpoint backup'
  ),
  makeVar(
    'fcp_2_ceiling_flag',
    'false_checkpoint',
    'পতাকার নিচে আকাশ-ফাঁদ',
    'পতাকা ছুঁলেই মাথার ওপর থেকে পাথর নামে!',
    2,
    'fake_restart',
    ['continuous_run', 'memorizer'],
    'predictor',
    'puzzle_switch',
    'decoy checkpoint linked to overhead falling_spike'
  ),
  makeVar(
    'fcp_3_fake_shift_flag',
    'false_checkpoint',
    'বিভ্রান্তিকর সেভ-পয়েন্ট',
    'চেকপয়েন্ট না গ্লিচ—বুঝতেই পারবি না!',
    3,
    'glitch_shift',
    ['balanced', 'memorizer'],
    'chaos',
    'ambush',
    'surpriseShift decoy checkpoint alongside real checkpoint'
  ),

  // 6. Environmental Transformation Prank
  makeVar(
    'env_1_crosswind',
    'environmental_transformation',
    'উত্তাল ঝোড়ো হাওয়া',
    'হঠাৎ দমকা বাতাস তোর লাফ সরিয়ে দেবে!',
    1,
    'surprise_reveal',
    ['early_jump', 'continuous_run'],
    'chaos',
    'gap_run',
    'lateral wind gust env_shift trigger during platform gaps'
  ),
  makeVar(
    'env_2_headwind_push',
    'environmental_transformation',
    'বিপরীত সাইক্লোন ধাক্কা',
    'দৌড়ানোর সময় সামনে থেকে প্রবল ঝড় ধাক্কা দেয়!',
    2,
    'title_hijack',
    ['continuous_run', 'balanced'],
    'guardian',
    'ambush',
    'counter-direction wind gust zone inside run gauntlet'
  ),
  makeVar(
    'env_3_storm_combo',
    'environmental_transformation',
    'ঘূর্ণিঝড় ও অদৃশ্য কাঁটা',
    'আবহাওয়া বদলালেই গোপন কাঁটা সক্রিয়!',
    3,
    'glitch_shift',
    ['waiter', 'route_locked'],
    'chaos',
    'gravity',
    'env_shift trigger coupled with storm ambient events'
  ),

  // 7. Fake Safe Zone Prank
  makeVar(
    'fsz_1_hollow_sanctuary',
    'fake_safe_zone',
    'অভিশপ্ত বিশ্রাম-মঞ্চ',
    'শান্ত জায়গা ভেবে দাঁড়ালেই পায়ের তলা খুলবে!',
    1,
    'mysterious_countdown',
    ['waiter', 'memorizer'],
    'deception',
    'ambush',
    'hidden_hole center tile disguised inside solid sanctuary pad'
  ),
  makeVar(
    'fsz_2_mirage_bridge',
    'fake_safe_zone',
    'মরীচিকা সেতু',
    'উপরের সহজ সেতুটা শুধু ছায়া—বাতাসে মিলিয়ে যায়!',
    2,
    'devil_card_flip',
    ['route_locked', 'early_jump'],
    'deception',
    'vertical_climb',
    'fake_solid mirage decoy above safe lower route'
  ),
  makeVar(
    'fsz_3_wait_ambush_pad',
    'fake_safe_zone',
    'অলস-শিকারি প্ল্যাটফর্ম',
    '১.৫ সেকেন্ড দাঁড়ালেই নিচ থেকে কাঁটা!',
    2,
    'character_mock',
    ['waiter', 'balanced'],
    'hunter',
    'temp_safe',
    'wait-triggered ambush beneath safe-looking pad'
  ),

  // 8. Unexpected Route Prank
  makeVar(
    'uxr_1_route_flip',
    'unexpected_route',
    'উল্টে যাওয়া পথ',
    'আগের পরিচিত পথটা এবার বদলে গেছে!',
    1,
    'title_hijack',
    ['route_locked', 'memorizer'],
    'deception',
    'vertical_climb',
    'flips upper vs lower walkable paths relative to player habit'
  ),
  makeVar(
    'uxr_2_backtrack_secret',
    'unexpected_route',
    'পেছনে ফেরার ধাঁধা',
    'সবসময় ডানে গেলেই হয় না—মাঝেমধ্যে ডানে গিয়ে বাঁয়ে আসল চাবি!',
    2,
    'surprise_reveal',
    ['continuous_run', 'route_locked'],
    'guardian',
    'puzzle_switch',
    'hidden safe bypass platform offsetting main trap corridor'
  ),
  makeVar(
    'uxr_3_drop_bypass',
    'unexpected_route',
    'নিচে ঝাঁপ শর্টকাট',
    'খাদ মনে হয়েছিল? ওখানেই লুকানো সেতু!',
    3,
    'devil_card_flip',
    ['early_jump', 'memorizer'],
    'intelligent_platform',
    'vertical_climb',
    'mid-gap invisible_safe landing pad below main level'
  ),

  // 9. Gravity Puzzle Prank
  makeVar(
    'grv_1_ceiling_walk',
    'gravity_puzzle',
    'ছাদে হাঁটার উল্টো জগত',
    'হঠাৎ নিচ আর উপর উল্টে গেল!',
    1,
    'glitch_shift',
    ['continuous_run', 'early_jump'],
    'predictor',
    'gravity',
    'inverted gravity zone with safe ceiling walkway'
  ),
  makeVar(
    'grv_2_double_flip',
    'gravity_puzzle',
    'দ্বৈত মাধ্যাকর্ষণ ফাঁদ',
    'ছাদে গিয়েও শান্তি নেই—মাথায় লুকানো কাঁটা!',
    2,
    'devil_card_flip',
    ['memorizer', 'route_locked'],
    'chaos',
    'gravity',
    'ceiling pop_spike ambush inside gravity zone'
  ),
  makeVar(
    'grv_3_low_g_float',
    'gravity_puzzle',
    'হালকা ভাসমান ধাঁধা',
    'এবার লাফ দিলে আকাশে ভেসে যাবি—সাবধানে নাম!',
    3,
    'mysterious_countdown',
    ['early_jump', 'balanced'],
    'intelligent_platform',
    'gravity',
    'reduced positive gravity zone altering jump rhythm'
  ),

  // 10. Timing Deception Prank
  makeVar(
    'tim_1_late_bite',
    'timing_deception',
    'দেরিতে জাগা ফাঁদ',
    'পাড়ি দিয়েছিস ভেবে স্বস্তি? অর্ধেক সেকেন্ড পরেই বিস্ফোরণ!',
    1,
    'mysterious_countdown',
    ['waiter', 'continuous_run'],
    'hunter',
    'temp_safe',
    'trigger wait/exit_approach delayed hazard'
  ),
  makeVar(
    'tim_2_desync_pads',
    'timing_deception',
    'বেতাল প্ল্যাটফর্ম',
    'আগের ছন্দে লাফ দিলে এবার ঠিক ফাঁকে পড়বি!',
    2,
    'fake_restart',
    ['early_jump', 'memorizer'],
    'intelligent_platform',
    'temp_safe',
    'custom phaseOffset & speedMultiplier breaking muscle-memory rhythm'
  ),
  makeVar(
    'tim_3_jump_over_bite',
    'timing_deception',
    'লাফের মাঝপথে কামড়',
    'মাটি থেকে না—শূন্যে লাফ দিলেই ফাঁদ ট্রিগার!',
    2,
    'surprise_reveal',
    ['early_jump', 'continuous_run'],
    'predictor',
    'gap_run',
    'jump_over trigger zone firing overhead/forward trap mid-jump'
  ),

  // 11. Multi-Stage Trap Prank
  makeVar(
    'mst_1_domino_ambush',
    'multi_stage_trap',
    'ডমিনো ফাঁদ শৃঙ্খল',
    'একটা ট্রিগারে দেয়াল নামে, তারপর কাঁটা উঠে!',
    2,
    'surprise_reveal',
    ['continuous_run', 'memorizer'],
    'guardian',
    'ambush',
    'trigger chain activating wall + delayed pop_spike together'
  ),
  makeVar(
    'mst_2_hole_plus_drop',
    'multi_stage_trap',
    'নিচে গর্ত + উপরে আকাশ-কাঁটা',
    'মেঝে ভাঙা এড়ালেই উপর থেকে ধেয়ে আসবে কাঁটা!',
    2,
    'glitch_shift',
    ['early_jump', 'continuous_run'],
    'predictor',
    'ambush',
    'paired hidden_hole + falling_spike on jump landing pad'
  ),
  makeVar(
    'mst_3_trilogy_exit',
    'multi_stage_trap',
    'ত্রি-স্তর শেষ রক্ষা',
    'দরজার সামনে তিন ধাপের বুদ্ধিমান চক্রব্যূহ!',
    3,
    'devil_card_flip',
    ['route_locked', 'balanced'],
    'guardian',
    'puzzle_switch',
    'door approach spawns coordinated pop_spike + appearing block'
  ),

  // 12. Fake Victory Prank
  makeVar(
    'fvic_1_confetti_lie',
    'fake_victory',
    'বিজয়ের মিষ্টি প্রতারণা',
    'জিতে গেলি মনে হয়েছিল? স্ক্রিনটাই মিথ্যে!',
    2,
    'fake_victory_troll',
    ['continuous_run', 'balanced'],
    'deception',
    'ambush',
    'triggers fake victory death card presentation + fake finish gate bait'
  ),
  makeVar(
    'fvic_2_door_troll_flip',
    'fake_victory',
    'শেষ মুহূর্তের ভোজবাজি',
    'আসল দরজা ভেবে ঢুকলি—গেম বলল "আবার খেল!"',
    2,
    'fake_victory_troll',
    ['route_locked', 'early_jump'],
    'chaos',
    'gap_run',
    'high-contrast shiny bait door + hidden safe door offset'
  ),
  makeVar(
    'fvic_3_crowd_roast',
    'fake_victory',
    'ভুয়া চ্যাম্পিয়ন খেতাব',
    'চ্যাম্পিয়ন হবার আগে আসল ফাঁদ পেরো!',
    3,
    'fake_victory_troll',
    ['memorizer', 'waiter'],
    'deception',
    'puzzle_switch',
    'fake victory overlay twist paired with final exit guardian'
  ),

  // 13. Illusion Prank
  makeVar(
    'ill_1_harmless_spikes',
    'illusion',
    'কাগুজে বাঘ কাঁটা',
    'ভয়ংকর কাঁটাটা আসলে নকল—কিন্তু পরের খালি জায়গাটাই আসল ফাঁদ!',
    1,
    'character_mock',
    ['early_jump', 'waiter'],
    'deception',
    'ambush',
    'safe fake_spike cluster tempting unnecessary jump into invisible trap'
  ),
  makeVar(
    'ill_2_phantom_floor',
    'illusion',
    'ভূতুড়ে ছায়া-মেঝে',
    'চোখে দেখা সেতুটা নেই, আর খালি বাতাসেই পা রাখা যায়!',
    2,
    'title_hijack',
    ['memorizer', 'route_locked'],
    'deception',
    'vertical_climb',
    'fake_solid paired beside invisible_safe true crossing'
  ),
  makeVar(
    'ill_3_mirror_decoy',
    'illusion',
    'মায়াবী দ্বৈত বিভ্রম',
    'দুটোই দেখতে এক—কিন্তু একটিই সত্যি!',
    3,
    'devil_card_flip',
    ['continuous_run', 'balanced'],
    'chaos',
    'gap_run',
    'decoy spikes & mirage blocks paired cleanly'
  ),

  // 14. Character-Control Challenge
  makeVar(
    'ctl_1_reverse_zone',
    'character_control',
    'উল্টো কন্ট্রোল জোন',
    'ডানে চাপলে বাঁয়ে যাবি—মাথা ঠান্ডা রাখ!',
    1,
    'glitch_shift',
    ['continuous_run', 'memorizer'],
    'chaos',
    'ambush',
    'reverse_controls trigger zone over wide safety pad'
  ),
  makeVar(
    'ctl_2_zoom_warp',
    'character_control',
    'ক্যামেরা জুম বিভ্রাট',
    'হঠাৎ ক্যামেরা কাছে চলে আসে—সামনের গর্ত বুঝে লাফা!',
    2,
    'fake_restart',
    ['early_jump', 'continuous_run'],
    'chaos',
    'gap_run',
    'camera_zoom trigger + dynamic kinetic leap'
  ),
  makeVar(
    'ctl_3_wind_reverse_mix',
    'character_control',
    'বাতাস ও উল্টো দিকের দ্বন্দ্ব',
    'বাতাস ঠেলছে ডানে, কন্ট্রোল গেছে উল্টে!',
    3,
    'title_hijack',
    ['balanced', 'route_locked'],
    'predictor',
    'gravity',
    'reverse_controls combined gently with light directional breeze'
  ),

  // 15. AI Coordinated Trap Prank
  makeVar(
    'aic_1_relay_scout',
    'ai_coordinated',
    'এআই গুপ্তচর রিলে',
    'একটা ফাঁদ তোর গতি দেখে সামনের ফাঁদকে সতর্ক করেছে!',
    2,
    'surprise_reveal',
    ['continuous_run', 'early_jump'],
    'guardian',
    'ambush',
    'linked aiGroupId relay between scout pop_spike & guardian moving_spike'
  ),
  makeVar(
    'aic_2_prediction_net',
    'ai_coordinated',
    'ভবিষ্যদ্বাণী নেটওয়ার্ক',
    'এআই জানে তুই কোথায় নামবি!',
    2,
    'devil_card_flip',
    ['early_jump', 'memorizer'],
    'predictor',
    'gap_run',
    'predictor trap network placing falling_spike on predicted landing X'
  ),
  makeVar(
    'aic_3_swarm_shift',
    'ai_coordinated',
    'যৌথ ফাঁদ অবরোধ',
    'এবার সব ফাঁদ একসাথে তোর অভ্যাস ভাঙবে!',
    3,
    'glitch_shift',
    ['route_locked', 'waiter'],
    'hunter',
    'kinetic',
    'mixed hunter + intelligent_platform + guardian coordination group'
  ),

  // 16. Hidden Alternate Route Prank
  makeVar(
    'har_1_sky_stepping',
    'hidden_alternate_route',
    'আকাশে লুকানো সিঁড়ি',
    'নিচের পথ ভয়ংকর—উপরের অদৃশ্য মেঘে নিরাপদ রাস্তা!',
    1,
    'surprise_reveal',
    ['route_locked', 'waiter'],
    'intelligent_platform',
    'vertical_climb',
    'invisible_safe bonus bridge spanning hard lower section'
  ),
  makeVar(
    'har_2_secret_tunnel',
    'hidden_alternate_route',
    'লুকানো নিচু সুড়ঙ্গ',
    'উপরে কাঁটার বন—নিচ দিয়ে চুপিচুপি বেরিয়ে যা!',
    2,
    'character_mock',
    ['early_jump', 'continuous_run'],
    'deception',
    'vertical_climb',
    'low hidden bypass route unlocked past tricky mid-section'
  ),
  makeVar(
    'har_3_backwall_secret',
    'hidden_alternate_route',
    'ভুয়া দেয়ালের ওপারে পথ',
    'দেয়াল ভেবেছিলি? ভেতর দিয়ে সোজা শর্টকাট!',
    3,
    'devil_card_flip',
    ['memorizer', 'balanced'],
    'deception',
    'puzzle_switch',
    'secret bypass platform bypassing main gate gauntlet'
  ),

  // 17. Unexpected Level Transition Prank
  makeVar(
    'ult_1_glitch_warp',
    'unexpected_level_transition',
    'গ্লিচ লেভেল রূপান্তর',
    'হঠাৎ স্ক্রিন ঝলসে পুরো চ্যালেঞ্জ বদলে গেল!',
    1,
    'title_hijack',
    ['memorizer', 'continuous_run'],
    'chaos',
    'ambush',
    'surprise_shift trigger + evolved level title twist in HUD'
  ),
  makeVar(
    'ult_2_false_reset_wave',
    'unexpected_level_transition',
    'ভুয়া রিস্টার্ট বিভ্রম',
    'মনে হলো শুরুতে ফিরলি—আসলে আরও গভীর ফাঁদে ঢুকলি!',
    2,
    'fake_restart',
    ['waiter', 'balanced'],
    'chaos',
    'kinetic',
    'fake_restart death presentation + shuffled section ordering'
  ),
  makeVar(
    'ult_3_biome_twist',
    'unexpected_level_transition',
    'বিশ্ব-বদল ধাক্কা',
    'চেকপয়েন্টের পর পরিবেশটাই উল্টো আচরণ করে!',
    3,
    'glitch_shift',
    ['route_locked', 'early_jump'],
    'predictor',
    'gravity',
    'surprise_shift + env_shift dual transition'
  ),

  // 18. Reverse Expectation Prank
  makeVar(
    'rev_1_safe_danger_swap',
    'reverse_expectation',
    'বিপদই আসলে নিরাপদ!',
    'ভয়ংকর কাঁটাটা নকল, আর সাধারণ মেঝেতেই ফাঁদ!',
    1,
    'character_mock',
    ['early_jump', 'memorizer'],
    'deception',
    'ambush',
    'fake_spike marking safe landing tile while adjacent clear tile has pop_spike'
  ),
  makeVar(
    'rev_2_no_jump_bait',
    'reverse_expectation',
    'না লাফালেই বেঁচে যাবি!',
    'লাফ দিলেই মাথার ফাঁদে পড়বি—শুধু হেঁটে যা!',
    2,
    'devil_card_flip',
    ['early_jump', 'continuous_run'],
    'predictor',
    'gap_run',
    'low overhead invisible_block & jump_over trigger rewarding calm walk'
  ),
  makeVar(
    'rev_3_switch_trap_paradox',
    'reverse_expectation',
    'উল্টো সুইচের ধাঁধা',
    'যেটাকে সাহায্য ভেবে টিপলি, ওটাই ট্রল—আর আসল পথ পাশেই!',
    3,
    'mysterious_countdown',
    ['waiter', 'route_locked'],
    'deception',
    'puzzle_switch',
    'bait troll button near obvious floor beside quiet upper bypass'
  ),
];

export interface EliminationInput {
  levelId: number;
  x: number;
  y: number;
  worldHeight: number;
  reason: DeathReason;
  trapId?: string;
  trapKind?: string;
  levelTimeSec: number;
  progressPct: number;
  jumpCount: number;
  avgSpeed: number;
  avoidedTrapIds: string[];
  profile: PlayerBehaviorProfile;
}

interface StoredEvolutionState {
  evolutionVersion: number;
  evolutionScore: number;
  attemptCount: number;
  lastCategoryId?: PrankCategoryId;
  lastVariationId?: string;
  lastPresentationStyle?: PrankPresentationStyle;
  lastDirective?: EvolutionDirective;
  history: DeathHistoryEntry[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getTierFromScore(score: number): number {
  if (score >= 72) return 4;
  if (score >= 42) return 3;
  if (score >= 16) return 2;
  return 1;
}

function inferCounterStrategy(
  input: EliminationInput,
  history: DeathHistoryEntry[]
): { mode: HabitCounterMode; labelBn: string; swapZoneX: number | null; routeFlip: boolean; soften: boolean } {
  const { profile, levelId, x, levelTimeSec } = input;
  const f = profile.habitFlags;

  // Check if player died repeatedly in the same X zone (+/- 140px) on this level
  const sameLevelRecent = history.filter((h) => h.levelId === levelId).slice(-5);
  const stuckNearSpot = sameLevelRecent.filter((h) => Math.abs(h.x - x) < 140);
  const fastDeathsSameLevel = sameLevelRecent.filter((h) => h.levelTimeSec < 4.5);

  if (fastDeathsSameLevel.length >= 3 && levelTimeSec < 4.5) {
    return {
      mode: 'struggle_assist',
      labelBn: 'বারবার দ্রুত পরাজয় → ন্যায্য বিকল্প পথ ও নতুন চ্যালেঞ্জ বিন্যাস',
      swapZoneX: Math.round(x),
      routeFlip: true,
      soften: true,
    };
  }

  if (stuckNearSpot.length >= 2) {
    return {
      mode: 'memorizer',
      labelBn: 'একই স্থানে বারবার মৃত্যু → মেকানিক বদল ও নতুন সারপ্রাইজ ফাঁদ',
      swapZoneX: Math.round(x),
      routeFlip: f.routeHabit,
      soften: false,
    };
  }

  if (f.routeHabit || profile.upperRoutePreference > 0.64 || profile.upperRoutePreference < 0.3) {
    return {
      mode: 'route_locked',
      labelBn: 'একই রুট পছন্দ → পথ ও দরজা অদলবদল',
      swapZoneX: stuckNearSpot.length > 0 ? Math.round(x) : null,
      routeFlip: true,
      soften: false,
    };
  }

  if (f.jumpHabit || input.jumpCount >= 6) {
    return {
      mode: 'early_jump',
      labelBn: 'আগাম/ঘন লাফ → মাথার উপর অদৃশ্য ব্লক ও টাইমিং ধাঁধা',
      swapZoneX: stuckNearSpot.length > 0 ? Math.round(x) : null,
      routeFlip: false,
      soften: false,
    };
  }

  if (f.runningHabit || input.avgSpeed > 185) {
    return {
      mode: 'continuous_run',
      labelBn: 'একটানা দৌড় → থামানো গর্ত ও রিভার্স সেতু',
      swapZoneX: stuckNearSpot.length > 0 ? Math.round(x) : null,
      routeFlip: false,
      soften: false,
    };
  }

  if (f.waitingHabit || profile.waitRatio > 0.25) {
    return {
      mode: 'waiter',
      labelBn: 'বেশি অপেক্ষা → সময়-সীমিত সেতু ও অ্যাম্বুশ ফাঁদ',
      swapZoneX: stuckNearSpot.length > 0 ? Math.round(x) : null,
      routeFlip: false,
      soften: false,
    };
  }

  return {
    mode: 'balanced',
    labelBn: 'বহুমুখী চ্যালেঞ্জ → সম্পূর্ণ নতুন প্র্যাংক কৌশল',
    swapZoneX: stuckNearSpot.length > 0 ? Math.round(x) : null,
    routeFlip: profile.roundsAnalyzed % 2 === 1,
    soften: false,
  };
}

class DevilEvolutionEngine {
  private state: StoredEvolutionState;

  constructor() {
    this.state = this.loadState();
  }

  private getDefaultState(): StoredEvolutionState {
    const initialVar = PRANK_CATALOG[0];
    return {
      evolutionVersion: 1,
      evolutionScore: 10,
      attemptCount: 0,
      lastCategoryId: undefined,
      lastVariationId: undefined,
      lastPresentationStyle: undefined,
      lastDirective: {
        evolutionVersion: 1,
        evolutionScore: 10,
        evolutionTier: 1,
        attemptCount: 0,
        selectedVariation: initialVar,
        presentationStyle: initialVar.presentationStyle,
        counterMode: 'balanced',
        habitCounterStrategyBn: 'প্রাথমিক অদৃশ্য ফাঁদ পর্যবেক্ষণ',
        routeFlip: false,
        swapMemorizedZoneX: null,
      },
      history: [],
    };
  }

  private loadState(): StoredEvolutionState {
    try {
      if (typeof localStorage === 'undefined') return this.getDefaultState();
      const raw = localStorage.getItem(EVOLUTION_STORAGE_KEY);
      if (!raw) return this.getDefaultState();
      const parsed = JSON.parse(raw) as Partial<StoredEvolutionState>;
      const fallback = this.getDefaultState();
      const validVar =
        PRANK_CATALOG.find((v) => v.id === parsed.lastVariationId) ?? fallback.lastDirective!.selectedVariation;
      return {
        evolutionVersion: Math.max(1, parsed.evolutionVersion ?? 1),
        evolutionScore: clamp(parsed.evolutionScore ?? 10, 0, 100),
        attemptCount: Math.max(0, parsed.attemptCount ?? 0),
        lastCategoryId: parsed.lastCategoryId,
        lastVariationId: parsed.lastVariationId,
        lastPresentationStyle: parsed.lastPresentationStyle,
        lastDirective: parsed.lastDirective
          ? {
              ...parsed.lastDirective,
              selectedVariation: validVar,
            }
          : fallback.lastDirective,
        history: Array.isArray(parsed.history) ? parsed.history.slice(-MAX_HISTORY_ENTRIES) : [],
      };
    } catch {
      return this.getDefaultState();
    }
  }

  private saveState(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(EVOLUTION_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  getVersion(): number {
    return this.state.evolutionVersion;
  }

  getScore(): number {
    return this.state.evolutionScore;
  }

  getHistory(): DeathHistoryEntry[] {
    return this.state.history;
  }

  getDirective(levelId: number, profile?: PlayerBehaviorProfile): EvolutionDirective {
    if (this.state.lastDirective) {
      return this.state.lastDirective;
    }
    const tier = getTierFromScore(this.state.evolutionScore);
    const v = PRANK_CATALOG[(levelId + tier) % PRANK_CATALOG.length];
    return {
      evolutionVersion: this.state.evolutionVersion,
      evolutionScore: this.state.evolutionScore,
      evolutionTier: tier,
      attemptCount: this.state.attemptCount,
      selectedVariation: v,
      presentationStyle: v.presentationStyle,
      counterMode: profile?.habitFlags.routeHabit ? 'route_locked' : 'balanced',
      habitCounterStrategyBn: 'স্বয়ংক্রিয় ফাঁদ বিবর্তন',
      routeFlip: Boolean(profile?.habitFlags.routeHabit),
      swapMemorizedZoneX: null,
    };
  }

  /**
   * Core 8-step elimination cycle:
   * 1. Analyze failure reason & location
   * 2. Identify responsible trap
   * 3. Analyze movement & avoided traps
   * 4. Check history for repeats / memorization
   * 5. Update persistent Death History Memory & evolutionScore
   * 6. Select a strictly non-repeating Prank Category & Variation via weighted scoring
   * 7. Build next-attempt EvolutionDirective with habit counters & structural flags
   * 8. Increment evolutionVersion so next respawn/level loads a genuinely mutated map
   */
  recordElimination(input: EliminationInput): EvolutionDirective {
    const prevCategory = this.state.lastCategoryId;
    const prevVariation = this.state.lastVariationId;
    const prevStyle = this.state.lastPresentationStyle;

    this.state.attemptCount += 1;

    // 1..4: Analyze route band + habit counter-strategy
    const routeBand: DeathHistoryEntry['routeBand'] =
      input.y < input.worldHeight * 0.42
        ? 'upper'
        : input.y > input.worldHeight * 0.68
          ? 'lower'
          : 'mid';

    const counter = inferCounterStrategy(input, this.state.history);

    // 4b: Update Devil Evolution Score gradually
    const deltaScore = counter.soften ? -2 : input.progressPct > 60 ? 8 : 6;
    this.state.evolutionScore = clamp(this.state.evolutionScore + deltaScore, 6, 100);
    const tier = getTierFromScore(this.state.evolutionScore);

    // 6: Weighted anti-repetition prank selection across ALL 18 categories & 54+ variations
    const recentVarIds = this.state.history.slice(-10).map((h) => h.prankVariationId);
    const recentCatIds = this.state.history.slice(-5).map((h) => h.prankCategoryId);
    const recentPersonalities = this.state.history
      .slice(-3)
      .map((h) => h.trapPersonality)
      .filter((p): p is TrapPersonality => Boolean(p));
    const recentModules = this.state.history
      .slice(-3)
      .map((h) => PRANK_CATALOG.find((v) => v.id === h.prankVariationId)?.preferredModule)
      .filter((m): m is string => Boolean(m));
    const allSeenIds = new Set(this.state.history.map((h) => h.prankVariationId));

    // Candidates must NEVER equal previous category OR previous variation
    let pool = PRANK_CATALOG.filter(
      (v) =>
        v.minEvolutionTier <= tier &&
        v.categoryId !== prevCategory &&
        v.id !== prevVariation
    );
    if (pool.length === 0) {
      pool = PRANK_CATALOG.filter((v) => v.categoryId !== prevCategory);
    }

    // Score each candidate deterministically + subtle jitter so different paths remain varied
    let bestVar = pool[0];
    let bestScore = -Infinity;

    pool.forEach((cand, idx) => {
      let weight = 10;

      // Strongly boost unseen variations
      if (!allSeenIds.has(cand.id)) {
        weight += 24;
      }

      // Strongly penalize anything seen in last 10 variations or last 5 categories
      const recentVarIdx = recentVarIds.lastIndexOf(cand.id);
      if (recentVarIdx !== -1) {
        weight -= 32 - (recentVarIds.length - recentVarIdx);
      }
      const recentCatIdx = recentCatIds.lastIndexOf(cand.categoryId);
      if (recentCatIdx !== -1) {
        weight -= 18 - (recentCatIds.length - recentCatIdx) * 2;
      }

      // Penalize repeating trap personality & map structure/module back-to-back
      if (recentPersonalities[recentPersonalities.length - 1] === cand.preferredPersonality) {
        weight -= 10;
      }
      if (recentModules[recentModules.length - 1] === cand.preferredModule) {
        weight -= 8;
      }

      // Boost habit-countering variations
      if (cand.habitCounters.includes(counter.mode)) {
        weight += 19;
      }

      // Counter specific death reason with surprise pivot rather than same trap type
      if (input.reason === 'fake_door' && cand.categoryId === 'hidden_alternate_route') weight += 9;
      if (input.reason === 'pit' && cand.categoryId === 'moving_platform') weight += 9;
      if (input.reason === 'hidden_trap' && cand.categoryId === 'gravity_puzzle') weight += 9;
      if (input.reason === 'falling_trap' && cand.categoryId === 'reverse_expectation') weight += 9;
      if (input.reason === 'troll_checkpoint' && cand.categoryId === 'fake_victory') weight += 9;

      // Boost newly unlocked evolution tier variations
      if (cand.minEvolutionTier === tier && tier > 1) {
        weight += 7;
      }

      // Deterministic pseudo-random tie-breaker mixed with attemptCount + death X + levelId
      const hash =
        ((this.state.attemptCount * 1103515245 + Math.round(input.x) * 2654435761 + idx * 97 + input.levelId * 31) >>> 0) %
        1000;
      const jitter = hash / 110; // 0..9.09

      const total = weight + jitter;
      if (total > bestScore) {
        bestScore = total;
        bestVar = cand;
      }
    });

    // Pick a non-repeating presentation style (preferring the variation's style unless it repeated)
    let presentationStyle: PrankPresentationStyle = bestVar.presentationStyle;
    if (presentationStyle === prevStyle) {
      const altStyles = ALL_PRESENTATION_STYLES.filter((s) => s !== prevStyle);
      presentationStyle = altStyles[(this.state.attemptCount + input.levelId) % altStyles.length];
    }

    // 5: Record Death History Memory
    const entry: DeathHistoryEntry = {
      timestamp: Date.now(),
      levelId: input.levelId,
      x: Math.round(input.x),
      y: Math.round(input.y),
      reason: input.reason,
      trapId: input.trapId,
      trapKind: input.trapKind,
      trapPersonality: bestVar.preferredPersonality,
      envEvent:
        bestVar.categoryId === 'environmental_transformation'
          ? 'wind_shift'
          : bestVar.categoryId === 'gravity_puzzle'
            ? 'gravity_twist'
            : undefined,
      prankCategoryId: bestVar.categoryId,
      prankVariationId: bestVar.id,
      presentationStyle,
      routeBand,
      attemptCount: this.state.attemptCount,
      levelTimeSec: Number(input.levelTimeSec.toFixed(2)),
      progressPct: input.progressPct,
      jumpCount: input.jumpCount,
      avgSpeed: Math.round(input.avgSpeed),
      avoidedTrapIds: input.avoidedTrapIds.slice(-12),
    };

    this.state.history.push(entry);
    if (this.state.history.length > MAX_HISTORY_ENTRIES) {
      this.state.history.shift();
    }

    this.state.lastCategoryId = bestVar.categoryId;
    this.state.lastVariationId = bestVar.id;
    this.state.lastPresentationStyle = presentationStyle;
    this.state.evolutionVersion += 1;

    const cat = bestVar.categoryId;
    const windSign = this.state.attemptCount % 2 === 0 ? 1 : -1;

    const directive: EvolutionDirective = {
      evolutionVersion: this.state.evolutionVersion,
      evolutionScore: this.state.evolutionScore,
      evolutionTier: tier,
      attemptCount: this.state.attemptCount,
      selectedVariation: bestVar,
      presentationStyle,
      previousCategoryId: prevCategory,
      counterMode: counter.mode,
      habitCounterStrategyBn: counter.labelBn,
      routeFlip: counter.routeFlip || cat === 'unexpected_route' || cat === 'fake_exit',
      swapMemorizedZoneX: counter.swapZoneX,
      evolvedTitleTwist:
        presentationStyle === 'title_hijack' || cat === 'unexpected_level_transition'
          ? bestVar.titleBn
          : undefined,
      forceEnvWind:
        cat === 'environmental_transformation'
          ? windSign * (95 + Math.min(35, tier * 8))
          : cat === 'character_control' && bestVar.id === 'ctl_3_wind_reverse_mix'
            ? windSign * 75
            : undefined,
      forceControlReverse: cat === 'character_control',
      forceFakeDoorFlip: cat === 'fake_exit' || cat === 'fake_victory' || counter.routeFlip,
      forceInvisibleSafeRoute:
        cat === 'hidden_alternate_route' || cat === 'unexpected_route' || cat === 'illusion',
      forceFakeCheckpointDecoy: cat === 'false_checkpoint',
      forceTempSafeStagger:
        cat === 'disappearing_platform' || cat === 'timing_deception' || counter.mode === 'waiter',
      forceMultiStageTrigger: cat === 'multi_stage_trap' || cat === 'ai_coordinated',
      forceGravityTwist: cat === 'gravity_puzzle',
      forceIllusionFakeSpikes: cat === 'illusion' || cat === 'reverse_expectation',
      softenDifficulty: counter.soften,
    };

    this.state.lastDirective = directive;
    this.saveState();
    return directive;
  }

  markLevelCompleted(levelId: number): void {
    this.state.evolutionScore = clamp(this.state.evolutionScore + 4, 6, 100);
    this.state.evolutionVersion += 1;
    if (this.state.lastDirective) {
      this.state.lastDirective = {
        ...this.state.lastDirective,
        evolutionVersion: this.state.evolutionVersion,
        evolutionScore: this.state.evolutionScore,
        evolutionTier: getTierFromScore(this.state.evolutionScore),
        swapMemorizedZoneX: null,
        evolvedTitleTwist: `লেভেল ${levelId + 1} · উন্নত ফাঁদ`,
      };
    }
    this.saveState();
  }

  getDebugSummary(): EvolutionDebugSummary {
    const dir = this.getDirective(1);
    const lastEntry = this.state.history[this.state.history.length - 1];
    return {
      evolutionScore: this.state.evolutionScore,
      evolutionTier: getTierFromScore(this.state.evolutionScore),
      attemptCount: this.state.attemptCount,
      activeCategoryId: dir.selectedVariation.categoryId,
      activeCategoryBn: dir.selectedVariation.categoryBn,
      activeVariationId: dir.selectedVariation.id,
      activeVariationTitle: dir.selectedVariation.titleBn,
      presentationStyle: dir.presentationStyle,
      counterMode: dir.counterMode,
      counterStrategyBn: dir.habitCounterStrategyBn,
      historyCount: this.state.history.length,
      lastTrapId: lastEntry?.trapId,
    };
  }

  reset(): void {
    this.state = this.getDefaultState();
    this.saveState();
  }
}

export const devilEvolution = new DevilEvolutionEngine();
