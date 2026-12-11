export type GameScreen =
  | 'TITLE_MENU'
  | 'NAME_ENTRY'
  | 'WELCOME_ANIM'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_SELECT'
  | 'RECORDS'
  | 'ABOUT'
  | 'SETTINGS'
  | 'FAKE_VICTORY'
  | 'FINAL_VICTORY';

export type TouchControlMode = 'auto' | 'on' | 'off';
export type VoiceLanguageMode = 'auto' | 'bn' | 'en';

export type VictoryAnimationStyle =
  | 'golden_celebration'
  | 'royal_crimson'
  | 'cinematic_light'
  | 'funny_troll'
  | 'character_dance'
  | 'surprise_victory'
  | 'perfect_celebration'
  | 'legendary_victory';

export type VictoryCharacterReaction = 'surprised' | 'mischievous' | 'excited' | 'victory';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type DetailLevel = 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'soft' | 'full';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  particleQuality: DetailLevel;
  shadowQuality: ShadowQuality;
  bloom: boolean;
  motionEffects: boolean;
  backgroundDetail: DetailLevel;
  performanceMode: boolean;
}

export interface GameSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  voiceEnabled: boolean;
  voiceLanguage: VoiceLanguageMode;
  voiceVolume: number; // 0..1
  screenShake: boolean;
  touchControls: TouchControlMode;
  controlOpacity: number; // 0.35..1
  hapticsEnabled: boolean;
  graphics: GraphicsSettings;
  alwaysPlayLogoIntro?: boolean;
}

export interface PlayerProgress {
  unlockedLevel: number; // 1..Infinity
  completedLevels: number[];
  bestDeathsPerLevel: Record<number, number>;
  bestTimePerLevel?: Record<number, number>;
  totalDeaths: number;
  totalTrollsTriggered: number;
  bestRunDeaths: number | null;
  unlockedChallenges?: string[];
}

export interface VictoryClearPayload {
  levelId: number;
  levelTitle?: string;
  worldNameBn?: string;
  difficultyNameBn?: string;
  roast: string;
  timeTakenSec: number;
  deathsThisLevel: number;
  attemptsCount?: number;
  secretsFound: number;
  trapTypesEncountered?: string[];
  victoryStyle: VictoryAnimationStyle;
  reactionMood: VictoryCharacterReaction;
  isNewBestTime: boolean;
  previousBestTimeSec: number | null;
  bestDeaths: number;
  isZeroDeath: boolean;
}

export type WorldThemeId =
  | 'abandoned_castle'
  | 'dark_forest'
  | 'lava_kingdom'
  | 'frozen_mountain'
  | 'cyberpunk_city'
  | 'underground_lab'
  | 'toxic_sewer'
  | 'haunted_mansion'
  | 'floating_sky'
  | 'ancient_temple'
  | 'mechanical_factory'
  | 'desert_ruins'
  | 'glitch_dimension'
  | 'crystal_cavern'
  | 'devils_kingdom';

export type DifficultyTierId =
  | 'beginner_troll'
  | 'advanced_troll'
  | 'extreme'
  | 'nightmare'
  | 'devil'
  | 'chaos'
  | 'insanity'
  | 'infinite_hell';

export interface DifficultyTierInfo {
  id: DifficultyTierId;
  nameBn: string;
  color: string;
  levelRange: string;
}

export type TrapPersonality =
  | 'hunter'
  | 'mimic'
  | 'phantom'
  | 'predictor'
  | 'guardian'
  | 'chaos'
  | 'boss'
  | 'intelligent_platform'
  | 'deception';

export type IntelligenceStage = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type PredictedNextAction = 'run_forward' | 'jump' | 'wait' | 'backtrack';

export type TrapBrainState =
  | 'dormant'
  | 'observing'
  | 'predicting'
  | 'primed'
  | 'executing'
  | 'coordinating'
  | 'cooldown';

export type TrapTacticMode =
  | 'approach'
  | 'delayed_ambush'
  | 'jump_reactive'
  | 'route_trap'
  | 'coordinated_relay'
  | 'fake_harmless'
  | 'adaptive_shift';

