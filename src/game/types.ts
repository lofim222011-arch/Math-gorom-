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
  musicEnabled: boolean;
  voiceEnabled: boolean;
  screenShake: boolean;
  touchControls: TouchControlMode;
  controlOpacity: number; // 0.35..1
  hapticsEnabled: boolean;
  graphics: GraphicsSettings;
}

export interface PlayerProgress {
  unlockedLevel: number; // 1..Infinity
  completedLevels: number[];
  bestDeathsPerLevel: Record<number, number>;
  totalDeaths: number;
  totalTrollsTriggered: number;
  bestRunDeaths: number | null;
  unlockedChallenges?: string[];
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
  | 'predictor'
  | 'intelligent_platform'
  | 'deception'
  | 'guardian'
  | 'chaos';

export type TrapBrainState =
  | 'dormant'
  | 'observing'
  | 'predicting'
  | 'primed'
  | 'executing'
  | 'coordinating'
  | 'cooldown';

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

export interface AIDebugSnapshot {
  activeTrapPersonality: string;
  activeTrapState: string;
  playerClassification: string;
  difficultyScore: number;
  adaptationDecision: string;
  coordinationStatus: string;
  habitSummary: string;
  networkSignalsCount: number;
  profile: PlayerBehaviorProfile;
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
  | 'hidden_hole';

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
  // Temporary safe phasing platform params
  activeDuration?: number;
  offDuration?: number;
  isSecret?: boolean;
  aiPersonality?: TrapPersonality;
  aiGroupId?: string;
}

export type SpikeDirection = 'up' | 'down' | 'left' | 'right';

export type HazardKind =
  | 'static_spike'
  | 'pop_spike'
  | 'moving_spike'
  | 'fake_spike'
  | 'falling_spike'
  | 'boss_sweeper';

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

export interface GravityZoneDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  gravityScale: number;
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
}