export type PlayerPlaystyleClass =
  | 'sprinter'
  | 'hopper'
  | 'hesitant'
  | 'pattern_locked'
  | 'balanced';

export interface PlayerHabitFlags {
  jumpHabit: boolean;
  runningHabit: boolean;
  waitingHabit: boolean;
  routeHabit: boolean;
  predictablePattern: boolean;
}

export interface PlayerBehaviorProfile {
  roundsAnalyzed: number;
  jumpFrequencyPerSec: number;
  avgJumpIntervalSec: number;
  avgJumpDistancePx: number;
  landingAccuracy: number; // 0..1 (1 = centered landings)
  runRatio: number;
  waitRatio: number;
  directionChangeRate: number;
  avgReactionTimeSec: number;
  checkpointTrustScore: number;
  upperRoutePreference: number;
  avgCompletionTimeSec: number;
  recentFailedReasons: DeathReason[];
  habitFlags: PlayerHabitFlags;
  playstyle: PlayerPlaystyleClass;
  adaptiveDifficultyScore: number; // 0..1
  recentPatternSignature: string;
  lastAdaptationDecision: string;
}

export type PrankCategoryId =
  | 'invisible_trap'
  | 'fake_exit'
  | 'disappearing_platform'
  | 'moving_platform'
  | 'false_checkpoint'
  | 'environmental_transformation'
  | 'fake_safe_zone'
  | 'unexpected_route'
  | 'gravity_puzzle'
  | 'timing_deception'
  | 'multi_stage_trap'
  | 'fake_victory'
  | 'illusion'
  | 'character_control'
  | 'ai_coordinated'
  | 'hidden_alternate_route'
  | 'unexpected_level_transition'
  | 'reverse_expectation';

export type PrankPresentationStyle =
  | 'glitch_shift'
  | 'fake_restart'
  | 'character_mock'
  | 'fake_victory_troll'
  | 'mysterious_countdown'
  | 'title_hijack'
  | 'devil_card_flip'
  | 'surprise_reveal';

export type HabitCounterMode =
  | 'early_jump'
  | 'continuous_run'
  | 'waiter'
  | 'route_locked'
  | 'memorizer'
  | 'struggle_assist'
  | 'balanced';

export interface PrankVariation {
  id: string;
  categoryId: PrankCategoryId;
  categoryBn: string;
  titleBn: string;
  subtitleTwistBn: string;
  minEvolutionTier: number; // 1..4
  presentationStyle: PrankPresentationStyle;
  habitCounters: HabitCounterMode[];
  preferredPersonality: TrapPersonality;
  preferredModule: string;
  mechanicNote: string;
}

export interface DeathHistoryEntry {
  timestamp: number;
  levelId: number;
  x: number;
  y: number;
  reason: DeathReason;
  trapId?: string;
  trapKind?: string;
  trapPersonality?: TrapPersonality;
  envEvent?: string;
  prankCategoryId: PrankCategoryId;
  prankVariationId: string;
  presentationStyle: PrankPresentationStyle;
  routeBand: 'upper' | 'mid' | 'lower';
  attemptCount: number;
  levelTimeSec: number;
  progressPct: number;
  jumpCount: number;
  avgSpeed: number;
  avoidedTrapIds: string[];
}

export interface EvolutionDirective {
  evolutionVersion: number;
  evolutionScore: number; // 0..100
  evolutionTier: number; // 1..5
  attemptCount: number;
  selectedVariation: PrankVariation;
  presentationStyle: PrankPresentationStyle;
  previousCategoryId?: PrankCategoryId;
  counterMode: HabitCounterMode;
  habitCounterStrategyBn: string;
  routeFlip: boolean;
  swapMemorizedZoneX: number | null;
  evolvedTitleTwist?: string;
  forceEnvWind?: number;
  forceControlReverse?: boolean;
  forceFakeDoorFlip?: boolean;
  forceInvisibleSafeRoute?: boolean;
  forceFakeCheckpointDecoy?: boolean;
  forceTempSafeStagger?: boolean;
  forceMultiStageTrigger?: boolean;
  forceGravityTwist?: boolean;
  forceIllusionFakeSpikes?: boolean;
  softenDifficulty?: boolean;
}

export interface EvolutionDebugSummary {
  evolutionScore: number;
  evolutionTier: number;
  attemptCount: number;
  activeCategoryId: PrankCategoryId;
  activeCategoryBn: string;
  activeVariationId: string;
  activeVariationTitle: string;
  presentationStyle: PrankPresentationStyle;
  counterMode: HabitCounterMode;
  counterStrategyBn: string;
  historyCount: number;
  lastTrapId?: string;
}

export interface MemoryLayersStatus {
  shortTermSamples: number;
  levelTrapsActivated: number;
  levelTrapsAvoided: number;
  roundRetries: number;
  longTermRounds: number;
}

export interface PredictionSummary {
  nextAction: PredictedNextAction;
  predictedX: number;
  confidence: number; // 0..1
  predictedLandingX?: number;
  jumpPhase?: 'grounded' | 'rising' | 'falling';
  preferredRoute?: 'upper' | 'mid' | 'lower';
  movingDirection?: -1 | 0 | 1;
}

export type OpticalIllusionType =
  | 'fake_depth'
  | 'perspective_illusion'
  | 'false_shadow'
  | 'fake_safe_visual'
  | 'moving_background'
  | 'fake_distance'
  | 'disappearing_visual'
  | 'duplicate_platform'
  | 'false_exit_visual'
  | 'perspective_rotation'
  | 'shadow_movement'
  | 'visual_scale'
  | 'fake_moving_platform'
  | 'deceptive_anim'
  | 'platform_resizing'
  | 'fake_finish_effect'
  | 'illusion_transition';

export type PrankDifficultyTier = 1 | 2 | 3;

export type DynamicSizeMode =
  | 'normal'
  | 'giant_2x'
  | 'titan_3x'
  | 'tiny'
  | 'alternate_chaos'
  | 'fake_morph';

export type ExtremePhysicsPrankId =
  | 'gravity_flip'
  | 'super_jump'
  | 'tiny_jump'
  | 'slippery_ground'
  | 'sticky_ground'
  | 'air_control_prank'
  | 'bounce_floor'
  | 'fake_landing'
  | 'speed_burst'
  | 'slow_motion'
  | 'invisible_platform'
  | 'fake_physics_recovery';

export type AirControlPrankMode = 'normal' | 'sluggish' | 'inverted_air';

export type ExtremeTrapTier = 'NORMAL' | 'HARD' | 'INSANE';

export type EvolvedTrapKind =
  | 'phantom_floor'
  | 'mimic_platform'
  | 'shadow_trap'
  | 'reverse_platform'
  | 'teleport_trap'
  | 'fake_exit_trap'
  | 'elastic_floor'
  | 'vanishing_bridge'
  | 'clone_decoy'
  | 'gravity_switch_trap'
  | 'morphing_wall'
  | 'delayed_collapse';

export type TrapCombinationId =
  | 'phantom_plus_moving'
  | 'fake_exit_plus_vanishing'
  | 'gravity_plus_elastic'
  | 'morph_wall_plus_reverse'
  | 'mimic_plus_collapse';

export type PhysicsPrankFlavor =
  | 'low_gravity'
  | 'high_gravity'
  | 'gravity_illusion'
  | 'tilting_platform'
  | 'bending_platform'
  | 'delayed_move'
  | 'slippery_surface'
  | 'bouncy_surface'
  | 'timed_shift'
  | 'rolling_boulder'
  | 'bouncy_orb'
  | 'ricochet_crate';

export interface PrankPlanX4Summary {
  comboId: string;
  activeIllusions: OpticalIllusionType[];
  activePhysicsPranks: PhysicsPrankFlavor[];
  multiStageNoteBn: string;
}

export interface AIDebugSnapshot {
  activeTrapPersonality: string;
  activeTrapState: string;
  activeBehaviourBranch?: string;
  attemptCombinationId?: string;
  intelligenceStage: IntelligenceStage;
  intelligenceStageLabel: string;
  playerClassification: string;
  difficultyScore: number;
  adaptationDecision: string;
  coordinationStatus: string;
  habitSummary: string;
  networkSignalsCount: number;
  prediction: PredictionSummary;
  memoryStatus: MemoryLayersStatus;
  recentDecisions: string[];
  bossPhase?: number;
  perfTickMs: number;
  activeNodesCount: number;
  profile: PlayerBehaviorProfile;
  evolution?: EvolutionDebugSummary;
  prankPlanX4?: PrankPlanX4Summary;
}

export type PlatformKind =
  | 'solid'
  | 'crumble'
  | 'moving'
  | 'rotating'
  | 'teleport'
  | 'temp_safe'
  | 'invisible_block'
  | 'invisible_safe'
  | 'falling_trap'
  | 'fake_solid'
  | 'hidden_hole'
  | 'phantom_floor'
  | 'mimic_platform'
  | 'elastic_floor'
  | 'vanishing_bridge'
  | 'morphing_wall'
  | 'delayed_collapse';

export type PlatformPhysicsVariant =
  | 'normal'
  | 'tilting'
  | 'bending'
  | 'delayed_move'
  | 'slippery'
  | 'bouncy'
  | 'timed_shift';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  dx?: number;
  dy?: number;
  speed?: number;
  reverseOnMid?: boolean;
  crumbleDelay?: number;
  label?: string;
  disguised?: boolean;
  appearOnTriggerId?: string;
  openOnTriggerId?: string;
  activateOnTriggerId?: string;
  // Rotating orbit platform params
  pivotX?: number;
  pivotY?: number;
  orbitRadiusX?: number;
  orbitRadiusY?: number;
  phaseOffset?: number;
  // Teleport platform params
  teleportInterval?: number;
  // Temporary safe / vanishing bridge phasing platform params
  activeDuration?: number;
  offDuration?: number;
  isSecret?: boolean;
  aiPersonality?: TrapPersonality;
  aiGroupId?: string;
  // X.4 Environmental Physics & Illusion Modifiers (visual/physics extensions, never corrupting base collision)
  physicsVariant?: PlatformPhysicsVariant;
  slippery?: boolean;
  bounceFactor?: number;
  tiltOnStep?: boolean;
  bendOnStep?: boolean;
  moveDelaySec?: number;
  timedShiftDelaySec?: number;
  illusionType?: OpticalIllusionType;
  // Extreme Trap Evolution metadata
  evolvedTrapTag?: EvolvedTrapKind;
  mimicBehavior?: 'slide' | 'shrink' | 'phase';
  bridgeGroupId?: string;
  bridgeSegmentIdx?: number;
  bridgeTotalSegments?: number;
  morphAmplitudeX?: number;
  morphAmplitudeY?: number;
  morphSpeed?: number;
  collapseReformSec?: number;
  reversePattern?: boolean;
}

export type SpikeDirection = 'up' | 'down' | 'left' | 'right';

export type HazardKind =
  | 'static_spike'
  | 'pop_spike'
  | 'moving_spike'
  | 'fake_spike'
  | 'falling_spike'
  | 'boss_sweeper';

export type UndergroundHunterType =
  | 'slow_hunter'
  | 'fast_hunter'
  | 'stalker'
  | 'ambush_hunter'
  | 'adaptive_hunter';

export type UndergroundHunterState =
  | 'underground_idle'
  | 'emerging'
  | 'hunting'
  | 'boundary_hold'
  | 'attacking'
  | 'cooldown'
  | 'exhausted';

export interface HazardDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: SpikeDirection;
  kind: HazardKind;
  triggerX?: number;
  triggerRadius?: number;
  triggerYMin?: number;
  triggerYMax?: number;
  moveRangeX?: number;
  moveRangeY?: number;
  moveSpeed?: number;
  stealth?: boolean;
  activateOnTriggerId?: string;
  aiPersonality?: TrapPersonality;
  aiGroupId?: string;
  // Underground Hunter Territory & Tracking Config
  hunterType?: UndergroundHunterType;
  minX?: number;
  maxX?: number;
  trackSpeed?: number;
  enableTracking?: boolean;
}

export interface DoorDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isFake?: boolean;
  evadesApproach?: boolean;
  evadeOffsets?: Array<{ x: number; y: number }>;
  requiresSwitchId?: string;
  isFinalPhase1Door?: boolean;
  label?: string;
  triggersOnApproachId?: string;
}

export interface CheckpointDef {
  id: string;
  x: number;
  y: number;
  isTroll?: boolean;
  activatesTriggerId?: string;
  surpriseShift?: boolean;
}

export type GravityZoneVariant = 'invert' | 'low_gravity' | 'high_gravity' | 'gravity_illusion';

export interface GravityZoneDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  gravityScale: number;
  variant?: GravityZoneVariant;
  label?: string;
}

export type PhysicsObjectKind = 'rolling_boulder' | 'bouncy_orb' | 'ricochet_crate';

export interface PhysicsObjectDef {
  id: string;
  kind: PhysicsObjectKind;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  bounciness: number;
  patrolMinX: number;
  patrolMaxX: number;
  surfaceY: number;
  canReboundPlayer?: boolean;
  label?: string;
}

export interface TrollButtonDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  action: 'open_door' | 'drop_ceiling' | 'reverse_controls' | 'spawn_spikes';
  targetId?: string;
}

export interface TriggerZoneDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  effect:
    | 'reverse_controls'
    | 'camera_zoom'
    | 'jump_counter_trap'
    | 'drop_warning'
    | 'activate_traps'
    | 'surprise_shift'
    | 'env_shift'
    | 'secret_found';
  triggerWhen?: 'enter' | 'jump_over' | 'wait' | 'exit_approach';
  waitSeconds?: number;
  duration?: number;
  message?: string;
  silent?: boolean;
  envWindX?: number;
  envGravityScale?: number;
}

export interface LevelDef {
  id: number;
  title: string;
  subtitle: string;
  prankMechanic: string;
  worldWidth?: number;
  worldHeight?: number;
  themeId?: WorldThemeId;
  seed?: number;
  personality?: string;
  envEventsEnabled?: boolean;
  spawn: { x: number; y: number };
  platforms: PlatformDef[];
  hazards: HazardDef[];
  doors: DoorDef[];
  checkpoints?: CheckpointDef[];
  gravityZones?: GravityZoneDef[];
  physicsObjects?: PhysicsObjectDef[];
  buttons?: TrollButtonDef[];
  triggers?: TriggerZoneDef[];
  idlePrankEnabled?: boolean;
  cameraZoomOnApproach?: boolean;
  phase2Override?: {
    spawn: { x: number; y: number };
    worldWidth?: number;
    worldHeight?: number;
    platforms: PlatformDef[];
    hazards: HazardDef[];
    doors: DoorDef[];
    gravityZones?: GravityZoneDef[];
    physicsObjects?: PhysicsObjectDef[];
    triggers?: TriggerZoneDef[];
  };
}

export type DeathReason =
  | 'spike'
  | 'pit'
  | 'fake_door'
  | 'troll_button'
  | 'troll_checkpoint'
  | 'falling_trap'
  | 'jump_trap'
  | 'idle_anvil'
  | 'boss'
  | 'hidden_trap';

export interface HudSnapshot {
  levelId: number;
  levelTitle: string;
  levelSubtitle: string;
  worldNameBn: string;
  difficultyNameBn: string;
  difficultyColor: string;
  personalityLabel: string;
  deathsThisLevel: number;
  totalDeaths: number;
  totalTrolls: number;
  controlsReversed: boolean;
  reverseTimeLeft: number;
  gravityInverted: boolean;
  checkpointActive: boolean;
  activeTaunt: string | null;
  envEventLabel: string | null;
  isPhase2: boolean;
  progressPct: number;
  secretsFound: number;
}

export interface DeathEventPayload {
  reason: DeathReason;
  trollMessage: string;
  isNewTroll: boolean;
  secretsFound: number;
  aiAdaptationTag?: string;
  prankCategoryId?: PrankCategoryId;
  prankCategoryBn?: string;
  prankVariationTitle?: string;
  presentationStyle?: PrankPresentationStyle;
  evolutionScore?: number;
  evolutionTier?: number;
  evolvedTitleOverride?: string;
  counterStrategyNote?: string;
}
