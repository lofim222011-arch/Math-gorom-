import { type CharacterAnimState } from './character';
import { soundEngine } from './audio';
import {
  ensureGameplayVoiceRegistered,
  releaseGameplayVoiceMemory,
  stopGameplayVoice,
} from './voice/GameplayVoiceAdapter';
import { devilBrain } from './devilBrain';
import { devilEvolution } from './devilEvolution';
import { getEvolvedLevelFromCheckpoint, getLevel } from './levels';
import {
  ExtremePrankManager,
  type ComputedExtremePhysicsState,
} from './extremePrankManager';
import {
  ExtremeTrapEvolutionManager,
  createDefaultEvolvedPlatformState,
  type EvolvedPlatformState,
  type TrapEvolutionEvent,
} from './trapEvolution';
import { OpticalIllusionEngine } from './opticalIllusions';
import {
  FIXED_PHYSICS_DT,
  PHYSICS_CONSTANTS,
  type PlatformPhysicsRuntime,
  type RuntimePhysicsObject,
  assignEnvironmentalPhysicsPranks,
  computePlayerHorizontalVelocity,
  computeVariableGravityStep,
  createDefaultPlatformPhysics,
  resolvePlayerPhysicsObjectCollision,
  stepPhysicsObjects,
  stepPlatformPhysics,
} from './physicsPranks';
import {
  renderGameFrame,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  type FloatingTag,
  type Particle,
  type Shockwave,
} from './renderer';
import {
  getDifficultyTier,
  getPresetGraphics,
  getWorldThemeById,
  getWorldThemeForLevel,
  type WorldTheme,
} from './themes';
import { trollDeck } from './trollMessages';
import { computeHunterTerritory, stepUndergroundHunter } from './undergroundHunter';
import {
  ReusableSlotPool,
  WorldIntegrityMonitor,
  WorldMapVisibilityManager,
  computeHazardChunkSpan,
  computePlatformChunkSpan,
  isFiniteNumber,
  sanitizeFinite,
  type WorldIntegrityEvent,
  type WorldVisibilityWindow,
} from './worldStability';
import type {
  AIDebugSnapshot,
  CheckpointDef,
  DeathEventPayload,
  DeathReason,
  DoorDef,
  GraphicsSettings,
  GravityZoneDef,
  HazardDef,
  HudSnapshot,
  LevelDef,
  PlatformDef,
  TrapBrainState,
  TrapPersonality,
  TrapTacticMode,
  TriggerZoneDef,
  TrollButtonDef,
  UndergroundHunterState,
  VictoryAnimationStyle,
  VictoryCharacterReaction,
} from './types';
import { VICTORY_STYLE_META, victoryManager } from './victorySystem';

interface RuntimePlatform extends PlatformDef {
  origX: number;
  origY: number;
  vx: number;
  vy: number;
  phase: number;
  reversedMid: boolean;
  crumbleTimer: number;
  crumbling: boolean;
  broken: boolean;
  revealed: boolean;
  falling: boolean;
  fallVy: number;
  active: boolean;
  revealFlash: number;
  shimmerAlpha: number;
  isPhasedOut: boolean;
  phaseFraction: number;
  phaseTimer: number;
  teleportTimer: number;
  teleportFlash: number;
  atTeleportDest: boolean;
  chunkMin: number;
  chunkMax: number;
  essential?: boolean;
  aiState?: TrapBrainState;
  physics: PlatformPhysicsRuntime;
  evo: EvolvedPlatformState;
}

interface RuntimeHazard extends HazardDef {
  origX: number;
  origY: number;
  vx: number;
  vy: number;
  popped: boolean;
  popProgress: number;
  falling: boolean;
  fallVy: number;
  moveDir: number;
  activated: boolean;
  revealFlash: number;
  chunkMin: number;
  chunkMax: number;
  enableTracking: boolean;
  emergeTimer: number;
  hunterState: UndergroundHunterState;
  attacked: boolean;
  attackTimer: number;
  attackCooldown: number;
  attackDir: 1 | -1;
  facingDir: number;
  runCycle: number;
  scrapeCooldown: number;
  pendingDelayActive: boolean;
  pendingDelayTimer: number;
  dropWobbleTimer?: number;
  surgeActive?: boolean;
  surgeTimer?: number;
  tacticMode?: TrapTacticMode;
  aiState?: TrapBrainState;
}

interface RuntimeDoor extends DoorDef {
  origX: number;
  origY: number;
  evadeCount: number;
  isOpen: boolean;
}

interface RuntimeCheckpoint extends CheckpointDef {
  triggered: boolean;
}

interface RuntimeButton extends TrollButtonDef {
  pressed: boolean;
}

export interface VictoryEnginePayload {
  levelId: number;
  roastMessage: string;
  timeTakenSec: number;
  deathsThisLevel: number;
  secretsFound: number;
  trapTypesEncountered: string[];
  victoryStyle: VictoryAnimationStyle;
  reactionMood: VictoryCharacterReaction;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPlayerDeath: (payload: DeathEventPayload) => void;
  onLevelComplete: (payload: VictoryEnginePayload) => void;
  onFakeVictoryTrigger: () => void;
  onFinalVictory: () => void;
}

const BASE_PLAYER_W = 24;
const BASE_PLAYER_H = 32;
const MOVE_SPEED = 270;
const JUMP_VEL = 560;
const BASE_GRAVITY = 1450;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER = 0.12;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private paused = false;
  private frozenForDeath = false;
  private deathAnimTimer = 0;
  private hitstopTimer = 0;
  private elapsedTime = 0;
  private levelTime = 0;

  private playerName = 'বীর';
  private screenShakeEnabled = true;
  private graphics: GraphicsSettings = getPresetGraphics('high');

  private currentLevel: LevelDef = getLevel(1);
  private worldWidth = 2000;
  private worldHeight = 720;
  private isPhase2 = false;
  private deathsThisLevel = 0;
  private totalDeaths = 0;
  private totalTrolls = 0;
  private secretsFound = 0;

  // Player state
  private px = 60;
  private py = 420;
  private pvx = 0;
  private pvy = 0;
  private onGround = false;
  private facing: 1 | -1 = 1;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private scaleX = 1;
  private scaleY = 1;
  private runCycle = 0;
  private surpriseTimer = 0;
  private landAnimTimer = 0;
  private sprintReactTimer = 0;
  private fallReactTimer = 0;
  private victoryPoseActive = false;
  private victoryPoseTimer = 0;
  private victoryElapsed = 0;
  private victoryStyle: VictoryAnimationStyle = 'golden_celebration';
  private victoryFlashAlpha = 0;
  private victoryFocusX = 0;
  private victoryFocusY = 0;
  private victoryConfettiCooldown = 0;
  private pendingWinData: {
    levelId: number;
    roast: string;
    isFinal: boolean;
    timeTakenSec: number;
    deathsThisLevel: number;
    secretsFound: number;
    trapTypesEncountered: string[];
    victoryStyle: VictoryAnimationStyle;
    reactionMood: VictoryCharacterReaction;
  } | null = null;
  private trail: Array<{ x: number; y: number }> = [];
  private scarfPoints: Array<{ x: number; y: number }> = [];

  // Active checkpoint
  private activeSpawn = { x: 60, y: 420 };
  private checkpointActive = false;

  // Input state
  private keysHeld = { left: false, right: false, jump: false };
  private touchHeld = { left: false, right: false, jump: false };
  private touchAxisX = 0;
  private jumpJustPressed = false;
  private jumpReleased = false;

  // Runtime world objects & World Stability Systems
  private platforms: RuntimePlatform[] = [];
  private hazards: RuntimeHazard[] = [];
  private doors: RuntimeDoor[] = [];
  private checkpoints: RuntimeCheckpoint[] = [];
  private gravityZones: GravityZoneDef[] = [];
  private physicsObjects: RuntimePhysicsObject[] = [];
  private illusionEngine = new OpticalIllusionEngine();
  private buttons: RuntimeButton[] = [];
  private triggers: TriggerZoneDef[] = [];
  private authoritativePlatforms: PlatformDef[] = [];
  private visibilityManager = new WorldMapVisibilityManager();
  private integrityMonitor = new WorldIntegrityMonitor();
  private lastSafeGroundedPos = { x: 60, y: 420 };
  private isDestroyed = false;

  // Fixed-timestep physics state & X.4 / Extreme Prank surface tracking
  private physicsAccumulator = 0;
  private standingPlatform: RuntimePlatform | null = null;
  private carriedPlatformLast: RuntimePlatform | null = null;
  private activeGravityVariant: 'normal' | 'invert' | 'low_gravity' | 'high_gravity' | 'gravity_illusion' = 'normal';
  private iceSfxCooldown = 0;
  private prefersReducedMotion = false;
  private prankManager = new ExtremePrankManager();
  private trapEvolution = new ExtremeTrapEvolutionManager();
  private charScale = 1;
  private targetCharScale = 1;
  private activeTimeScale = 1;
  private hasActiveGravityZone = false;
  private fakeLandingTimer = 0;
  private extremeState: ComputedExtremePhysicsState = {
    difficultyTier: 1,
    sizeMode: 'normal',
    targetCharScale: 1,
    morphTelegraphActive: false,
    morphPulsePhase: 0,
    gravitySign: 1,
    jumpMult: 1,
    speedMult: 1,
    slipperyGround: false,
    stickyGround: false,
    bounceFloor: false,
    airControlMode: 'normal',
    fakeLandingArmed: false,
    timeScale: 1,
    invisiblePlatformIds: [],
    activeLabels: [],
  };

  private get pw(): number {
    return Math.max(10, Math.round(BASE_PLAYER_W * this.charScale));
  }

  private get ph(): number {
    return Math.max(14, Math.round(BASE_PLAYER_H * this.charScale));
  }

  // Camera, Environmental Events & VFX state
  private camX = 0;
  private camY = 0;
  private controlsReversed = false;
  private reverseTimer = 0;
  private gravityScale = 1;
  private cameraZoom = 1;
  private targetZoom = 1;
  private cameraZoomTimer = 0;
  private shakeMagnitude = 0;
  private chromaticTimer = 0;
  private levelTransitionAlpha = 0.85;
  private activeTaunt: string | null = null;
  private tauntTimer = 0;

  private envWindX = 0;
  private envEventTimer = 0;
  private envEventLabel: string | null = null;
  private envEventTint: string | undefined = undefined;
  private nextAmbientEnvTime = 11;

  private jumpLocationsX: number[] = [];
  private jumpCountThisAttempt = 0;
  private speedSampleSum = 0;
  private speedSampleCount = 0;
  private avoidedTrapIds = new Set<string>();
  private triggeredZoneIds = new Set<string>();
  private zoneWaitTimers = new Map<string, number>();
  private idleTimer = 0;
  private idleWarned = false;
  private idleAnvil: { x: number; y: number; vy: number; active: boolean } | null = null;

  // Fixed-capacity FX pools (zero unbounded allocation over long sessions)
  private particlePool = new ReusableSlotPool<Particle>(180);
  private shockwavePool = new ReusableSlotPool<Shockwave>(24);
  private tagPool = new ReusableSlotPool<FloatingTag>(18);
  private particles: Particle[] = this.particlePool.items;
  private shockwaves: Shockwave[] = this.shockwavePool.items;
  private floatingTags: FloatingTag[] = this.tagPool.items;
  private bgMotes: Array<{ x: number; y: number; r: number; s: number; a: number }> = [];
  private lastHudPush = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < 48; i++) {
      this.bgMotes.push({
        x: Math.random() * VIEWPORT_WIDTH,
        y: Math.random() * VIEWPORT_HEIGHT,
        r: 1 + Math.random() * 2.2,
        s: 8 + Math.random() * 20,
        a: 0.14 + Math.random() * 0.28,
      });
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    ensureGameplayVoiceRegistered();
    this.bindInputs();
  }

  private getCurrentTheme(): WorldTheme {
    if (this.isPhase2) return getWorldThemeForLevel(this.currentLevel.id, true);
    if (this.currentLevel.themeId) return getWorldThemeById(this.currentLevel.themeId);
    return getWorldThemeForLevel(this.currentLevel.id, false);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', ' '].includes(e.key)) {
      if (document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
      }
    }
    soundEngine.unlock();

    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keysHeld.left = true;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keysHeld.right = true;
    } else if (
      e.key === 'ArrowUp' ||
      e.key === 'w' ||
      e.key === 'W' ||
      e.key === ' ' ||
      e.code === 'Space'
    ) {
      if (!this.keysHeld.jump) {
        this.jumpJustPressed = true;
      }
      this.keysHeld.jump = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keysHeld.left = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keysHeld.right = false;
    } else if (
      e.key === 'ArrowUp' ||
      e.key === 'w' ||
      e.key === 'W' ||
      e.key === ' ' ||
      e.code === 'Space'
    ) {
      this.keysHeld.jump = false;
      this.jumpReleased = true;
    }
  };

  private handleBlur = () => {
    this.keysHeld.left = false;
    this.keysHeld.right = false;
    this.keysHeld.jump = false;
    this.touchHeld.left = false;
    this.touchHeld.right = false;
    this.touchHeld.jump = false;
    this.touchAxisX = 0;
  };

  private bindInputs(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  destroy(): void {
    this.isDestroyed = true;
    releaseGameplayVoiceMemory();
    this.stop();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }

  setTouchInput(control: 'left' | 'right' | 'jump', pressed: boolean): void {
    soundEngine.unlock();
    if (control === 'jump') {
      if (pressed && !this.touchHeld.jump) {
        this.jumpJustPressed = true;
      }
      if (!pressed && this.touchHeld.jump) {
        this.jumpReleased = true;
      }
    }
    this.touchHeld[control] = pressed;
  }

  setTouchAxis(axisX: number): void {
    soundEngine.unlock();
    this.touchAxisX = clamp(axisX, -1, 1);
  }

  setPlayerInfo(
    name: string,
    totalDeaths: number,
    totalTrolls: number,
    screenShake: boolean,
    graphics?: GraphicsSettings
  ): void {
    this.playerName = name;
    this.totalDeaths = totalDeaths;
    this.totalTrolls = totalTrolls;
    this.screenShakeEnabled = screenShake;
    if (graphics) {
      this.graphics = graphics;
    }
    this.pushHud(true);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.handleBlur();
    } else {
      this.lastTimestamp = performance.now();
    }
  }

  loadLevel(levelIndexZeroBased: number, keepCheckpoint = false): void {
    const levelId = Math.max(1, Math.floor(levelIndexZeroBased) + 1);
    const level = getLevel(levelId);
    this.currentLevel = level;
    this.isPhase2 = false;
    if (!keepCheckpoint) {
      this.deathsThisLevel = 0;
      this.levelTime = 0;
      this.secretsFound = 0;
      this.activeSpawn = { ...level.spawn };
      this.checkpointActive = false;
    }
    this.levelTransitionAlpha = 0.9;
    this.resetWorldEntities();
    soundEngine.setThemeBaseHz(this.getCurrentTheme().musicBaseHz);
    this.frozenForDeath = false;
    this.pushHud(true);
  }

  enterBossPhase2(): void {
    if (!this.currentLevel.phase2Override) return;
    this.isPhase2 = true;
    this.activeSpawn = { ...this.currentLevel.phase2Override.spawn };
    this.checkpointActive = false;
    this.levelTransitionAlpha = 0.9;
    this.chromaticTimer = 0.45;
    this.resetWorldEntities();
    devilBrain.notifyBossPhase(2, this.elapsedTime);
    soundEngine.setThemeBaseHz(this.getCurrentTheme().musicBaseHz);
    this.frozenForDeath = false;
    this.showTaunt('আসল ফাইনাল চ্যালেঞ্জ শুরু! 😈', 2.8);
    this.addShake(10);
    this.pushHud(true);
  }

  respawnAtCheckpoint(): void {
    if (this.checkpointActive && !this.isPhase2) {
      this.currentLevel = getEvolvedLevelFromCheckpoint(this.currentLevel, this.activeSpawn);
    } else {
      const evolved = getLevel(this.currentLevel.id);
      this.currentLevel = evolved;
      if (!this.isPhase2) {
        this.activeSpawn = { ...evolved.spawn };
      }
    }
    this.resetWorldEntities();
    soundEngine.setThemeBaseHz(this.getCurrentTheme().musicBaseHz);
    this.frozenForDeath = false;
    this.levelTransitionAlpha = 0.28;
    this.pushHud(true);
  }

  restartLevelFull(): void {
    const evolved = getLevel(this.currentLevel.id);
    this.currentLevel = evolved;
    this.isPhase2 = false;
    this.levelTime = 0;
    this.secretsFound = 0;
    this.activeSpawn = { ...evolved.spawn };
    this.checkpointActive = false;
    this.levelTransitionAlpha = 0.45;
    this.resetWorldEntities();
    soundEngine.setThemeBaseHz(this.getCurrentTheme().musicBaseHz);
    this.frozenForDeath = false;
    this.pushHud(true);
  }

  private resetWorldEntities(): void {
    const src =
      this.isPhase2 && this.currentLevel.phase2Override
        ? this.currentLevel.phase2Override
        : this.currentLevel;

    this.worldWidth =
      (this.isPhase2 && this.currentLevel.phase2Override?.worldWidth) ||
      this.currentLevel.worldWidth ||
      VIEWPORT_WIDTH;
    this.worldHeight =
      (this.isPhase2 && this.currentLevel.phase2Override?.worldHeight) ||
      this.currentLevel.worldHeight ||
      VIEWPORT_HEIGHT;

    this.px = this.activeSpawn.x;
    this.py = this.activeSpawn.y;
    this.pvx = 0;
    this.pvy = 0;
    this.onGround = false;
    this.facing = 1;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.runCycle = 0;
    this.surpriseTimer = 0;
    this.landAnimTimer = 0;
    this.sprintReactTimer = 0;
    this.fallReactTimer = 0;
    this.victoryPoseActive = false;
    this.victoryPoseTimer = 0;
    this.victoryElapsed = 0;
    this.victoryFlashAlpha = 0;
    this.victoryConfettiCooldown = 0;
    this.pendingWinData = null;
    this.deathAnimTimer = 0;
    this.trail = [];
    this.scarfPoints = Array.from({ length: 5 }, (_, idx) => ({
      x: this.px + BASE_PLAYER_W / 2 - idx * 4,
      y: this.py + 8,
    }));

    // Snap camera immediately to clamped player spawn view
    this.camX = clamp(
      this.px + BASE_PLAYER_W / 2 - VIEWPORT_WIDTH * 0.35,
      0,
      Math.max(0, this.worldWidth - VIEWPORT_WIDTH)
    );
    this.camY = clamp(
      this.py + BASE_PLAYER_H / 2 - VIEWPORT_HEIGHT * 0.56,
      0,
      Math.max(0, this.worldHeight - VIEWPORT_HEIGHT)
    );

    this.controlsReversed = false;
    this.reverseTimer = 0;
    this.gravityScale = 1;
    this.activeGravityVariant = 'normal';
    this.physicsAccumulator = 0;
    this.standingPlatform = null;
    this.carriedPlatformLast = null;
    this.iceSfxCooldown = 0;
    this.charScale = 1;
    this.targetCharScale = 1;
    this.activeTimeScale = 1;
    this.hasActiveGravityZone = false;
    this.fakeLandingTimer = 0;
    this.prankManager.reset(this.currentLevel.id, this.isPhase2, this.deathsThisLevel);
    this.extremeState = {
      difficultyTier: this.prankManager.step(0, {
        levelTime: 0,
        playerX: this.px,
        playerY: this.py,
        playerVx: 0,
        onGround: false,
        inGravityZone: false,
        hasOverheadCeiling: false,
        headroomFactor: 3,
        progressPct: 0,
        platforms: [],
        nearCheckpointId: null,
        nearMidPlatformId: null,
        enableIllusionTransition: false,
      }).state.difficultyTier,
      sizeMode: 'normal',
      targetCharScale: 1,
      morphTelegraphActive: false,
      morphPulsePhase: 0,
      gravitySign: 1,
      jumpMult: 1,
      speedMult: 1,
      slipperyGround: false,
      stickyGround: false,
      bounceFloor: false,
      airControlMode: 'normal',
      fakeLandingArmed: false,
      timeScale: 1,
      invisiblePlatformIds: [],
      activeLabels: [],
    };
    this.physicsObjects = [];
    this.illusionEngine.reset();
    this.trapEvolution.reset();
    this.cameraZoom = 1;
    this.targetZoom = 1;
    this.cameraZoomTimer = 0;
    this.shakeMagnitude = 0;
    this.chromaticTimer = 0;
    this.envWindX = 0;
    this.envEventTimer = 0;
    this.envEventLabel = null;
    this.envEventTint = undefined;
    this.nextAmbientEnvTime = 12;

    this.jumpLocationsX = [];
    this.jumpCountThisAttempt = 0;
    this.speedSampleSum = 0;
    this.speedSampleCount = 0;
    this.avoidedTrapIds.clear();
    this.triggeredZoneIds.clear();
    this.zoneWaitTimers.clear();
    this.idleTimer = 0;
    this.idleWarned = false;
    this.idleAnvil = null;
    this.tagPool.clear();
    this.particlePool.clear();
    this.shockwavePool.clear();

    const attemptIdxInit = this.deathsThisLevel + 1;
    const basePlatforms = src.platforms.map((p) => ({ ...p }));
    const evoSetup = this.trapEvolution.configureForAttempt({
      levelId: this.currentLevel.id,
      attemptIndex: attemptIdxInit,
      deathsThisLevel: this.deathsThisLevel,
      isPhase2: this.isPhase2,
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight,
      spawn: this.activeSpawn,
      platforms: basePlatforms,
      hazards: src.hazards,
      doors: src.doors,
    });
    if (evoSetup.addedPlatforms.length > 0) {
      basePlatforms.push(...evoSetup.addedPlatforms);
    }

    this.authoritativePlatforms = basePlatforms.map((p) => ({ ...p }));
    this.platforms = basePlatforms.map((p) => this.buildRuntimePlatform(p));

    this.doors = src.doors.map((d) => ({
      ...d,
      origX: d.x,
      origY: d.y,
      evadeCount: 0,
      isOpen: !d.requiresSwitchId,
    }));

    this.hazards = src.hazards.map((h) => {
      const territory = computeHunterTerritory(
        h,
        this.platforms,
        this.activeSpawn,
        this.doors,
        this.currentLevel.id
      );
      const chunkSpan = computeHazardChunkSpan({
        x: h.x,
        w: h.w,
        origX: h.x,
        moveRangeX: h.moveRangeX,
        minX: territory.minX,
        maxX: territory.maxX,
      });
      return {
        ...h,
        hunterType: territory.hunterType,
        minX: territory.minX,
        maxX: territory.maxX,
        enableTracking: territory.enabled,
        emergeTimer: 0,
        hunterState: h.kind === 'pop_spike' ? 'underground_idle' : 'hunting',
        attacked: false,
        attackTimer: 0,
        attackCooldown: 0,
        attackDir: 1,
        facingDir: 1,
        runCycle: 0,
        scrapeCooldown: 0,
        pendingDelayActive: false,
        pendingDelayTimer: 0,
        dropWobbleTimer: 0,
        surgeActive: false,
        surgeTimer: 0,
        origX: h.x,
        origY: h.y,
        vx: 0,
        vy: 0,
        popped: h.kind !== 'pop_spike',
        popProgress: h.kind === 'pop_spike' ? 0 : 1,
        falling: false,
        fallVy: 0,
        moveDir: 1,
        activated: h.kind !== 'pop_spike' && !h.stealth && !h.activateOnTriggerId,
        revealFlash: 0,
        chunkMin: chunkSpan.chunkMin,
        chunkMax: chunkSpan.chunkMax,
      };
    });

    const sanitized = this.integrityMonitor.sanitizeEntityLists(
      this.platforms,
      this.hazards,
      this.elapsedTime
    );
    this.platforms = sanitized.platforms;
    this.hazards = sanitized.hazards;
    this.visibilityManager.markEssentialPlatforms(this.platforms, this.activeSpawn, this.doors);
    this.visibilityManager.syncDynamicChunkBounds(this.platforms, this.hazards);
    this.lastSafeGroundedPos = { x: this.px, y: this.py };

    this.checkpoints = (this.isPhase2 ? [] : this.currentLevel.checkpoints ?? []).map((c) => ({
      ...c,
      triggered: false,
    }));

    this.gravityZones = src.gravityZones ? [...src.gravityZones] : [];
    this.buttons = (this.isPhase2 ? [] : this.currentLevel.buttons ?? []).map((b) => ({
      ...b,
      pressed: false,
    }));
    this.triggers = src.triggers ? [...src.triggers] : [];

    // Register autonomous trap AI network (DEVIL BRAIN X.3) & apply per-attempt tactic offsets
    devilBrain.clearTraps();
    devilBrain.beginLevelSession(this.currentLevel.id);

    for (const p of this.platforms) {
      if (
        p.kind === 'moving' ||
        p.kind === 'rotating' ||
        p.kind === 'temp_safe' ||
        p.kind === 'teleport' ||
        p.kind === 'crumble' ||
        p.kind === 'hidden_hole' ||
        p.kind === 'falling_trap'
      ) {
        const personality: TrapPersonality =
          p.aiPersonality ??
          (p.kind === 'teleport' || p.kind === 'temp_safe'
            ? 'phantom'
            : p.kind === 'moving' || p.kind === 'rotating'
              ? 'intelligent_platform'
              : 'mimic');
        p.aiPersonality = personality;
        const reg = devilBrain.registerTrap({
          id: p.id,
          kind: p.kind,
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          personality,
          groupId: p.aiGroupId,
        });
        // Apply per-attempt phase offset so moving/phasing platforms vary timing on repeated attempts
        if (p.kind === 'moving' || p.kind === 'rotating') {
          p.phase = (p.phaseOffset ?? 0) + reg.phaseShiftOffset * 0.45;
        } else if (p.kind === 'temp_safe') {
          const cycle = (p.activeDuration ?? 2.1) + (p.offDuration ?? 1.05);
          p.phaseTimer = ((p.phaseOffset ?? 0) + reg.phaseShiftOffset * 0.5) % cycle;
        }
      }
    }

    for (const h of this.hazards) {
      if (h.kind === 'fake_spike') continue;
      const personality: TrapPersonality =
        h.aiPersonality ??
        (h.kind === 'boss_sweeper'
          ? 'boss'
          : h.kind === 'moving_spike'
            ? 'guardian'
            : h.kind === 'falling_spike'
              ? 'predictor'
              : h.stealth
                ? 'phantom'
                : h.kind === 'pop_spike'
                  ? 'hunter'
                  : 'guardian');
      h.aiPersonality = personality;
      const reg = devilBrain.registerTrap({
        id: h.id,
        kind: h.kind,
        x: h.x,
        y: h.y,
        w: h.w,
        h: h.h,
        personality,
        groupId: h.aiGroupId,
      });
      h.tacticMode = reg.tacticMode;
      h.aiState = reg.state;
    }
    if (this.isPhase2) {
      devilBrain.notifyBossPhase(2, this.elapsedTime);
    }

    // DEVIL BRAIN X.4: Select compatible non-repeating Optical Illusions + Physics Pranks
    const prankPlanX4 = devilBrain.selectPrankPlanX4(this.currentLevel.id);
    const attemptIdx = this.deathsThisLevel + 1;
    const injectedPhysics = assignEnvironmentalPhysicsPranks({
      levelId: this.currentLevel.id,
      attemptIndex: attemptIdx,
      platforms: this.platforms,
      existingGravityZones: this.gravityZones,
      existingPhysicsObjects: src.physicsObjects,
      doors: this.doors,
      spawn: this.activeSpawn,
      activeFlavors: prankPlanX4.activePhysicsPranks,
    });
    if (injectedPhysics.addedGravityZones.length > 0) {
      this.gravityZones.push(...injectedPhysics.addedGravityZones);
    }
    this.physicsObjects = injectedPhysics.physicsObjects;

    this.illusionEngine.configureForAttempt({
      levelId: this.currentLevel.id,
      attemptIndex: attemptIdx,
      activeIllusions: prankPlanX4.activeIllusions,
      platforms: this.platforms,
      doors: this.doors,
      spawn: this.activeSpawn,
    });
  }

  private buildRuntimePlatform = (p: PlatformDef): RuntimePlatform => {
    const chunkSpan = computePlatformChunkSpan(p);
    return {
      ...p,
      origX: p.x,
      origY: p.y,
      vx: 0,
      vy: 0,
      phase: p.phaseOffset ?? 0,
      reversedMid: false,
      crumbleTimer: p.crumbleDelay ?? (p.kind === 'hidden_hole' ? 0.14 : 0.35),
      crumbling: false,
      broken: false,
      revealed:
        p.kind !== 'invisible_block' &&
        p.kind !== 'invisible_safe' &&
        p.kind !== 'hidden_hole' &&
        p.kind !== 'falling_trap' &&
        !p.disguised,
      falling: false,
      fallVy: 0,
      active: !p.activateOnTriggerId && !(p.kind === 'invisible_block' && p.appearOnTriggerId),
      revealFlash: 0,
      shimmerAlpha: 0,
      isPhasedOut: false,
      phaseFraction: 0,
      phaseTimer: (p.phaseOffset ?? 0) % ((p.activeDuration ?? 2.2) + (p.offDuration ?? 1.0)),
      teleportTimer: 0,
      teleportFlash: 0,
      atTeleportDest: false,
      chunkMin: chunkSpan.chunkMin,
      chunkMax: chunkSpan.chunkMax,
      essential:
        (p.kind === 'solid' ||
          p.kind === 'phantom_floor' ||
          p.kind === 'elastic_floor' ||
          p.kind === 'vanishing_bridge' ||
          p.kind === 'mimic_platform' ||
          p.kind === 'delayed_collapse') &&
        !p.activateOnTriggerId &&
        !p.appearOnTriggerId,
      physics: createDefaultPlatformPhysics(p),
      evo: createDefaultEvolvedPlatformState(p),
    };
  };

  start(): void {
    if (this.rafId !== null) return;
    this.isDestroyed = false;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.isDestroyed) {
        this.rafId = null;
        return;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = isFiniteNumber(rawDt) ? Math.min(Math.max(rawDt, 0.001), 0.05) : 0.016;

      try {
        if (!this.paused) {
          this.update(dt);
        }
        this.render();
        this.integrityMonitor.recordRenderSuccess();
      } catch (err) {
        const failures = this.integrityMonitor.recordRenderFailure(this.elapsedTime, err);
        this.recoverScalarsFromCorruption();
        if (failures >= 2) {
          try {
            this.render();
          } catch {
            // Canvas recovery attempted; loop remains alive
          }
        }
      }

      if (!this.isDestroyed) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private showTaunt(text: string, duration = 2.2): void {
    this.activeTaunt = text;
    this.tauntTimer = duration;
    this.pushHud(true);
  }

  private addShake(amount: number): void {
    if (!this.screenShakeEnabled) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, amount);
  }

  private spawnShockwave(x: number, y: number, color: string, maxRadius = 64): void {
    if (this.graphics.preset === 'low' || this.graphics.performanceMode) return;
    this.shockwavePool.push((slot) => {
      if (slot) {
        slot.x = x;
        slot.y = y;
        slot.radius = 6;
        slot.maxRadius = maxRadius;
        slot.color = color;
        slot.life = 0.36;
        slot.maxLife = 0.36;
        return slot;
      }
      return {
        x,
        y,
        radius: 6,
        maxRadius,
        color,
        life: 0.36,
        maxLife: 0.36,
      };
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speed = 150,
    kind: Particle['kind'] = 'smoke'
  ): void {
    const mult =
      this.graphics.particleQuality === 'low' || this.graphics.performanceMode
        ? 0.35
        : this.graphics.particleQuality === 'medium'
          ? 0.65
          : 1;
    const finalCount = Math.max(2, Math.round(count * mult));

    for (let i = 0; i < finalCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.65) * speed;
      const vx = Math.cos(angle) * mag;
      const vy = Math.sin(angle) * mag - 45;
      const size = kind === 'debris' ? 4 + Math.random() * 5 : 2 + Math.random() * 4;
      const life = 0.35 + Math.random() * 0.4;
      const rot = Math.random() * Math.PI * 2;
      const vrot = (Math.random() - 0.5) * 12;
      this.particlePool.push((slot) => {
        if (slot) {
          slot.x = x;
          slot.y = y;
          slot.vx = vx;
          slot.vy = vy;
          slot.size = size;
          slot.color = color;
          slot.life = life;
          slot.maxLife = 0.75;
          slot.kind = kind;
          slot.rot = rot;
          slot.vrot = vrot;
          return slot;
        }
        return {
          x,
          y,
          vx,
          vy,
          size,
          color,
          life,
          maxLife: 0.75,
          kind,
          rot,
          vrot,
        };
      });
    }
  }

  private spawnTag(x: number, y: number, text: string, color = '#ff2e4c'): void {
    this.tagPool.push((slot) => {
      if (slot) {
        slot.x = x;
        slot.y = y;
        slot.text = text;
        slot.color = color;
        slot.life = 1.35;
        slot.maxLife = 1.35;
        return slot;
      }
      return {
        x,
        y,
        text,
        color,
        life: 1.35,
        maxLife: 1.35,
      };
    });
  }

  private computeProgressPct(): number {
    const span = Math.max(1, this.worldWidth - this.currentLevel.spawn.x - 200);
    return Math.round(clamp(((this.px - this.currentLevel.spawn.x) / span) * 100, 0, 100));
  }

  private triggerDeath(
    reason: DeathReason,
    isNewTroll = true,
    trapId?: string,
    trapKind?: string
  ): void {
    if (this.frozenForDeath) return;
    this.frozenForDeath = true;
    this.deathAnimTimer = 0;
    this.hitstopTimer = 0.055;
    this.chromaticTimer = 0.28;
    this.addShake(12);
    this.deathsThisLevel += 1;
    this.totalDeaths += 1;
    if (isNewTroll) {
      this.totalTrolls += 1;
    }

    const cx = this.px + this.pw / 2;
    const cy = this.py + this.ph / 2;
    this.spawnShockwave(cx, cy, '#ff2e4c', 82);
    this.spawnParticles(cx, cy, '#ff2e4c', 22, 240, 'spark');
    this.spawnParticles(cx, cy, '#9d4edd', 14, 170, 'smoke');
    soundEngine.playDeath();

    const progressPct = this.computeProgressPct();
    const adaptationDecision = devilBrain.recordDeath(
      reason,
      this.levelTime,
      this.px,
      this.py,
      trapId
    );
    const profile = devilBrain.getProfile();
    const avgSpeed =
      this.speedSampleCount > 0 ? this.speedSampleSum / this.speedSampleCount : Math.abs(this.pvx);

    const evolutionDirective = devilEvolution.recordElimination({
      levelId: this.currentLevel.id,
      x: this.px,
      y: this.py,
      worldHeight: this.worldHeight,
      reason,
      trapId,
      trapKind,
      levelTimeSec: this.levelTime,
      progressPct,
      jumpCount: this.jumpCountThisAttempt,
      avgSpeed,
      avoidedTrapIds: Array.from(this.avoidedTrapIds),
      profile,
    });

    const aiHabitDetected =
      profile.habitFlags.jumpHabit ||
      profile.habitFlags.runningHabit ||
      profile.habitFlags.waitingHabit ||
      profile.habitFlags.routeHabit ||
      profile.habitFlags.predictablePattern;

    const tier = getDifficultyTier(this.currentLevel.id);
    const trollMessage = trollDeck.getDeathMessage({
      playerName: this.playerName,
      reason,
      levelId: this.currentLevel.id,
      deathsThisLevel: this.deathsThisLevel,
      timeTakenSec: this.levelTime,
      difficultyNameBn: tier.nameBn,
      progressPct,
      aiHabitDetected,
      aiDecision: adaptationDecision,
      prankCategoryId: evolutionDirective.selectedVariation.categoryId,
      prankVariationTitle: evolutionDirective.selectedVariation.titleBn,
      evolutionScore: evolutionDirective.evolutionScore,
    });

    soundEngine.speakTroll(trollMessage);
    this.pushHud(true);
    this.callbacks.onPlayerDeath({
      reason,
      trollMessage,
      isNewTroll,
      secretsFound: this.secretsFound,
      aiAdaptationTag: aiHabitDetected ? adaptationDecision : undefined,
      prankCategoryId: evolutionDirective.selectedVariation.categoryId,
      prankCategoryBn: evolutionDirective.selectedVariation.categoryBn,
      prankVariationTitle: evolutionDirective.selectedVariation.titleBn,
      presentationStyle: evolutionDirective.presentationStyle,
      evolutionScore: evolutionDirective.evolutionScore,
      evolutionTier: evolutionDirective.evolutionTier,
      evolvedTitleOverride: evolutionDirective.evolvedTitleTwist,
      counterStrategyNote: evolutionDirective.habitCounterStrategyBn,
    });
  }

  private recoverScalarsFromCorruption(): void {
    const fixed = this.integrityMonitor.verifyAndRecoverScalars({
      elapsedSec: this.elapsedTime,
      px: this.px,
      py: this.py,
      pvx: this.pvx,
      pvy: this.pvy,
      camX: this.camX,
      camY: this.camY,
      cameraZoom: this.cameraZoom,
      targetZoom: this.targetZoom,
      scaleX: this.scaleX,
      scaleY: this.scaleY,
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight,
      viewportWidth: VIEWPORT_WIDTH,
      viewportHeight: VIEWPORT_HEIGHT,
      safePoint: this.lastSafeGroundedPos,
    });
    this.px = fixed.px;
    this.py = fixed.py;
    this.pvx = fixed.pvx;
    this.pvy = fixed.pvy;
    this.camX = fixed.camX;
    this.camY = fixed.camY;
    this.cameraZoom = fixed.cameraZoom;
    this.targetZoom = fixed.targetZoom;
    this.scaleX = fixed.scaleX;
    this.scaleY = fixed.scaleY;
    this.charScale = isFiniteNumber(this.charScale) ? clamp(this.charScale, 0.45, 3.0) : 1;
    this.targetCharScale = isFiniteNumber(this.targetCharScale)
      ? clamp(this.targetCharScale, 0.45, 3.0)
      : 1;
    this.activeTimeScale = isFiniteNumber(this.activeTimeScale)
      ? clamp(this.activeTimeScale, 0.35, 1.5)
      : 1;
  }

  private computeHeadroomScale(): number {
    let minGapPx = 320;
    const curW = this.pw;
    for (const plat of this.platforms) {
      if (plat.broken || !plat.active || plat.isPhasedOut || plat.kind === 'fake_solid') continue;
      if (plat.kind === 'invisible_block' && !plat.revealed) continue;
      if (this.px + curW <= plat.x + 2 || this.px >= plat.x + plat.w - 2) continue;
      if (this.gravityScale >= 0) {
        const platBot = plat.y + plat.h;
        if (platBot <= this.py + 2) {
          minGapPx = Math.min(minGapPx, this.py + this.ph - platBot - 4);
        }
      } else {
        if (plat.y >= this.py + this.ph - 2) {
          minGapPx = Math.min(minGapPx, plat.y - this.py - 4);
        }
      }
    }
    return clamp(minGapPx / BASE_PLAYER_H, 0.55, 3.1);
  }

  private hasOverheadCeiling(): boolean {
    const cx = this.px + this.pw / 2;
    for (const plat of this.platforms) {
      if (plat.broken || !plat.active || plat.isPhasedOut || plat.kind === 'fake_solid') continue;
      if (plat.kind === 'invisible_block' && !plat.revealed) continue;
      if (plat.y + plat.h <= this.py - 8 && cx >= plat.x - 120 && cx <= plat.x + plat.w + 120) {
        return true;
      }
    }
    return false;
  }

  private applyScaleStep(dt: number): void {
    const prevScale = this.charScale;
    let desired = this.targetCharScale;
    if (desired > prevScale) {
      const safeHeadroom = this.computeHeadroomScale();
      desired = Math.min(desired, safeHeadroom);
    }
    const nextScale = prevScale + (desired - prevScale) * Math.min(1, dt * 11.5);
    if (Math.abs(nextScale - prevScale) < 0.001) return;

    const oldW = this.pw;
    const oldH = this.ph;
    const oldCx = this.px + oldW / 2;
    const oldBottom = this.py + oldH;
    const oldTop = this.py;

    this.charScale = clamp(nextScale, 0.45, 3.0);
    const newW = this.pw;
    const newH = this.ph;
    this.px = clamp(oldCx - newW / 2, 0, Math.max(0, this.worldWidth - newW));
    this.py = this.gravityScale >= 0 ? oldBottom - newH : oldTop;

    // Prevent getting stuck inside walls/floors/ceilings after scaling
    for (const plat of this.platforms) {
      if (
        plat.broken ||
        !plat.active ||
        plat.isPhasedOut ||
        plat.kind === 'fake_solid' ||
        plat.kind === 'falling_trap'
      ) {
        continue;
      }
      if (plat.kind === 'invisible_block' && !plat.revealed) continue;
      if (!this.aabb(this.px, this.py, newW, newH, plat.x, plat.y, plat.w, plat.h)) continue;

      const penTop = this.py + newH - plat.y;
      const penBot = plat.y + plat.h - this.py;
      const penLeft = this.px + newW - plat.x;
      const penRight = plat.x + plat.w - this.px;
      const minPen = Math.min(penTop, penBot, penLeft, penRight);

      if (minPen === penTop && penTop <= 36) {
        this.py = plat.y - newH;
      } else if (minPen === penBot && penBot <= 36) {
        this.py = plat.y + plat.h;
      } else if (minPen === penLeft) {
        this.px = clamp(plat.x - newW, 0, this.worldWidth - newW);
      } else if (minPen === penRight) {
        this.px = clamp(plat.x + plat.w, 0, this.worldWidth - newW);
      }
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;
    this.levelTime += dt;
    this.recoverScalarsFromCorruption();

    if (this.levelTransitionAlpha > 0) {
      this.levelTransitionAlpha = Math.max(0, this.levelTransitionAlpha - dt * 2.6);
    }
    if (this.chromaticTimer > 0) {
      this.chromaticTimer = Math.max(0, this.chromaticTimer - dt);
    }

    // Smooth cinematic slow-motion time scaling for victory particles & shockwaves during entry (0..0.42s)
    const simDt =
      this.victoryPoseActive && this.victoryElapsed < 0.42
        ? dt * (0.28 + (this.victoryElapsed / 0.42) * 0.72)
        : dt;

    // Update ambient background motes
    const moteSpeedMult = this.graphics.motionEffects ? 1 : 0.3;
    const theme = this.getCurrentTheme();
    for (const m of this.bgMotes) {
      if (theme.weather === 'rain' || theme.weather === 'snow' || theme.weather === 'sand') {
        m.y += m.s * 1.4 * moteSpeedMult * simDt;
        if (theme.weather === 'sand' || theme.weather === 'rain') {
          m.x += 22 * simDt;
        }
        if (m.y > VIEWPORT_HEIGHT + 10) {
          m.y = -10;
          m.x = Math.random() * VIEWPORT_WIDTH;
        }
      } else {
        m.y -= m.s * moteSpeedMult * simDt;
        if (m.y < -10) {
          m.y = VIEWPORT_HEIGHT + 10;
          m.x = Math.random() * VIEWPORT_WIDTH;
        }
      }
    }

    // Decay screen shake, particles, shockwaves (O(1) swap-remove on pooled buffers)
    this.shakeMagnitude *= Math.pow(0.015, dt);
    if (this.shakeMagnitude < 0.15) this.shakeMagnitude = 0;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= simDt;
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.vy += 440 * simDt;
      if (p.rot !== undefined && p.vrot !== undefined) {
        p.rot += p.vrot * simDt;
      }
      if (p.life <= 0) this.particlePool.swapRemove(i);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= simDt;
      const prog = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 6 + (sw.maxRadius - 6) * (1 - Math.pow(1 - prog, 2));
      if (sw.life <= 0) this.shockwavePool.swapRemove(i);
    }

    for (let i = this.floatingTags.length - 1; i >= 0; i--) {
      const tag = this.floatingTags[i];
      tag.life -= dt;
      tag.y -= 28 * dt;
      if (tag.life <= 0) this.tagPool.swapRemove(i);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.frozenForDeath) {
      this.deathAnimTimer += dt;
      return;
    }

    if (this.victoryPoseActive) {
      this.victoryPoseTimer -= dt;
      this.victoryElapsed += dt;
      this.victoryFlashAlpha = Math.max(0, this.victoryFlashAlpha - dt * 1.15);

      // Brief cinematic slow-motion momentum settle during the first 0.42s
      if (this.victoryElapsed < 0.42) {
        const slowFactor = Math.max(0.14, 0.42 - this.victoryElapsed * 0.72);
        this.px += this.pvx * dt * slowFactor * 0.35;
        this.pvx *= Math.pow(0.08, dt);
        this.pvy *= Math.pow(0.08, dt);
        this.victoryFocusX = this.px + this.pw / 2;
        this.victoryFocusY = this.py + this.ph / 2;
      }

      this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, dt * 4.4);

      // Controlled cinematic camera pan & subtle drift toward victory focus
      const driftX = Math.sin(this.victoryElapsed * 2.2) * 8;
      const focusCamX = clamp(
        this.victoryFocusX + driftX - VIEWPORT_WIDTH * 0.5,
        0,
        Math.max(0, this.worldWidth - VIEWPORT_WIDTH)
      );
      const focusCamY = clamp(
        this.victoryFocusY - VIEWPORT_HEIGHT * 0.54,
        0,
        Math.max(0, this.worldHeight - VIEWPORT_HEIGHT)
      );
      this.camX += (focusCamX - this.camX) * Math.min(1, dt * 4.2);
      this.camY += (focusCamY - this.camY) * Math.min(1, dt * 4.2);

      // Periodic golden/crimson celebration dust & confetti sparks during cinematic showcase
      this.victoryConfettiCooldown -= dt;
      if (this.victoryConfettiCooldown <= 0 && this.victoryPoseTimer > 0.14) {
        this.victoryConfettiCooldown =
          this.graphics.particleQuality === 'low' || this.graphics.performanceMode ? 0.26 : 0.12;
        const meta = VICTORY_STYLE_META[this.victoryStyle];
        const palette = meta.confettiPalette;
        const pickA = palette[Math.floor(Math.random() * palette.length)];
        const pickB = palette[Math.floor(Math.random() * palette.length)];
        const spreadX = (Math.random() - 0.5) * 165;
        this.spawnParticles(
          this.victoryFocusX + spreadX,
          this.victoryFocusY - 28,
          pickA,
          this.graphics.performanceMode ? 2 : 4,
          140,
          'confetti'
        );
        this.spawnParticles(
          this.victoryFocusX - spreadX * 0.5,
          this.victoryFocusY - 14,
          pickB,
          this.graphics.performanceMode ? 2 : 3,
          120,
          'star'
        );
      }

      if (this.victoryPoseTimer <= 0 && this.pendingWinData) {
        const win = this.pendingWinData;
        this.pendingWinData = null;
        this.victoryPoseActive = false;
        this.victoryFlashAlpha = 0;
        this.paused = true;
        stopGameplayVoice();
        if (win.isFinal) {
          this.callbacks.onFinalVictory();
        } else {
          this.callbacks.onLevelComplete({
            levelId: win.levelId,
            roastMessage: win.roast,
            timeTakenSec: win.timeTakenSec,
            deathsThisLevel: win.deathsThisLevel,
            secretsFound: win.secretsFound,
            trapTypesEncountered: win.trapTypesEncountered,
            victoryStyle: win.victoryStyle,
            reactionMood: win.reactionMood,
          });
        }
      }
      return;
    }

    // Throttled Devil Brain AI telemetry & trap coordination tick
    devilBrain.tick(dt, {
      elapsedTime: this.elapsedTime,
      levelTime: this.levelTime,
      px: this.px,
      py: this.py,
      pvx: this.pvx,
      pvy: this.pvy,
      facing: this.facing,
      onGround: this.onGround,
      worldHeight: this.worldHeight,
    });

    // Synchronize dynamic chunk bounds and compute bidirectional preload visibility window
    this.visibilityManager.syncDynamicChunkBounds(this.platforms, this.hazards);
    const visWindow = this.visibilityManager.computeWindow(
      this.camX,
      VIEWPORT_WIDTH,
      this.px,
      this.worldWidth
    );

    // Timers (frame-smooth)
    if (this.iceSfxCooldown > 0) {
      this.iceSfxCooldown = Math.max(0, this.iceSfxCooldown - dt);
    }
    if (this.landAnimTimer > 0) {
      this.landAnimTimer = Math.max(0, this.landAnimTimer - dt);
    }
    if (this.tauntTimer > 0) {
      this.tauntTimer -= dt;
      if (this.tauntTimer <= 0) {
        this.activeTaunt = null;
      }
    }
    if (this.surpriseTimer > 0) {
      this.surpriseTimer = Math.max(0, this.surpriseTimer - dt);
    }
    if (this.reverseTimer > 0) {
      this.reverseTimer -= dt;
      if (this.reverseTimer <= 0) {
        this.controlsReversed = false;
      }
    }

    // Environmental events (wind gusts / atmospheric shifts)
    if (this.envEventTimer > 0) {
      this.envEventTimer -= dt;
      if (this.envEventTimer <= 0) {
        this.envWindX = 0;
        this.envEventLabel = null;
        this.envEventTint = undefined;
      }
    } else if (this.currentLevel.envEventsEnabled && this.levelTime > this.nextAmbientEnvTime) {
      this.nextAmbientEnvTime = this.levelTime + 13 + Math.random() * 5;
      const dir = Math.random() > 0.5 ? 1 : -1;
      this.envWindX = dir * 82;
      this.envEventTimer = 2.8;
      this.envEventLabel = dir > 0 ? 'দক্ষিণা ঝোড়ো হাওয়া →' : '← উল্টো ঝোড়ো হাওয়া';
      this.envEventTint = 'rgba(56, 189, 248, 0.05)';
      soundEngine.playEnvShift();
      this.pushHud(true);
    }

    if (this.cameraZoomTimer > 0) {
      this.cameraZoomTimer -= dt;
      if (this.cameraZoomTimer <= 0) {
        this.targetZoom = 1;
      }
    } else {
      // Smooth dynamic camera framing for giant / tiny size transformations
      if (this.charScale > 1.3) {
        this.targetZoom = clamp(1 - (this.charScale - 1) * 0.085, 0.82, 1);
      } else if (this.charScale < 0.72) {
        this.targetZoom = 1.07;
      } else {
        this.targetZoom = 1;
      }
    }
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, dt * 5.5);

    // Step Intelligent Extreme Prank Manager (size morphs, 12 physics pranks, 3 difficulty tiers)
    const cxNow = this.px + this.pw / 2;
    const cyNow = this.py + this.ph / 2;
    let nearCpId: string | null = null;
    for (const cp of this.checkpoints) {
      if (Math.hypot(cxNow - cp.x, cyNow - (cp.y - 20)) < 96) {
        nearCpId = cp.id;
        break;
      }
    }
    let nearMidPlatId: string | null = null;
    if (this.standingPlatform && this.standingPlatform.x > this.activeSpawn.x + 220) {
      nearMidPlatId = this.standingPlatform.id;
    }
    const planX4 = devilBrain.getActivePrankPlanX4();
    const prankStep = this.prankManager.step(dt, {
      levelTime: this.levelTime,
      playerX: this.px,
      playerY: this.py,
      playerVx: this.pvx,
      onGround: this.onGround,
      inGravityZone: this.hasActiveGravityZone,
      hasOverheadCeiling: this.hasOverheadCeiling(),
      headroomFactor: this.computeHeadroomScale(),
      progressPct: this.computeProgressPct(),
      platforms: this.platforms,
      nearCheckpointId: nearCpId,
      nearMidPlatformId: nearMidPlatId,
      enableIllusionTransition: planX4.activeIllusions.includes('illusion_transition'),
    });
    this.extremeState = prankStep.state;
    this.targetCharScale = this.extremeState.targetCharScale;
    this.illusionEngine.setTemporaryInvisiblePlatforms(this.extremeState.invisiblePlatformIds);
    this.applyScaleStep(dt);

    for (const evt of prankStep.events) {
      if (evt.kind === 'size_telegraph_start') {
        soundEngine.playSizeMorph(Boolean(evt.grow), true);
        this.spawnParticles(cxNow, cyNow, evt.color, 8, 95, 'spark');
        this.spawnTag(cxNow, this.py - 14, evt.textBn, evt.color);
      } else if (evt.kind === 'fake_morph_resolved') {
        this.totalTrolls += 1;
        soundEngine.playSizeMorph(false, true);
        this.spawnShockwave(cxNow, cyNow, evt.color, 44);
        this.spawnTag(cxNow, this.py - 16, evt.textBn, evt.color);
      } else if (evt.kind === 'size_changed') {
        this.totalTrolls += 1;
        this.scaleX = evt.grow ? 1.28 : 0.72;
        this.scaleY = evt.grow ? 0.76 : 1.3;
        this.addShake(evt.grow ? 6 : 3);
        soundEngine.playSizeMorph(Boolean(evt.grow), false);
        this.spawnShockwave(cxNow, cyNow, evt.color, evt.grow ? 72 : 44);
        this.spawnParticles(cxNow, cyNow, evt.color, 14, 155, 'spark');
        this.spawnTag(cxNow, this.py - 18, evt.textBn, evt.color);
        this.showTaunt(evt.textBn, 2.0);
      } else if (evt.kind === 'size_restored') {
        soundEngine.playSizeMorph(false, false);
        this.spawnParticles(cxNow, cyNow, evt.color, 8, 90, 'spark');
        this.spawnTag(cxNow, this.py - 14, evt.textBn, evt.color);
      } else if (evt.kind === 'physics_prank_start' || evt.kind === 'fake_recovery_ambush') {
        this.totalTrolls += 1;
        if (evt.isSlowMo) {
          soundEngine.playSlowMo(true);
        } else if (evt.prankId === 'sticky_ground') {
          soundEngine.playExtremePrank('sticky');
        } else if (evt.prankId === 'speed_burst') {
          soundEngine.playExtremePrank('turbo');
        } else {
          soundEngine.playExtremePrank('chaos');
        }
        this.addShake(4);
        this.spawnShockwave(cxNow, cyNow, evt.color, 54);
        this.spawnParticles(cxNow, cyNow, evt.color, 10, 130, 'spark');
        this.spawnTag(cxNow, this.py - 18, evt.textBn, evt.color);
        this.showTaunt(evt.textBn, 2.1);
      } else if (evt.kind === 'fake_recovery_start') {
        soundEngine.playExtremePrank('fake');
        this.spawnTag(cxNow, this.py - 16, evt.textBn, evt.color);
      } else if (evt.kind === 'physics_prank_end' && evt.isSlowMo) {
        soundEngine.playSlowMo(false);
        this.spawnTag(cxNow, this.py - 14, evt.textBn, evt.color);
      } else if (evt.kind === 'illusion_transition_flash') {
        this.totalTrolls += 1;
        this.levelTransitionAlpha = 0.68;
        this.chromaticTimer = 0.34;
        this.addShake(7);
        soundEngine.playGlitchTransition();
        this.spawnTag(cxNow, this.py - 20, evt.textBn, evt.color);
        this.showTaunt(evt.textBn, 2.2);
      }
    }

    // Slow-motion smooth time scaling
    this.activeTimeScale += (this.extremeState.timeScale - this.activeTimeScale) * Math.min(1, dt * 10);

    // Fixed-Timestep 120Hz Physics Accumulator (deterministic across 60Hz/90Hz/120Hz devices)
    this.physicsAccumulator = Math.min(0.1, this.physicsAccumulator + dt * this.activeTimeScale);
    while (this.physicsAccumulator >= FIXED_PHYSICS_DT) {
      this.physicsAccumulator -= FIXED_PHYSICS_DT;
      this.stepSimulationFixed(FIXED_PHYSICS_DT, visWindow);
      if (this.frozenForDeath || this.victoryPoseActive || this.paused) {
        this.physicsAccumulator = 0;
        break;
      }
    }

    if (this.frozenForDeath || this.victoryPoseActive || this.paused) {
      return;
    }

    // Update Dedicated Optical Illusion Engine (visual-only layer, zero collision side-effects!)
    const illUpdate = this.illusionEngine.update({
      time: this.elapsedTime,
      dt,
      camX: this.camX,
      playerX: this.px + this.pw / 2,
      playerY: this.py + this.ph / 2,
      platforms: this.platforms,
      graphics: this.graphics,
      screenShakeEnabled: this.screenShakeEnabled,
      reducedMotion: this.prefersReducedMotion,
    });
    if (illUpdate.falseExitDissolvedNow) {
      const fe = illUpdate.falseExitDissolvedNow;
      this.totalTrolls += 1;
      soundEngine.playIllusionReveal();
      this.spawnShockwave(fe.x + fe.w / 2, fe.y + fe.h / 2, '#38bdf8', 54);
      this.spawnParticles(fe.x + fe.w / 2, fe.y + fe.h / 2, '#e879f9', 10, 120, 'spark');
      this.spawnTag(
        fe.x + fe.w / 2,
        fe.y - 12,
        fe.isFakeFinishRibbon ? 'ভুয়া ফিনিশ লাইন! 😂' : 'নকল দরজা! ধোঁকা 😂',
        '#38bdf8'
      );
    }

    // Smooth 2D World Camera Tracking with lookahead & size adaptation
    const giantCamBias = this.charScale > 1.3 ? (this.charScale - 1) * 14 : 0;
    const targetCamX = clamp(
      this.px + this.pw / 2 - VIEWPORT_WIDTH * 0.42 + this.facing * 45,
      0,
      Math.max(0, this.worldWidth - VIEWPORT_WIDTH)
    );
    const targetCamY = clamp(
      this.py + this.ph / 2 - VIEWPORT_HEIGHT * 0.56 - giantCamBias,
      0,
      Math.max(0, this.worldHeight - VIEWPORT_HEIGHT)
    );
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6.8);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6.0);

    // Squash & stretch recovery
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 14);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 14);

    // Scarf physics chain update (scales cleanly with charScale)
    if (this.scarfPoints.length > 0) {
      this.scarfPoints[0].x = this.px + this.pw / 2 - this.facing * 4 * this.charScale;
      this.scarfPoints[0].y =
        this.gravityScale > 0
          ? this.py + 10 * this.charScale
          : this.py + this.ph - 10 * this.charScale;
      for (let i = 1; i < this.scarfPoints.length; i++) {
        const prev = this.scarfPoints[i - 1];
        const curr = this.scarfPoints[i];
        const targetX = prev.x - this.facing * 5.5 * this.charScale;
        const targetY = prev.y + Math.sin(this.elapsedTime * 10 + i) * 1.4 * this.charScale;
        curr.x += (targetX - curr.x) * Math.min(1, dt * 18);
        curr.y += (targetY - curr.y) * Math.min(1, dt * 18);
      }
    }

    // Trail update
    this.trail.push({ x: this.px + this.pw / 2, y: this.py + this.ph / 2 });
    if (this.trail.length > 9) this.trail.shift();

    // Run World Integrity Monitor check on active viewport terrain
    this.integrityMonitor.verifyActiveViewportPlatforms({
      elapsedSec: this.elapsedTime,
      camX: this.camX,
      camY: this.camY,
      viewportWidth: VIEWPORT_WIDTH,
      viewportHeight: VIEWPORT_HEIGHT,
      playerX: this.px,
      playerY: this.py,
      runtimePlatforms: this.platforms,
      authoritativeSource: this.authoritativePlatforms,
      createRuntimePlatform: this.buildRuntimePlatform,
    });

    if (this.elapsedTime - this.lastHudPush > 0.12) {
      this.pushHud(false);
    }
  }

  private handleTrapEvolutionEvents(events: TrapEvolutionEvent[]): void {
    for (const evt of events) {
      if (evt.kind === 'phantom_vanish') {
        this.totalTrolls += 1;
        soundEngine.playPhantomVanish(false);
        this.spawnShockwave(evt.x, evt.y, evt.color, 44);
        this.spawnParticles(evt.x, evt.y, evt.color, 10, 120, 'smoke');
        this.spawnTag(evt.x, evt.y - 12, evt.textBn, evt.color);
      } else if (evt.kind === 'phantom_reappear') {
        soundEngine.playPhantomVanish(true);
        this.spawnParticles(evt.x, evt.y, evt.color, 6, 80, 'spark');
      } else if (evt.kind === 'mimic_trigger') {
        this.totalTrolls += 1;
        soundEngine.playMimicSnap();
        this.addShake(4);
        this.spawnShockwave(evt.x, evt.y, evt.color, 46);
        this.spawnParticles(evt.x, evt.y, evt.color, 10, 130, 'spark');
        this.spawnTag(evt.x, evt.y - 14, evt.textBn, evt.color);
      } else if (evt.kind === 'shadow_lock') {
        soundEngine.playTrapActivate();
        this.spawnTag(evt.x, evt.y - 26, evt.textBn, evt.color);
      } else if (evt.kind === 'shadow_strike') {
        this.totalTrolls += 1;
        soundEngine.playShadowStrike();
        this.addShake(7);
        this.spawnShockwave(evt.x, evt.y, evt.color, 64);
        this.spawnParticles(evt.x, evt.y, '#a855f7', 16, 175, 'spark');
      } else if (evt.kind === 'teleport_warp') {
        this.totalTrolls += 1;
        soundEngine.playTeleport();
        this.chromaticTimer = 0.24;
        this.addShake(5);
        this.spawnShockwave(evt.x, evt.y, evt.color, 54);
        if (evt.destX !== undefined && evt.destY !== undefined) {
          this.spawnShockwave(evt.destX + 12, evt.destY + 16, '#a855f7', 54);
          this.spawnParticles(evt.destX + 12, evt.destY + 16, evt.color, 14, 145, 'spark');
          this.spawnTag(evt.destX + 12, evt.destY - 16, evt.textBn, evt.color);
        }
      } else if (evt.kind === 'fake_exit_ambush') {
        this.totalTrolls += 1;
        soundEngine.playFakeExitAmbush();
        this.chromaticTimer = 0.36;
        this.addShake(8);
        this.spawnShockwave(evt.x, evt.y + 20, '#ff2e4c', 82);
        this.spawnParticles(evt.x, evt.y + 20, '#ff2e4c', 18, 190, 'spark');
        this.spawnTag(evt.x, evt.y - 16, evt.textBn, '#ff2e4c');
        this.showTaunt('ওটা আসল দরজা ছিল না! সাবধানে!', 2.3);
      } else if (evt.kind === 'clone_shatter') {
        this.totalTrolls += 1;
        soundEngine.playCloneShatter();
        this.spawnParticles(evt.x, evt.y, evt.color, 12, 135, 'spark');
        this.spawnTag(evt.x, evt.y - 12, evt.textBn, evt.color);
      } else if (evt.kind === 'gravity_switch_flip') {
        this.totalTrolls += 1;
        soundEngine.playGravityField('invert');
        this.spawnShockwave(evt.x, evt.y, evt.color, 58);
        this.spawnTag(evt.x, evt.y - 18, evt.textBn, evt.color);
      } else if (evt.kind === 'gravity_switch_end') {
        soundEngine.playGravityField('normal');
      } else if (evt.kind === 'morph_wall_shift') {
        soundEngine.playMorphWallShift();
      } else if (evt.kind === 'delayed_collapse_crack') {
        soundEngine.playPlatformCreak();
        this.spawnParticles(evt.x, evt.y, '#f59e0b', 6, 75, 'debris');
        this.spawnTag(evt.x, evt.y - 12, evt.textBn, evt.color);
      } else if (evt.kind === 'delayed_collapse_break') {
        this.totalTrolls += 1;
        soundEngine.playFloorBreak();
        this.addShake(5);
        this.spawnShockwave(evt.x, evt.y, '#ff2e4c', 52);
        this.spawnParticles(evt.x, evt.y, '#9a4c2a', 14, 165, 'debris');
      } else if (evt.kind === 'delayed_collapse_reform') {
        this.spawnParticles(evt.x, evt.y, '#22d3ee', 8, 95, 'spark');
      }
    }
  }

  private stepSimulationFixed(dt: number, visWindow: WorldVisibilityWindow): void {
    const evoEvents: TrapEvolutionEvent[] = [];
    const playerCxInit = this.px + this.pw / 2;
    const playerCyInit = this.py + this.ph / 2;

    // Update platforms in active chunks (never unload essential terrain)
    for (const plat of this.platforms) {
      if (plat.revealFlash > 0) {
        plat.revealFlash = Math.max(0, plat.revealFlash - dt);
      }
      if (plat.teleportFlash > 0) {
        plat.teleportFlash = Math.max(0, plat.teleportFlash - dt);
      }
      if (plat.broken && plat.kind !== 'delayed_collapse') continue;
      if (
        !this.visibilityManager.isEntityInActiveWindow(
          plat.chunkMin,
          plat.chunkMax,
          visWindow,
          Boolean(plat.essential)
        )
      ) {
        continue;
      }

      const aiNode = devilBrain.getTrapNode(plat.id);
      if (aiNode) {
        plat.aiState = aiNode.state;
      }
      const aiSpeedMult = clamp(aiNode?.speedMultiplier ?? 1, 0.85, 1.25);

      const playerStandingHere = this.onGround && this.standingPlatform === plat;
      const offsetNorm = clamp(
        (this.px + this.pw / 2 - (plat.x + plat.w / 2)) / Math.max(12, plat.w * 0.5),
        -1,
        1
      );
      const physEvt = stepPlatformPhysics(plat.physics, playerStandingHere, offsetNorm, dt);
      if (physEvt.didTriggerMove) {
        soundEngine.playPlatformCreak();
        this.spawnTag(plat.x + plat.w / 2, plat.y - 14, 'এখন নড়ছে!', '#a855f7');
      }
      if (physEvt.didTimedShift) {
        soundEngine.playPlatformCreak();
        this.spawnTag(plat.x + plat.w / 2, plat.y - 14, 'সরে যাচ্ছে!', '#f59e0b');
      }

      this.trapEvolution.stepEvolvedPlatform(
        plat,
        playerStandingHere,
        playerCxInit,
        playerCyInit,
        dt,
        evoEvents
      );
      if (plat.broken) continue;

      if (plat.physics.physicsVariant === 'timed_shift' && plat.physics.timedShiftStarted) {
        const prevY = plat.y;
        plat.y = plat.origY + Math.sin((plat.physics.timedShiftTimer - 0.65) * 3.4) * 10;
        plat.vy = clamp((plat.y - prevY) / Math.max(dt, 0.001), -240, 240);
      }

      if (plat.kind === 'moving' && plat.active) {
        const waitingDelay =
          plat.physics.physicsVariant === 'delayed_move' && plat.physics.moveDelayRemaining > 0;
        if (waitingDelay) {
          plat.vx = 0;
          plat.vy = 0;
        } else {
          const prevX = plat.x;
          const prevY = plat.y;
          const spd = (plat.speed ?? 1.2) * aiSpeedMult;
          plat.phase += dt * spd;
          const t = (Math.sin(plat.phase - Math.PI / 2) + 1) * 0.5;
          plat.x = plat.origX + (plat.dx ?? 0) * t;
          plat.y = plat.origY + (plat.dy ?? 0) * t;
          plat.vx = clamp((plat.x - prevX) / Math.max(dt, 0.001), -480, 480);
          plat.vy = clamp((plat.y - prevY) / Math.max(dt, 0.001), -480, 480);

          if (
            (plat.reverseOnMid || plat.reversePattern) &&
            !plat.reversedMid &&
            Math.abs(t - 0.5) < 0.14
          ) {
            const nearOrOnThis =
              this.px + this.pw + 18 > plat.x &&
              this.px - 18 < plat.x + plat.w &&
              Math.abs(this.py + this.ph - plat.y) < (plat.reversePattern ? 42 : 6) &&
              (plat.reversePattern || this.onGround);
            if (nearOrOnThis) {
              plat.reversedMid = true;
              plat.phase += 1.65;
              devilBrain.notifyTrapTriggered(plat.id, this.elapsedTime);
              soundEngine.playTrapActivate();
              this.spawnShockwave(plat.x + plat.w / 2, plat.y, '#a855f7', 50);
              this.spawnTag(plat.x + plat.w / 2, plat.y - 16, 'হঠাৎ উল্টো!', '#a855f7');
            }
          } else if (plat.reversePattern && plat.reversedMid && (t < 0.06 || t > 0.94)) {
            plat.reversedMid = false;
          }
        }
      }

      if (plat.kind === 'rotating' && plat.active) {
        const prevX = plat.x;
        const prevY = plat.y;
        const spd = (plat.speed ?? 1.4) * aiSpeedMult;
        plat.phase += dt * spd;
        const pivotX = plat.pivotX ?? plat.origX;
        const pivotY = plat.pivotY ?? plat.origY;
        const rx = plat.orbitRadiusX ?? 62;
        const ry = plat.orbitRadiusY ?? 42;
        plat.x = pivotX + Math.cos(plat.phase) * rx - plat.w / 2;
        plat.y = pivotY + Math.sin(plat.phase) * ry - plat.h / 2;
        plat.vx = clamp((plat.x - prevX) / Math.max(dt, 0.001), -480, 480);
        plat.vy = clamp((plat.y - prevY) / Math.max(dt, 0.001), -480, 480);
      }

      if (plat.kind === 'teleport' && plat.active) {
        const interval = plat.teleportInterval ?? 2.4;
        plat.teleportTimer += dt;
        if (plat.teleportTimer >= interval) {
          plat.teleportTimer = 0;
          plat.atTeleportDest = !plat.atTeleportDest;
          const oldX = plat.x;
          const oldY = plat.y;
          plat.x = plat.atTeleportDest ? plat.origX + (plat.dx ?? 0) : plat.origX;
          plat.y = plat.atTeleportDest ? plat.origY + (plat.dy ?? 0) : plat.origY;
          plat.teleportFlash = 0.35;
          if (Math.abs(oldX - this.px) < 560) {
            soundEngine.playTeleport();
            this.spawnShockwave(oldX + plat.w / 2, oldY + plat.h / 2, '#e879f9', 42);
            this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#e879f9', 10, 110, 'spark');
          }
        }
      }

      if (plat.kind === 'temp_safe' && plat.active) {
        const activeDur = plat.activeDuration ?? 2.1;
        const offDur = plat.offDuration ?? 1.05;
        const cycle = activeDur + offDur;
        plat.phaseTimer = (plat.phaseTimer + dt * aiSpeedMult) % cycle;
        plat.isPhasedOut = plat.phaseTimer >= activeDur;
        plat.phaseFraction = plat.isPhasedOut ? 1 : plat.phaseTimer / activeDur;
      }

      if ((plat.kind === 'crumble' || plat.kind === 'hidden_hole') && plat.crumbling) {
        plat.crumbleTimer -= dt;
        if (plat.crumbleTimer <= 0) {
          plat.broken = true;
          this.addShake(plat.kind === 'hidden_hole' ? 7 : 5);
          this.spawnShockwave(
            plat.x + plat.w / 2,
            plat.y + plat.h / 2,
            plat.kind === 'hidden_hole' ? '#ff2e4c' : '#f97316',
            52
          );
          this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#9a4c2a', 16, 175, 'debris');
          this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#f97316', 10, 120, 'smoke');
          soundEngine.playFloorBreak();
        }
      }

      if (plat.kind === 'falling_trap') {
        if (!plat.falling) {
          const playerUnder =
            this.px + this.pw > plat.x - 10 &&
            this.px < plat.x + plat.w + 10 &&
            this.py > plat.y &&
            this.py - plat.y < 320;
          if (playerUnder && !this.buttons.some((b) => b.targetId === plat.id)) {
            plat.falling = true;
            plat.revealed = true;
            plat.revealFlash = 0.28;
            soundEngine.playTrapActivate();
            this.addShake(4);
            this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h, '#ff2e4c', 8, 95, 'spark');
            this.spawnTag(plat.x + plat.w / 2, plat.y + 20, 'সাবধান!', '#ff2e4c');
          }
        } else {
          plat.fallVy += 920 * dt;
          plat.y += plat.fallVy * dt;
          if (plat.y > this.worldHeight + 120) {
            plat.broken = true;
            plat.active = false;
            plat.falling = false;
            plat.fallVy = 0;
          } else if (this.aabb(this.px, this.py, this.pw, this.ph, plat.x, plat.y, plat.w, plat.h)) {
            this.triggerDeath('falling_trap', true, plat.id, plat.kind);
            return;
          }
        }
      }

      if (plat.kind === 'invisible_safe') {
        const dist = Math.hypot(
          this.px + this.pw / 2 - (plat.x + plat.w / 2),
          this.py + this.ph / 2 - (plat.y + plat.h / 2)
        );
        plat.shimmerAlpha = dist < 175 ? Math.max(0.18, (1 - dist / 175) * 0.62) : 0.06;
      }
    }

    // Check gravity zones (authoritative zones override gravity_flip / switch pranks cleanly)
    const evoGrav = this.trapEvolution.getActiveGravityOverride();
    let activeGrav: number = evoGrav < 0 ? -1 : this.extremeState.gravitySign;
    let activeVariant: 'normal' | 'invert' | 'low_gravity' | 'high_gravity' | 'gravity_illusion' =
      activeGrav < 0 ? 'invert' : 'normal';
    let inZone = false;
    const pcx = this.px + this.pw / 2;
    const pcy = this.py + this.ph / 2;
    for (const gz of this.gravityZones) {
      if (pcx >= gz.x && pcx <= gz.x + gz.w && pcy >= gz.y && pcy <= gz.y + gz.h) {
        inZone = true;
        activeGrav = gz.gravityScale;
        activeVariant =
          gz.variant ??
          (gz.gravityScale < 0
            ? 'invert'
            : gz.gravityScale < 0.85
              ? 'low_gravity'
              : gz.gravityScale > 1.15
                ? 'high_gravity'
                : 'gravity_illusion');
      }
    }
    this.hasActiveGravityZone = inZone;
    if (activeGrav !== this.gravityScale || activeVariant !== this.activeGravityVariant) {
      this.gravityScale = activeGrav;
      this.activeGravityVariant = activeVariant;
      soundEngine.playGravityField(activeVariant);
      const tagCol =
        activeVariant === 'low_gravity'
          ? '#38bdf8'
          : activeVariant === 'high_gravity'
            ? '#f97316'
            : activeVariant === 'gravity_illusion'
              ? '#c084fc'
              : '#22ff88';
      const tagText =
        activeVariant === 'low_gravity'
          ? 'হালকা গ্রেভিটি!'
          : activeVariant === 'high_gravity'
            ? 'ভারী গ্রেভিটি!'
            : activeVariant === 'gravity_illusion'
              ? 'গ্রেভিটি ভ্রম!'
              : activeGrav < 0
                ? 'গ্রেভিটি উল্টেছে!'
                : 'স্বাভাবিক!';
      this.spawnShockwave(pcx, pcy, tagCol, 52);
      this.spawnTag(pcx, pcy - 18, tagText, tagCol);
      this.pushHud(true);
    }

    // Delayed Fake-Landing prank resolution (fires 160ms after appearing to land normally!)
    if (this.fakeLandingTimer > 0) {
      this.fakeLandingTimer -= dt;
      if (this.fakeLandingTimer <= 0) {
        this.fakeLandingTimer = 0;
        const fakeEvents: import('./extremePrankManager').ExtremePrankEvent[] = [];
        const outcome = this.prankManager.consumeFakeLandingTrigger(fakeEvents);
        if (outcome) {
          this.totalTrolls += 1;
          soundEngine.playExtremePrank('fake');
          if (outcome === 'bounce') {
            this.pvy = -420 * (this.gravityScale >= 0 ? 1 : -1);
            this.onGround = false;
            this.scaleX = 0.72;
            this.scaleY = 1.32;
          } else if (outcome === 'slip') {
            this.pvx += this.facing * 245;
          } else {
            this.pvy = -195 * (this.gravityScale >= 0 ? 1 : -1);
            this.onGround = false;
          }
          this.addShake(5);
          this.spawnShockwave(pcx, this.py + this.ph, '#e879f9', 50);
          this.spawnTag(pcx, this.py - 18, fakeEvents[0]?.textBn ?? 'নকল ল্যান্ডিং! 😂', '#e879f9');
        }
      }
    }

    // Input processing (keyboard + virtual joystick)
    const keyAxis = (this.keysHeld.right ? 1 : 0) - (this.keysHeld.left ? 1 : 0);
    const touchBtnAxis = (this.touchHeld.right ? 1 : 0) - (this.touchHeld.left ? 1 : 0);
    const rawAxis =
      keyAxis !== 0 ? keyAxis : Math.abs(this.touchAxisX) > 0.01 ? this.touchAxisX : touchBtnAxis;
    const moveAxis = this.controlsReversed ? -rawAxis : rawAxis;
    const moveDir = Math.abs(moveAxis) > 0.05 ? Math.sign(moveAxis) : 0;

    const onSlippery =
      Boolean(this.onGround && this.standingPlatform?.physics.physicsVariant === 'slippery') ||
      (this.onGround && this.extremeState.slipperyGround);
    const onSticky = this.onGround && this.extremeState.stickyGround;
    const tiltAngle = this.onGround ? (this.standingPlatform?.physics.tiltAngle ?? 0) : 0;
    this.pvx = computePlayerHorizontalVelocity({
      pvx: this.pvx,
      moveAxis,
      onGround: this.onGround,
      slippery: onSlippery,
      sticky: onSticky,
      speedMult: this.extremeState.speedMult,
      airControlMode: this.extremeState.airControlMode,
      tiltAngle,
      envWindX: this.envWindX,
      dt,
    });

    if (onSlippery && moveDir !== 0 && Math.abs(this.pvx) > 95 && Math.sign(this.pvx) !== moveDir && this.iceSfxCooldown <= 0) {
      soundEngine.playIceSlip();
      this.iceSfxCooldown = 0.25;
      this.spawnParticles(this.px + this.pw / 2, this.py + this.ph, '#bae6fd', 4, 65, 'spark');
    } else if (onSticky && moveDir !== 0 && Math.random() < 0.06 && this.particles.length < 130) {
      this.spawnParticles(this.px + this.pw / 2, this.py + this.ph, '#f59e0b', 1, 30, 'smoke');
    } else if (this.extremeState.speedMult > 1.2 && this.onGround && Math.abs(this.pvx) > 310 && Math.random() < 0.14 && this.particles.length < 130) {
      this.spawnParticles(this.px + this.pw / 2, this.py + this.ph - 2, '#22d3ee', 1, 75, 'spark');
    }

    if (moveDir !== 0) {
      this.facing = moveDir > 0 ? 1 : -1;
      if (this.onGround) {
        this.runCycle += dt * (Math.abs(this.pvx) / MOVE_SPEED);
        if (Math.abs(this.pvx) > MOVE_SPEED * 0.86) {
          this.sprintReactTimer += dt;
          if (this.sprintReactTimer > 1.45) {
            this.sprintReactTimer = 0;
            soundEngine.reactGameplayAction('running');
          }
        } else {
          this.sprintReactTimer = Math.max(0, this.sprintReactTimer - dt * 2);
        }
      } else {
        this.sprintReactTimer = 0;
      }
    } else {
      this.sprintReactTimer = 0;
    }

    // Jump buffering & coyote time
    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpJustPressed) {
      this.jumpBufferTimer = JUMP_BUFFER;
      this.jumpJustPressed = false;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const gravSign = this.gravityScale >= 0 ? 1 : -1;
    const gravJumpScale = Math.abs(this.gravityScale) < 0.8 ? 0.86 : Math.abs(this.gravityScale) > 1.25 ? 1.12 : 1.0;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      const totalJumpScale = gravJumpScale * this.extremeState.jumpMult;
      this.pvy = -JUMP_VEL * totalJumpScale * gravSign;
      // Moving platform momentum carry on jump-off
      if (this.carriedPlatformLast) {
        this.pvx += clamp(this.carriedPlatformLast.vx * 0.24, -65, 65);
      }
      this.onGround = false;
      this.standingPlatform = null;
      this.carriedPlatformLast = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.scaleX = 0.78;
      this.scaleY = 1.24;
      this.jumpCountThisAttempt += 1;
      soundEngine.playJump();
      if (this.jumpCountThisAttempt === 1 || this.jumpCountThisAttempt % 5 === 0) {
        soundEngine.reactGameplayAction('jumping');
      }
      devilBrain.recordJump(this.px, this.levelTime);

      // Notify ExtremePrankManager so size morphs can fire unexpectedly mid-jump!
      const jumpMorphEvents: import('./extremePrankManager').ExtremePrankEvent[] = [];
      this.prankManager.notifyPlayerJump(jumpMorphEvents, {
        headroomFactor: this.computeHeadroomScale(),
      });
      for (const je of jumpMorphEvents) {
        if (je.kind === 'size_telegraph_start') {
          soundEngine.playSizeMorph(Boolean(je.grow), true);
          this.spawnTag(pcx, this.py - 14, je.textBn, je.color);
        }
      }

      this.spawnParticles(
        this.px + this.pw / 2,
        this.gravityScale > 0 ? this.py + this.ph : this.py,
        '#a855f7',
        6,
        85,
        'smoke'
      );

      this.jumpLocationsX.push(this.px);
      if (this.jumpLocationsX.length > 4) this.jumpLocationsX.shift();
      if (this.jumpLocationsX.length >= 3) {
        const recent = this.jumpLocationsX.slice(-3);
        const span = Math.max(...recent) - Math.min(...recent);
        if (span < 42) {
          this.onRepeatedJumpPrank();
          this.jumpLocationsX = [];
        }
      }
    }

    if (this.jumpReleased) {
      if ((this.gravityScale > 0 && this.pvy < -160) || (this.gravityScale < 0 && this.pvy > 160)) {
        this.pvy *= 0.54;
      }
      this.jumpReleased = false;
    }

    // Idle prank detector
    if (this.onGround && Math.abs(this.pvx) < 5) {
      this.idleTimer += dt;
      const idleThreshold = this.currentLevel.idlePrankEnabled ? 2.6 : 6.0;
      if (this.idleTimer > idleThreshold && !this.idleWarned) {
        this.idleWarned = true;
        const taunt = trollDeck.getIdleTaunt(this.playerName);
        this.showTaunt(taunt, 2.5);
        soundEngine.playTrapActivate();
        this.idleAnvil = { x: this.px - 4, y: this.camY - 40, vy: 0, active: true };
        this.totalTrolls += 1;
      }
    } else {
      this.idleTimer = 0;
    }

    if (this.idleAnvil?.active) {
      this.idleAnvil.vy += 1100 * dt;
      this.idleAnvil.y += this.idleAnvil.vy * dt;
      if (this.aabb(this.px, this.py, this.pw, this.ph, this.idleAnvil.x, this.idleAnvil.y, 32, 26)) {
        this.triggerDeath('idle_anvil', true, 'idle_anvil', 'idle_anvil');
        return;
      }
      if (this.idleAnvil.y > this.worldHeight + 40) {
        this.idleAnvil.active = false;
      }
    }

    // Apply variable jump gravity & integrate position cleanly
    const jumpHeld = this.keysHeld.jump || this.touchHeld.jump;
    this.pvy = computeVariableGravityStep(this.pvy, this.gravityScale, jumpHeld, dt);

    const isSteepFalling =
      !this.onGround &&
      ((this.gravityScale > 0 && this.pvy > 480) || (this.gravityScale < 0 && this.pvy < -480));
    if (isSteepFalling) {
      this.fallReactTimer += dt;
      if (this.fallReactTimer > 0.36) {
        this.fallReactTimer = 0;
        soundEngine.reactGameplayAction('falling');
      }
    } else {
      this.fallReactTimer = 0;
    }

    // Horizontal movement & seam-safe active-chunk collision
    this.px += this.pvx * dt;
    if (this.px < 0) this.px = 0;
    if (this.px + this.pw > this.worldWidth) this.px = this.worldWidth - this.pw;

    for (const plat of this.platforms) {
      if (
        !this.visibilityManager.isEntityInActiveWindow(
          plat.chunkMin,
          plat.chunkMax,
          visWindow,
          Boolean(plat.essential)
        )
      ) {
        continue;
      }
      if (
        plat.broken ||
        !plat.active ||
        plat.isPhasedOut ||
        plat.kind === 'fake_solid' ||
        plat.kind === 'falling_trap'
      ) {
        continue;
      }
      if (plat.kind === 'invisible_block' && !plat.revealed) continue;
      if (this.aabb(this.px, this.py, this.pw, this.ph, plat.x, plat.y, plat.w, plat.h)) {
        // Prevent catching on flat floor/ceiling seams between flush adjacent platforms
        const overlapY = Math.min(this.py + this.ph, plat.y + plat.h) - Math.max(this.py, plat.y);
        const onTopEdge = Math.abs(this.py + this.ph - plat.y) <= 5.5;
        const onBotEdge = Math.abs(this.py - (plat.y + plat.h)) <= 5.5;
        if (overlapY <= 5.5 || onTopEdge || onBotEdge) {
          continue;
        }
        if (this.pvx > 0) {
          this.px = plat.x - this.pw;
          this.pvx = 0;
        } else if (this.pvx < 0) {
          this.px = plat.x + plat.w;
          this.pvx = 0;
        }
      }
    }

    // Swept vertical movement & active-chunk collision
    const wasOnGround = this.onGround;
    const prevPy = this.py;
    const totalDy = this.pvy * dt;
    const subSteps = Math.max(1, Math.min(4, Math.ceil(Math.abs(totalDy) / 10)));
    const stepDy = totalDy / subSteps;

    this.onGround = false;
    this.standingPlatform = null;
    let carriedPlatform: RuntimePlatform | null = null;

    for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
      const stepStartPy = this.py;
      this.py += stepDy;

      for (const plat of this.platforms) {
        if (
          !this.visibilityManager.isEntityInActiveWindow(
            plat.chunkMin,
            plat.chunkMax,
            visWindow,
            Boolean(plat.essential)
          )
        ) {
          continue;
        }
        if (plat.broken || !plat.active || plat.isPhasedOut || plat.kind === 'falling_trap') continue;
        if (plat.kind === 'invisible_block' && plat.appearOnTriggerId && !plat.revealed) continue;
        if (!this.aabb(this.px, this.py, this.pw, this.ph, plat.x, plat.y, plat.w, plat.h)) continue;

        if (plat.kind === 'fake_solid') {
          plat.broken = true;
          this.chromaticTimer = 0.18;
          this.addShake(5);
          this.spawnShockwave(plat.x + plat.w / 2, plat.y + plat.h / 2, '#a855f7', 58);
          this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#9d4edd', 16, 165, 'debris');
          this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#e879f9', 8, 100, 'smoke');
          this.spawnTag(plat.x + plat.w / 2, plat.y - 12, 'ধোঁকা!', '#e879f9');
          soundEngine.playFloorBreak();
          this.totalTrolls += 1;
          continue;
        }

        if (plat.kind === 'invisible_block' && !plat.revealed) {
          plat.revealed = true;
          plat.revealFlash = 0.35;
          this.totalTrolls += 1;
          this.surpriseTimer = 0.65;
          this.addShake(5);
          soundEngine.playWallSlam();
          this.spawnShockwave(plat.x + plat.w / 2, plat.y + plat.h / 2, '#ff2e4c', 48);
          this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#ff2e4c', 12, 130, 'spark');
          this.spawnTag(plat.x + plat.w / 2, plat.y - 12, 'ঠাস!', '#ff2e4c');
        }

        if (plat.kind === 'invisible_safe' && !plat.revealed) {
          plat.revealed = true;
          plat.revealFlash = 0.25;
          this.spawnParticles(plat.x + plat.w / 2, plat.y, '#22ff88', 8, 70, 'spark');
        }

        const platMoveSlack = Math.abs(plat.vy) * dt + 8;
        const enteredFromTop = stepStartPy + this.ph <= plat.y + platMoveSlack;
        const enteredFromBottom = stepStartPy >= plat.y + plat.h - platMoveSlack;

        if (this.pvy >= 0 && (enteredFromTop || !enteredFromBottom)) {
          if (!enteredFromTop && this.py + this.ph - plat.y > 14) {
            continue;
          }
          this.py = plat.y - this.ph;

          // Bouncy spring surface launch (authored bouncy, elastic_floor trap, or global bounce_floor prank!)
          const isBouncyNow =
            this.gravityScale > 0 &&
            (plat.kind === 'elastic_floor' ||
              plat.physics.physicsVariant === 'bouncy' ||
              (this.extremeState.bounceFloor && plat.kind === 'solid'));
          if (isBouncyNow && !this.extremeState.fakeLandingArmed) {
            const bFactor = plat.bounceFactor ?? (plat.kind === 'elastic_floor' ? 1.32 : 1.18);
            this.pvy = -JUMP_VEL * bFactor * this.extremeState.jumpMult;
            this.onGround = false;
            plat.physics.bounceAnimTimer = 0.28;
            this.scaleX = 0.72;
            this.scaleY = 1.32;
            soundEngine.playBouncePad();
            soundEngine.reactGameplayAction('jumping');
            this.spawnShockwave(this.px + this.pw / 2, plat.y, '#facc15', 46);
            this.spawnParticles(this.px + this.pw / 2, plat.y, '#10b981', 9, 125, 'spark');
            this.spawnTag(
              plat.x + plat.w / 2,
              plat.y - 14,
              plat.kind === 'elastic_floor' ? 'ইলাস্টিক স্প্রিং!' : 'বাউন্স!',
              '#facc15'
            );
            break;
          }

          this.pvy = 0;
          if (this.gravityScale > 0) {
            this.onGround = true;
            this.standingPlatform = plat;
            if (!wasOnGround) {
              this.scaleX = 1.24;
              this.scaleY = 0.78;
              this.landAnimTimer = 0.13;
              if (this.extremeState.fakeLandingArmed && plat.kind === 'solid' && this.fakeLandingTimer <= 0) {
                this.fakeLandingTimer = 0.16;
              }
              if (plat.physics.physicsVariant === 'bending') {
                plat.physics.bendVel = Math.max(plat.physics.bendVel, 85);
                soundEngine.playPlatformCreak();
              } else {
                soundEngine.playLand();
              }
              devilBrain.recordLanding(this.px, plat.x + plat.w / 2, plat.w);
              this.spawnParticles(this.px + this.pw / 2, this.py + this.ph, '#a1a1aa', 5, 60, 'smoke');
            }
            if (
              plat.kind === 'moving' ||
              plat.kind === 'rotating' ||
              plat.kind === 'mimic_platform' ||
              plat.kind === 'morphing_wall'
            ) {
              carriedPlatform = plat;
              this.carriedPlatformLast = plat;
            } else {
              this.carriedPlatformLast = null;
            }
            if (plat.kind === 'solid' && !plat.crumbling) {
              this.lastSafeGroundedPos = { x: this.px, y: this.py };
            }
            if (plat.kind === 'crumble' && !plat.crumbling) {
              plat.crumbling = true;
              plat.revealed = true;
              plat.revealFlash = 0.22;
              if (plat.disguised) {
                soundEngine.playFloorBreak();
                this.addShake(3);
                this.spawnParticles(plat.x + plat.w / 2, plat.y, '#f97316', 8, 95, 'debris');
              }
              this.spawnTag(plat.x + plat.w / 2, plat.y - 12, 'ভাঙছে!', '#f97316');
            }
            if (plat.kind === 'hidden_hole' && !plat.crumbling) {
              plat.crumbling = true;
              plat.revealed = true;
              plat.revealFlash = 0.3;
              this.totalTrolls += 1;
              soundEngine.playFloorBreak();
              this.addShake(4);
              this.spawnParticles(plat.x + plat.w / 2, plat.y + 4, '#ff2e4c', 10, 110, 'debris');
              this.spawnTag(plat.x + plat.w / 2, plat.y - 14, 'গর্ত খুলেছে!', '#ff2e4c');
            }
          }
        } else if (this.pvy < 0 && (enteredFromBottom || prevPy >= plat.y + plat.h - platMoveSlack)) {
          this.py = plat.y + plat.h;
          this.pvy = 0;
          if (this.gravityScale < 0) {
            this.onGround = true;
            this.standingPlatform = plat;
            if (!wasOnGround) {
              this.scaleX = 1.24;
              this.scaleY = 0.78;
              this.landAnimTimer = 0.13;
              soundEngine.playLand();
            }
            if (plat.kind === 'moving' || plat.kind === 'rotating') {
              carriedPlatform = plat;
              this.carriedPlatformLast = plat;
            }
          }
        }
      }
    }

    if (!this.onGround && this.carriedPlatformLast) {
      const prevPlat = this.carriedPlatformLast;
      const movingVertically =
        !prevPlat.broken &&
        prevPlat.active &&
        !prevPlat.isPhasedOut &&
        (prevPlat.kind === 'moving' || prevPlat.kind === 'rotating');
      const gravSignHere = this.gravityScale >= 0 ? 1 : -1;
      const movingWithGravity = gravSignHere > 0 ? this.pvy >= 0 : this.pvy <= 0;
      if (
        movingVertically &&
        movingWithGravity &&
        this.px + this.pw > prevPlat.x + 1 &&
        this.px < prevPlat.x + prevPlat.w - 1
      ) {
        const gap =
          gravSignHere > 0
            ? prevPlat.y - (this.py + this.ph)
            : this.py - (prevPlat.y + prevPlat.h);
        const snapRange = Math.abs(prevPlat.vy * dt) + 10;
        if (gap >= -2 && gap <= snapRange) {
          this.py = gravSignHere > 0 ? prevPlat.y - this.ph : prevPlat.y + prevPlat.h;
          this.pvy = 0;
          this.onGround = true;
          this.standingPlatform = prevPlat;
          carriedPlatform = prevPlat;
        }
      }
    }
    if (!carriedPlatform) {
      this.carriedPlatformLast = null;
    }

    // Carry player smoothly with moving/rotating platform without wall clipping or sinking
    if (carriedPlatform) {
      this.px = clamp(
        this.px + clamp(carriedPlatform.vx * dt, -14, 14),
        0,
        this.worldWidth - this.pw
      );
      if (this.gravityScale > 0) {
        this.py = carriedPlatform.y - this.ph;
      } else {
        this.py = carriedPlatform.y + carriedPlatform.h;
      }
      // Re-clamp horizontal carry against any adjacent static solid wall
      for (const wall of this.platforms) {
        if (wall === carriedPlatform || wall.broken || !wall.active || wall.kind === 'fake_solid') continue;
        if (wall.kind === 'invisible_block' && !wall.revealed) continue;
        if (this.aabb(this.px, this.py, this.pw, this.ph, wall.x, wall.y, wall.w, wall.h)) {
          const overlapY = Math.min(this.py + this.ph, wall.y + wall.h) - Math.max(this.py, wall.y);
          if (overlapY > 6) {
            if (carriedPlatform.vx > 0) this.px = wall.x - this.pw;
            else if (carriedPlatform.vx < 0) this.px = wall.x + wall.w;
          }
        }
      }
    }

    // Update Dynamic Physics Objects & elastic player interactions
    if (this.physicsObjects.length > 0) {
      stepPhysicsObjects(this.physicsObjects, dt);
      for (const obj of this.physicsObjects) {
        const hit = resolvePlayerPhysicsObjectCollision(
          this.px,
          this.py,
          this.pw,
          this.ph,
          this.pvx,
          this.pvy,
          this.gravityScale,
          obj
        );
        if (hit && hit.bumped) {
          this.pvx = hit.reboundVx;
          this.pvy = hit.reboundVy;
          this.onGround = false;
          this.scaleX = 0.8;
          this.scaleY = 1.24;
          soundEngine.playPhysicsOrbBump();
          this.addShake(4);
          this.spawnShockwave(hit.hitX, hit.hitY, '#22ff88', 46);
          this.spawnParticles(hit.hitX, hit.hitY, '#e879f9', 8, 125, 'spark');
          this.spawnTag(hit.hitX, hit.hitY - 14, hit.tagText, '#facc15');
        }
      }
    }

    // Step global Extreme Trap Evolution mechanics (Shadow Trap, Teleport Trap, Fake Exit, Clone Decoys, Gravity Switch)
    const globalTrapRes = this.trapEvolution.stepGlobalTraps(
      dt,
      {
        x: this.px,
        y: this.py,
        w: this.pw,
        h: this.ph,
        vx: this.pvx,
        vy: this.pvy,
        facing: this.facing,
      },
      evoEvents
    );
    this.handleTrapEvolutionEvents(evoEvents);

    if (globalTrapRes.shadowKill) {
      this.triggerDeath('hidden_trap', true, 'shadow_trap', 'shadow_trap');
      return;
    }
    if (globalTrapRes.teleportTo) {
      this.px = clamp(globalTrapRes.teleportTo.x, 10, Math.max(10, this.worldWidth - this.pw - 10));
      this.py = clamp(globalTrapRes.teleportTo.y, 10, this.worldHeight - this.ph - 10);
      this.pvx *= 0.35;
      this.pvy = 0;
      this.onGround = false;
    }
    if (globalTrapRes.fakeExitAmbushTriggered) {
      // Escalate local hazards slightly on fake exit reveal for a thrilling surprise challenge
      for (const h of this.hazards) {
        if (h.kind === 'moving_spike' || h.kind === 'boss_sweeper') {
          h.moveSpeed = Math.min(270, (h.moveSpeed ?? 140) * 1.18);
        }
      }
    }

    // Track pre-death speed for evolution telemetry
    this.speedSampleSum += Math.abs(this.pvx);
    this.speedSampleCount += 1;

    // Pit / ceiling out-of-bounds death
    if (this.py > this.worldHeight + 45 || this.py < -80) {
      this.triggerDeath('pit', false, 'pit_fall', 'pit');
      return;
    }

    // Update trigger zones
    for (const tz of this.triggers) {
      if (this.triggeredZoneIds.has(tz.id)) continue;
      const inZone = this.aabb(this.px, this.py, this.pw, this.ph, tz.x, tz.y, tz.w, tz.h);
      const when = tz.triggerWhen ?? 'enter';

      let shouldFire = false;
      if (when === 'enter' || when === 'exit_approach') {
        shouldFire = inZone;
      } else if (when === 'jump_over') {
        shouldFire = inZone && !this.onGround;
      } else if (when === 'wait') {
        if (inZone && this.onGround && Math.abs(this.pvx) < 40) {
          const nextWait = (this.zoneWaitTimers.get(tz.id) ?? 0) + dt;
          this.zoneWaitTimers.set(tz.id, nextWait);
          if (nextWait >= (tz.waitSeconds ?? 1.0)) {
            shouldFire = true;
          }
        } else {
          this.zoneWaitTimers.set(tz.id, 0);
        }
      }

      if (shouldFire) {
        this.triggeredZoneIds.add(tz.id);
        if (tz.effect !== 'secret_found') {
          this.totalTrolls += 1;
        }
        this.activateTrapGroup(tz.id);

        if (tz.effect === 'reverse_controls') {
          this.controlsReversed = true;
          this.reverseTimer = tz.duration ?? 3.5;
          this.chromaticTimer = 0.22;
          soundEngine.playControlReverse();
          this.addShake(6);
          this.spawnShockwave(this.px + this.pw / 2, this.py + this.ph / 2, '#a855f7', 60);
          this.showTaunt(tz.message ?? 'কন্ট্রোল উল্টে গেছে!', 2.4);
        } else if (tz.effect === 'camera_zoom') {
          this.targetZoom = 1.24;
          this.cameraZoomTimer = tz.duration ?? 2.5;
          soundEngine.playTrapActivate();
          this.showTaunt(tz.message ?? 'জুম বিভ্রাট!', 2.0);
        } else if (tz.effect === 'jump_counter_trap') {
          this.showTaunt(tz.message ?? 'হিসাব করে লাফা!', 2.2);
        } else if (tz.effect === 'surprise_shift') {
          this.levelTransitionAlpha = 0.72;
          this.chromaticTimer = 0.38;
          this.addShake(8);
          soundEngine.playGlitchTransition();
          if (tz.message) {
            this.showTaunt(tz.message, 2.3);
          }
        } else if (tz.effect === 'env_shift') {
          this.envWindX = tz.envWindX ?? 110;
          this.envEventTimer = tz.duration ?? 3.2;
          this.envEventLabel = this.envWindX > 0 ? 'দক্ষিণা ঝড় →' : '← উল্টো ঝড়';
          this.envEventTint = 'rgba(56, 189, 248, 0.07)';
          soundEngine.playEnvShift();
          this.addShake(5);
          this.showTaunt(tz.message ?? 'হঠাৎ আবহাওয়া বদলে গেছে!', 2.3);
        } else if (tz.effect === 'secret_found') {
          this.secretsFound += 1;
          soundEngine.playSecretFound();
          this.spawnShockwave(this.px + this.pw / 2, this.py + this.ph / 2, '#facc15', 65);
          this.spawnParticles(this.px + this.pw / 2, this.py + this.ph / 2, '#facc15', 16, 150, 'spark');
          this.spawnTag(this.px + this.pw / 2, this.py - 20, 'গোপন পথ!', '#facc15');
          this.showTaunt(tz.message ?? 'গোপন পথ খুঁজে পেয়েছিস!', 2.4);
        } else if (tz.effect === 'activate_traps' && !tz.silent && tz.message) {
          this.showTaunt(tz.message, 2.1);
        }
        this.pushHud(true);
      }
    }

    // Update buttons
    for (const btn of this.buttons) {
      if (!btn.pressed && this.aabb(this.px, this.py, this.pw, this.ph, btn.x, btn.y, btn.w, btn.h)) {
        btn.pressed = true;
        this.activateTrapGroup(btn.id);
        if (btn.action === 'open_door') {
          const door = this.doors.find((d) => d.id === btn.targetId);
          if (door) door.isOpen = true;
          soundEngine.playCheckpoint(false);
          this.spawnShockwave(btn.x + btn.w / 2, btn.y, '#22ff88', 56);
          this.spawnTag(btn.x + btn.w / 2, btn.y - 14, 'দরজা খুলেছে!', '#22ff88');
        } else if (btn.action === 'drop_ceiling') {
          this.totalTrolls += 1;
          this.chromaticTimer = 0.2;
          const trap = this.platforms.find((p) => p.id === btn.targetId);
          if (trap) {
            trap.falling = true;
            trap.revealed = true;
            trap.revealFlash = 0.3;
          }
          soundEngine.playTrapActivate();
          this.addShake(8);
          this.spawnShockwave(btn.x + btn.w / 2, btn.y, '#ff2e4c', 64);
          this.spawnTag(btn.x + btn.w / 2, btn.y - 16, 'ভুল বোতাম! 😂', '#ff2e4c');
        }
      }
    }

    // Update checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.triggered && this.aabb(this.px, this.py, this.pw, this.ph, cp.x - 14, cp.y - 44, 28, 44)) {
        cp.triggered = true;
        if (cp.activatesTriggerId) {
          this.activateTrapGroup(cp.activatesTriggerId);
        }
        if (cp.isTroll) {
          this.totalTrolls += 1;
          this.surpriseTimer = 0.7;
          this.chromaticTimer = cp.surpriseShift ? 0.45 : 0.22;
          if (cp.surpriseShift) {
            this.levelTransitionAlpha = 0.85;
            soundEngine.playGlitchTransition();
            this.addShake(9);
            this.showTaunt('লেভেল চেঞ্জ... নাকি আরেকটা ফাঁদ?! 😈', 2.4);
          } else {
            soundEngine.playCheckpoint(true);
            this.addShake(6);
            this.showTaunt('সবুজ পতাকা দেখলেই বিশ্বাস করতে নেই!', 2.2);
          }
          this.spawnShockwave(cp.x, cp.y - 24, '#ff2e4c', 64);
          this.spawnTag(cp.x, cp.y - 52, cp.surpriseShift ? 'নকল ট্রানজিশন!' : 'নকল চেকপয়েন্ট!', '#ff2e4c');
          for (const h of this.hazards) {
            if (h.kind === 'falling_spike' && !h.activateOnTriggerId) {
              h.falling = true;
              h.activated = true;
              h.revealFlash = 0.35;
            }
          }
        } else {
          devilBrain.recordCheckpoint(true);
          this.activeSpawn = {
            x: clamp(cp.x - BASE_PLAYER_W / 2, 16, this.worldWidth - BASE_PLAYER_W - 16),
            y: cp.y - BASE_PLAYER_H - 2,
          };
          this.lastSafeGroundedPos = { ...this.activeSpawn };
          this.checkpointActive = true;
          soundEngine.playCheckpoint(false);
          this.spawnShockwave(cp.x, cp.y - 26, '#22ff88', 52);
          this.spawnParticles(cp.x, cp.y - 26, '#22ff88', 14, 120, 'spark');
          this.spawnTag(cp.x, cp.y - 52, 'চেকপয়েন্ট সেভ!', '#22ff88');
          this.pushHud(true);
        }
      }
    }

    // Update hazards in active chunks & check collisions (DEVIL BRAIN X.3)
    const pred = devilBrain.getPrediction();
    const playerJumpRising = !this.onGround && this.pvy < -70;
    const playerCxNow = this.px + this.pw / 2;

    for (const h of this.hazards) {
      if (!this.visibilityManager.isEntityInActiveWindow(h.chunkMin, h.chunkMax, visWindow)) continue;

      if (h.revealFlash > 0) {
        h.revealFlash = Math.max(0, h.revealFlash - dt);
      }

      const aiNode = devilBrain.getTrapNode(h.id);
      if (aiNode) {
        h.aiState = aiNode.state;
        h.tacticMode = aiNode.tacticMode;
      }
      const radiusBias = clamp(aiNode?.triggerRadiusBias ?? 0, -14, 24);
      const aiSpeedMult = clamp(aiNode?.speedMultiplier ?? 1, 0.85, 1.25);

      const trapCx = h.x + h.w / 2;
      const dist = Math.hypot(
        playerCxNow - trapCx,
        pcy - (h.y + h.h / 2)
      );
      const withinY =
        (h.triggerYMin === undefined || pcy >= h.triggerYMin) &&
        (h.triggerYMax === undefined || pcy <= h.triggerYMax);
      const jumpLandingMatch =
        Boolean(aiNode?.jumpReactive) &&
        playerJumpRising &&
        pred.predictedLandingX !== undefined &&
        Math.abs(pred.predictedLandingX - trapCx) <= 84;
      const coordinatedWake =
        aiNode?.state === 'coordinating' && dist <= 165;

      if (h.kind === 'pop_spike' && !h.popped) {
        const hitX = h.triggerX !== undefined && this.px + this.pw > h.triggerX;
        const effectiveRadius = Math.max(
          h.enableTracking ? 86 : 56,
          (h.triggerRadius ?? 94) + radiusBias
        );
        const hitDist = h.triggerX === undefined && (dist <= effectiveRadius || jumpLandingMatch || coordinatedWake);
        const wantsTrigger = (!h.activateOnTriggerId && withinY && (hitX || hitDist)) || (coordinatedWake && withinY);

        if (wantsTrigger && !h.pendingDelayActive) {
          const delaySec =
            dist <= 44
              ? 0
              : aiNode?.tacticMode === 'delayed_ambush' || aiNode?.tacticMode === 'fake_harmless'
                ? Math.min(0.32, aiNode.activationDelaySec)
                : 0;
          if (delaySec > 0.02) {
            h.pendingDelayActive = true;
            h.pendingDelayTimer = delaySec;
            if (this.particles.length < 130) {
              this.spawnParticles(trapCx, h.y + h.h, '#78716c', 2, 42, 'smoke');
            }
          } else {
            h.pendingDelayTimer = 0;
            h.pendingDelayActive = true;
          }
        }

        if (h.pendingDelayActive) {
          h.pendingDelayTimer -= dt;
          if (h.pendingDelayTimer <= 0) {
            h.pendingDelayActive = false;
            devilBrain.notifyTrapTriggered(h.id, this.elapsedTime);
            h.popped = true;
            h.activated = true;
            h.hunterState = 'emerging';
            h.emergeTimer = 0;
            h.attacked = false;
            h.attackTimer = 0;
            h.attackCooldown = 0;
            h.facingDir = playerCxNow >= trapCx ? 1 : -1;
            h.revealFlash = 0.36;
            this.totalTrolls += 1;
            this.surpriseTimer = 0.55;
            this.addShake(5);
            devilBrain.recordHazardCue(this.levelTime);
            if (h.dir === 'up') {
              soundEngine.playHunterEmerge();
              this.spawnParticles(trapCx, h.y + h.h, '#78716c', 9, 125, 'debris');
              this.spawnParticles(trapCx, h.y + h.h, '#a8a29e', 7, 88, 'smoke');
            } else {
              soundEngine.playHiddenSpikeErupt();
              this.spawnParticles(trapCx, h.y + h.h, '#a1a1aa', 6, 85, 'smoke');
            }
            this.spawnShockwave(trapCx, h.y + h.h / 2, '#ff2e4c', 46);
            this.spawnTag(trapCx, h.y - 14, h.enableTracking ? 'শিকারি ফাঁদ!' : 'সারপ্রাইজ!', '#ff2e4c');
          }
        }
      }

      if (h.kind === 'pop_spike' && h.popped && h.popProgress < 1) {
        h.popProgress = Math.min(1, h.popProgress + dt * (h.dir === 'up' ? 2.0 : 12));
      }

      if (h.kind === 'pop_spike' && h.dir === 'up') {
        if (h.scrapeCooldown > 0) {
          h.scrapeCooldown = Math.max(0, h.scrapeCooldown - dt);
        }
        const hunterRes = stepUndergroundHunter(
          {
            x: h.x,
            y: h.y,
            w: h.w,
            h: h.h,
            origX: h.origX,
            origY: h.origY,
            vx: h.vx,
            popped: h.popped,
            popProgress: h.popProgress,
            emergeTimer: h.emergeTimer,
            hunterState: h.hunterState,
            attacked: h.attacked,
            attackTimer: h.attackTimer,
            attackCooldown: h.attackCooldown,
            attackDir: h.attackDir,
            facingDir: h.facingDir,
            runCycle: h.runCycle,
            hunterType: h.hunterType ?? 'slow_hunter',
            minX: h.minX ?? h.origX,
            maxX: h.maxX ?? h.origX + h.w,
            trackSpeed: h.trackSpeed,
            enableTracking: h.enableTracking,
            aiSpeedMult,
          },
          dt,
          playerCxNow,
          this.pvx,
          this.py + this.ph,
            this.platforms,
            this.currentLevel.id
          );
        h.x = hunterRes.x;
        h.y = hunterRes.y;
        h.vx = hunterRes.vx;
        h.emergeTimer = hunterRes.emergeTimer;
        h.hunterState = hunterRes.hunterState;
        h.attacked = hunterRes.attacked;
        h.attackTimer = hunterRes.attackTimer;
        h.attackCooldown = hunterRes.attackCooldown;
        h.attackDir = hunterRes.attackDir;
        h.facingDir = hunterRes.facingDir;
        h.runCycle = hunterRes.runCycle;

        if (hunterRes.didStartAttack) {
          soundEngine.playHunterAttack();
          h.revealFlash = 0.34;
          h.aiState = 'executing';
          this.spawnShockwave(h.x + h.w / 2, h.y + h.h / 2, '#fb923c', 36);
          if (this.particles.length < 130) {
            this.spawnParticles(h.x + h.w / 2, h.y + h.h / 2, '#ff2e4c', 7, 130, 'spark');
          }
        } else if (hunterRes.didCompleteAttack) {
          // Keep trap active & re-armable after cooldown (never disable permanently!)
          h.activated = true;
          h.aiState = 'cooldown';
          if (this.particles.length < 130) {
            this.spawnParticles(h.x + h.w / 2, h.y + h.h - 4, '#78716c', 4, 55, 'smoke');
          }
          if (!this.avoidedTrapIds.has(h.id)) {
            this.avoidedTrapIds.add(h.id);
            devilBrain.recordTrapAvoided(h.id, h.kind, this.elapsedTime);
          }
        } else if (hunterRes.hunterState === 'hunting') {
          h.aiState = 'executing';
        }

        if (hunterRes.emitDust && this.particles.length < 130) {
          const dustX =
            hunterRes.hunterState === 'emerging'
              ? h.x + h.w / 2 + (Math.random() - 0.5) * h.w * 0.7
              : h.vx >= 0
                ? h.x + 2
                : h.x + h.w - 2;
          const kind = hunterRes.hunterState === 'emerging' && Math.random() < 0.45 ? 'debris' : 'smoke';
          this.spawnParticles(dustX, h.y + h.h, '#78716c', 1, 44, kind);
          if (
            hunterRes.hunterState === 'hunting' &&
            Math.abs(h.vx) > 14 &&
            h.scrapeCooldown <= 0
          ) {
            soundEngine.playHunterScrape();
            h.scrapeCooldown = 0.28;
          }
        }
      }

      if (h.stealth && !h.activated) {
        const hitX = h.triggerX !== undefined && this.px + this.pw > h.triggerX;
        const effectiveRadius = h.triggerRadius !== undefined ? Math.max(48, h.triggerRadius + radiusBias) : 0;
        const hitDist = h.triggerRadius !== undefined && (dist <= effectiveRadius || jumpLandingMatch || coordinatedWake);
        const wantsStealth = (!h.activateOnTriggerId && withinY && (hitX || hitDist)) || (coordinatedWake && withinY);

        if (wantsStealth && !h.pendingDelayActive) {
          const delaySec =
            dist <= 40
              ? 0
              : aiNode?.tacticMode === 'delayed_ambush' || aiNode?.tacticMode === 'fake_harmless'
                ? Math.min(0.28, aiNode.activationDelaySec)
                : 0;
          h.pendingDelayTimer = delaySec;
          h.pendingDelayActive = true;
        }

        if (h.pendingDelayActive) {
          h.pendingDelayTimer -= dt;
          if (h.pendingDelayTimer <= 0) {
            h.pendingDelayActive = false;
            devilBrain.notifyTrapTriggered(h.id, this.elapsedTime);
            h.activated = true;
            h.revealFlash = 0.4;
            if (h.kind === 'falling_spike') {
              h.falling = true;
            }
            this.totalTrolls += 1;
            this.surpriseTimer = 0.55;
            this.addShake(6);
            devilBrain.recordHazardCue(this.levelTime);
            soundEngine.playHiddenSpikeErupt();
            this.spawnShockwave(trapCx, h.y + h.h / 2, '#ff2e4c', 52);
            this.spawnParticles(trapCx, h.y + h.h / 2, '#ff2e4c', 12, 155, 'spark');
            this.spawnTag(trapCx, h.y - 14, 'হঠাৎ ফাঁদ!', '#ff2e4c');
          }
        }
      }

      if (h.stealth && !h.activated) {
        continue;
      }

      if (h.kind === 'moving_spike' || h.kind === 'boss_sweeper') {
        const playerNearLane = dist < 145 && Math.abs(pcy - (h.y + h.h / 2)) < 90;
        const reactiveBoost = playerNearLane ? 1.32 : 1.0;
        const spd = (h.moveSpeed ?? 150) * aiSpeedMult * reactiveBoost;
        const range = h.moveRangeX ?? 120;
        h.x += h.moveDir * spd * dt;
        if (h.x > h.origX + range) {
          h.x = h.origX + range;
          h.moveDir = -1;
        } else if (h.x < h.origX) {
          h.x = h.origX;
          h.moveDir = 1;
        }
      }

      if (h.kind === 'falling_spike') {
        const fallJumpTrig =
          jumpLandingMatch && pred.predictedLandingX !== undefined && Math.abs(pred.predictedLandingX - trapCx) <= 64;
        if (
          !h.falling &&
          !(h.dropWobbleTimer && h.dropWobbleTimer > 0) &&
          !h.activateOnTriggerId &&
          withinY &&
          ((h.triggerX !== undefined && this.px + this.pw > h.triggerX) || fallJumpTrig)
        ) {
          devilBrain.notifyTrapTriggered(h.id, this.elapsedTime);
          devilBrain.recordHazardCue(this.levelTime);
          h.dropWobbleTimer = 0.12;
          h.activated = true;
          h.revealFlash = 0.35;
          soundEngine.playTrapActivate();
          this.spawnParticles(trapCx, h.y + h.h / 2, '#ff2e4c', 8, 110, 'spark');
        }
        if (h.dropWobbleTimer && h.dropWobbleTimer > 0) {
          h.dropWobbleTimer -= dt;
          h.x = h.origX + Math.sin(this.elapsedTime * 55) * 2.5;
          if (h.dropWobbleTimer <= 0) {
            h.dropWobbleTimer = 0;
            h.x = h.origX;
            h.falling = true;
          }
        }
        if (h.falling) {
          h.fallVy += 1050 * dt;
          h.y += h.fallVy * dt;
          if (h.y > this.worldHeight + 120) {
            h.falling = false;
            h.fallVy = 0;
          }
        }
      }

      if (h.kind === 'fake_spike') {
        if (this.aabb(this.px, this.py, this.pw, this.ph, h.x, h.y, h.w, h.h) && !this.triggeredZoneIds.has(h.id)) {
          this.triggeredZoneIds.add(h.id);
          this.spawnTag(trapCx, h.y - 14, 'নকল কাঁটা! নিরাপদ!', '#22ff88');
        }
        continue;
      }

      if (
        h.kind === 'pop_spike' &&
        (!h.popped || (h.dir === 'up' ? h.popProgress < 0.9 : h.popProgress < 0.45))
      ) {
        continue;
      }

      if (h.activated && this.px > h.x + h.w + 24 && !this.avoidedTrapIds.has(h.id)) {
        this.avoidedTrapIds.add(h.id);
        devilBrain.recordTrapAvoided(h.id, h.kind, this.elapsedTime);
      }

      const padX = 5;
      const padY = 4;
      if (
        this.aabb(
          this.px + 2,
          this.py + 2,
          Math.max(4, this.pw - 4),
          Math.max(4, this.ph - 4),
          h.x + padX,
          h.y + padY,
          Math.max(4, h.w - padX * 2),
          Math.max(4, h.h - padY)
        )
      ) {
        const deathReason: DeathReason =
          h.kind === 'boss_sweeper'
            ? 'boss'
            : h.kind === 'pop_spike' || h.stealth
              ? 'hidden_trap'
              : 'spike';
        this.triggerDeath(deathReason, true, h.id, h.kind);
        return;
      }
    }

    // Update doors
    for (const door of this.doors) {
      const dist = Math.hypot(
        this.px + this.pw / 2 - (door.x + door.w / 2),
        this.py + this.ph / 2 - (door.y + door.h / 2)
      );

      if (door.triggersOnApproachId && dist < 118 && !this.triggeredZoneIds.has(`door_${door.id}`)) {
        this.triggeredZoneIds.add(`door_${door.id}`);
        this.activateTrapGroup(door.triggersOnApproachId);
      }

      if (this.currentLevel.cameraZoomOnApproach && dist < 120 && this.cameraZoomTimer <= 0) {
        this.targetZoom = 1.16;
        this.cameraZoomTimer = 1.2;
      }

      if (door.evadesApproach && door.evadeOffsets && door.evadeCount < door.evadeOffsets.length) {
        if (dist < 78) {
          const nextPos = door.evadeOffsets[door.evadeCount];
          door.evadeCount += 1;
          this.chromaticTimer = 0.16;
          this.spawnShockwave(door.x + door.w / 2, door.y + door.h / 2, '#a855f7', 58);
          this.spawnParticles(door.x + door.w / 2, door.y + door.h / 2, '#9d4edd', 16, 160, 'spark');
          door.x = nextPos.x;
          door.y = nextPos.y;
          this.totalTrolls += 1;
          this.addShake(6);
          soundEngine.playTrapActivate();
          this.spawnTag(door.x + door.w / 2, door.y - 16, 'ধরতে পারলি না! 😂', '#a855f7');
          this.showTaunt('দরজাটা তোকে দেখে পালাল!', 2.0);
          continue;
        }
      }

      if (this.aabb(this.px, this.py, this.pw, this.ph, door.x + 4, door.y + 4, door.w - 8, door.h - 4)) {
        if (!door.isOpen) {
          this.spawnTag(door.x + door.w / 2, door.y - 16, 'তালাবদ্ধ! সুইচ খোঁজ!', '#f59e0b');
          continue;
        }

        if (door.isFake) {
          soundEngine.playFakeDoor();
          this.triggerDeath('fake_door', true, door.id, 'fake_door');
          return;
        }

        if (door.isFinalPhase1Door) {
          this.paused = true;
          soundEngine.playFakeVictoryGlitch();
          this.callbacks.onFakeVictoryTrigger();
          return;
        }

        if (this.victoryPoseActive || this.frozenForDeath) return;

        const clearTimeSec = Math.max(0.1, Number(this.levelTime.toFixed(2)));
        const cx = this.px + this.pw / 2;
        const cy = this.py + this.ph / 2;
        const encounteredTraps = this.collectEncounteredTrapTypes();

        if (this.currentLevel.id === 20 && this.isPhase2) {
          devilBrain.finalizeRound(true, clearTimeSec, this.deathsThisLevel);
          devilEvolution.markLevelCompleted(20);
          this.victoryStyle = 'legendary_victory';
          const meta = VICTORY_STYLE_META[this.victoryStyle];
          soundEngine.playFinalVictory();
          soundEngine.playVictorySequence('legendary_victory');
          this.victoryPoseActive = true;
          this.victoryPoseTimer = 1.45;
          this.victoryElapsed = 0;
          this.victoryFlashAlpha = 0.36;
          this.victoryFocusX = cx;
          this.victoryFocusY = cy;
          this.targetZoom = meta.cameraZoom;
          this.addShake(Math.min(4.0, this.screenShakeEnabled ? 3.8 : 0));
          this.pendingWinData = {
            levelId: 20,
            roast: '',
            isFinal: true,
            timeTakenSec: clearTimeSec,
            deathsThisLevel: this.deathsThisLevel,
            secretsFound: this.secretsFound,
            trapTypesEncountered: encounteredTraps,
            victoryStyle: 'legendary_victory',
            reactionMood: 'victory',
          };
          this.spawnShockwave(cx, cy, meta.primaryGold, 96);
          this.spawnShockwave(cx, cy, meta.crimsonAccent, 64);
          this.spawnParticles(cx, cy, meta.primaryGold, 16, 220, 'star');
          this.spawnParticles(cx, cy, meta.crimsonAccent, 16, 205, 'confetti');
          this.spawnParticles(cx, cy, meta.emeraldAccent, 12, 185, 'confetti');
        } else {
          devilBrain.finalizeRound(true, clearTimeSec, this.deathsThisLevel);
          devilEvolution.markLevelCompleted(this.currentLevel.id);

          const chosenStyle = victoryManager.selectVictoryAnimationStyle({
            levelId: this.currentLevel.id,
            deathsThisLevel: this.deathsThisLevel,
            timeTakenSec: clearTimeSec,
          });
          const meta = VICTORY_STYLE_META[chosenStyle];

          this.victoryStyle = chosenStyle;
          soundEngine.playVictorySequence(chosenStyle);
          this.victoryPoseActive = true;
          this.victoryPoseTimer = meta.isRare ? 1.48 : 1.32;
          this.victoryElapsed = 0;
          this.victoryFlashAlpha = chosenStyle === 'cinematic_light' ? 0.38 : 0.3;
          this.victoryFocusX = cx;
          this.victoryFocusY = cy;
          this.targetZoom = meta.cameraZoom;
          this.addShake(Math.min(4.0, this.screenShakeEnabled ? 3.4 : 0));
          this.pendingWinData = {
            levelId: this.currentLevel.id,
            roast: '',
            isFinal: false,
            timeTakenSec: clearTimeSec,
            deathsThisLevel: this.deathsThisLevel,
            secretsFound: this.secretsFound,
            trapTypesEncountered: encounteredTraps,
            victoryStyle: chosenStyle,
            reactionMood: 'mischievous',
          };
          this.spawnShockwave(cx, cy, meta.primaryGold, 84);
          this.spawnShockwave(cx, cy, meta.crimsonAccent, 56);
          this.spawnParticles(cx, cy, meta.primaryGold, 14, 210, 'star');
          this.spawnParticles(cx, cy, meta.crimsonAccent, 14, 195, 'confetti');
          this.spawnParticles(cx, cy, meta.emeraldAccent, 10, 175, 'confetti');
        }
        return;
      }
    }

    // End of fixed physics step (world integrity & HUD run cleanly at frame cadence in update())
  }

  private collectEncounteredTrapTypes(): string[] {
    const found = new Set<string>();
    for (const h of this.hazards) {
      const engaged =
        h.activated ||
        h.popped ||
        h.attacked ||
        h.hunterState === 'hunting' ||
        h.hunterState === 'attacking' ||
        this.avoidedTrapIds.has(h.id);
      if (!engaged && h.stealth) continue;
      if (h.kind === 'pop_spike') {
        found.add(h.enableTracking ? 'মাটির নিচের শিকারি ফাঁদ' : 'অদৃশ্য পপ-স্পাইক');
      } else if (h.kind === 'moving_spike') {
        found.add('চলন্ত কাঁটা');
      } else if (h.kind === 'falling_spike') {
        found.add('ছাদ থেকে পড়া ফাঁদ');
      } else if (h.kind === 'boss_sweeper') {
        found.add('বস সুইপার ফাঁদ');
      } else if (h.kind === 'fake_spike') {
        found.add('ধোঁকাবাজ কাঁটা');
      } else {
        found.add('ধারালো কাঁটা ফাঁদ');
      }
    }
    for (const p of this.platforms) {
      if (p.crumbling || p.broken || p.kind === 'crumble') found.add('ভেঙে পড়া প্ল্যাটফর্ম');
      if (p.kind === 'invisible_block' && p.revealed) found.add('অদৃশ্য দেয়াল ফাঁদ');
      if (p.kind === 'moving' || p.kind === 'rotating') found.add('চলন্ত ও ঘূর্ণায়মান প্ল্যাটফর্ম');
      if (p.kind === 'falling_trap') found.add('পড়ে যাওয়া প্ল্যাটফর্ম');
      if (p.kind === 'teleport') found.add('টেলিপোর্ট প্ল্যাটফর্ম');
      if (p.kind === 'fake_solid') found.add('ভুয়া প্ল্যাটফর্ম');
      if (p.physics.physicsVariant === 'slippery') found.add('পিছলানো বরফের পাটাতন');
      if (p.physics.physicsVariant === 'bouncy' || p.kind === 'elastic_floor') found.add('বাউন্সি স্প্রিং ও ইলাস্টিক ফ্লোর');
      if (p.physics.physicsVariant === 'tilting') found.add('হেলে পড়া তক্তা');
      if (p.kind === 'phantom_floor') found.add('ভ্যানিশ ফ্যান্টম ফ্লোর');
      if (p.kind === 'mimic_platform') found.add('মিমিক প্ল্যাটফর্ম');
      if (p.kind === 'vanishing_bridge') found.add('অদৃশ্য সেতু ফাঁদ');
      if (p.kind === 'morphing_wall') found.add('মর্ফিং ওয়াল');
      if (p.kind === 'delayed_collapse') found.add('ডিলেইড কলাপ্স পাটাতন');
    }
    const evoSnap = this.trapEvolution.getSnapshot();
    if (evoSnap.shadowTrap.enabled) found.add('শিকারি ছায়া ফাঁদ');
    if (evoSnap.fakeExitNodes.length > 0) found.add('ভুয়া এক্সিট চ্যালেঞ্জ');
    if (evoSnap.teleportNodes.length > 0) found.add('টেলিপোর্ট ফাঁদ');
    if (evoSnap.cloneDecoys.length > 0) found.add('হলোগ্রাম ক্লোন ভ্রম');
    if (this.physicsObjects.length > 0) {
      found.add('গড়িয়ে পড়া পাথর ও বাউন্স বল');
    }
    const planX4 = devilBrain.getActivePrankPlanX4();
    if (planX4.activeIllusions.length > 0) {
      found.add('অপটিক্যাল ইলুশন ধাঁধা');
    }
    return Array.from(found).slice(0, 8);
  }

  private activateTrapGroup(triggerId: string): void {
    for (const plat of this.platforms) {
      if (plat.broken) continue;

      if (plat.activateOnTriggerId === triggerId && !plat.active) {
        plat.active = true;
        plat.revealed = true;
        plat.revealFlash = 0.38;
        this.spawnShockwave(plat.x + plat.w / 2, plat.y + plat.h / 2, '#a855f7', 52);
        this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#a855f7', 12, 130, 'spark');
        soundEngine.playWallSlam();
      }

      if (plat.appearOnTriggerId === triggerId && !plat.revealed) {
        plat.revealed = true;
        plat.active = true;
        plat.revealFlash = 0.42;
        if (this.aabb(this.px, this.py, this.pw, this.ph, plat.x, plat.y, plat.w, plat.h)) {
          const playerMid = this.px + this.pw / 2;
          const platMid = plat.x + plat.w / 2;
          this.px = playerMid < platMid ? plat.x - this.pw : plat.x + plat.w;
        }
        this.totalTrolls += 1;
        this.surpriseTimer = 0.55;
        this.addShake(6);
        soundEngine.playWallSlam();
        this.spawnShockwave(plat.x + plat.w / 2, plat.y + plat.h / 2, '#ff2e4c', 54);
        this.spawnParticles(plat.x + plat.w / 2, plat.y + plat.h / 2, '#ff2e4c', 14, 150, 'spark');
        this.spawnTag(plat.x + plat.w / 2, plat.y - 12, 'দেয়াল হাজির!', '#ff2e4c');
      }

      if (plat.openOnTriggerId === triggerId && !plat.crumbling) {
        plat.crumbling = true;
        plat.revealed = true;
        plat.revealFlash = 0.32;
        plat.crumbleTimer = 0.08;
        this.totalTrolls += 1;
        this.addShake(5);
        soundEngine.playFloorBreak();
        this.spawnParticles(plat.x + plat.w / 2, plat.y, '#ff2e4c', 10, 120, 'debris');
        this.spawnTag(plat.x + plat.w / 2, plat.y - 12, 'গর্ত খুলছে!', '#ff2e4c');
      }
    }

    for (const h of this.hazards) {
      if (h.activateOnTriggerId !== triggerId) continue;
      if (h.kind === 'pop_spike' && !h.popped) {
        h.pendingDelayActive = false;
        h.pendingDelayTimer = 0;
        h.popped = true;
        h.activated = true;
        h.hunterState = 'emerging';
        h.emergeTimer = 0;
        h.attacked = false;
        h.attackTimer = 0;
        h.attackCooldown = 0;
        h.facingDir = this.px + this.pw / 2 >= h.x + h.w / 2 ? 1 : -1;
        h.revealFlash = 0.38;
        devilBrain.notifyTrapTriggered(h.id, this.elapsedTime);
        this.totalTrolls += 1;
        this.surpriseTimer = 0.55;
        this.addShake(5);
        if (h.dir === 'up') {
          soundEngine.playHunterEmerge();
          this.spawnParticles(h.x + h.w / 2, h.y + h.h, '#78716c', 9, 125, 'debris');
          this.spawnParticles(h.x + h.w / 2, h.y + h.h, '#a8a29e', 7, 88, 'smoke');
        } else {
          soundEngine.playHiddenSpikeErupt();
          this.spawnParticles(h.x + h.w / 2, h.y + h.h, '#a1a1aa', 6, 90, 'smoke');
        }
        this.spawnShockwave(h.x + h.w / 2, h.y + h.h / 2, '#ff2e4c', 48);
        this.spawnTag(h.x + h.w / 2, h.y - 14, h.enableTracking ? 'শিকারি ফাঁদ!' : 'সারপ্রাইজ!', '#ff2e4c');
      } else if (h.kind !== 'pop_spike' && !h.activated) {
        h.pendingDelayActive = false;
        h.pendingDelayTimer = 0;
        h.activated = true;
        h.revealFlash = 0.4;
        if (h.kind === 'falling_spike') {
          h.falling = true;
        }
        devilBrain.notifyTrapTriggered(h.id, this.elapsedTime);
        this.totalTrolls += 1;
        this.surpriseTimer = 0.55;
        this.addShake(6);
        soundEngine.playHiddenSpikeErupt();
        this.spawnShockwave(h.x + h.w / 2, h.y + h.h / 2, '#ff2e4c', 56);
        this.spawnParticles(h.x + h.w / 2, h.y + h.h / 2, '#ff2e4c', 14, 155, 'spark');
        this.spawnTag(h.x + h.w / 2, h.y - 14, 'পেছনে ফাঁদ!', '#ff2e4c');
      }
    }
  }

  private onRepeatedJumpPrank(): void {
    this.totalTrolls += 1;
    let reacted = false;
    for (const h of this.hazards) {
      if (h.kind === 'moving_spike' || h.kind === 'boss_sweeper') {
        h.moveSpeed = (h.moveSpeed ?? 150) * 1.25;
        reacted = true;
      }
    }
    if (reacted || this.triggeredZoneIds.has('tz_jump')) {
      soundEngine.playTrapActivate();
      this.addShake(4);
      this.spawnTag(this.px + this.pw / 2, this.py - 16, 'একই জায়গায় লাফাস না!', '#f59e0b');
      this.showTaunt('গেম তোর লাফের ছন্দ ধরে ফেলেছে!', 2.0);
    }
  }

  getAIDebugSnapshot(): AIDebugSnapshot {
    return {
      ...devilBrain.getDebugSnapshot(),
      evolution: devilEvolution.getDebugSummary(),
    };
  }

  getWorldDiagnostics(): {
    levelId: number;
    platformCount: number;
    hazardCount: number;
    visiblePlatformCount: number;
    visibilityWindow: WorldVisibilityWindow;
    integrityEvents: WorldIntegrityEvent[];
    particlePoolSize: number;
    playerPos: { x: number; y: number };
    cameraPos: { x: number; y: number };
  } {
    let visibleCount = 0;
    for (const p of this.platforms) {
      if (p.broken || !p.active) continue;
      if (p.kind === 'invisible_block' && !p.revealed) continue;
      if (
        p.x + p.w >= this.camX - 180 &&
        p.x <= this.camX + VIEWPORT_WIDTH + 180 &&
        p.y + p.h >= this.camY - 180 &&
        p.y <= this.camY + VIEWPORT_HEIGHT + 180
      ) {
        visibleCount += 1;
      }
    }
    return {
      levelId: this.currentLevel.id,
      platformCount: this.platforms.length,
      hazardCount: this.hazards.length,
      visiblePlatformCount: visibleCount,
      visibilityWindow: this.visibilityManager.getLastWindow(),
      integrityEvents: this.integrityMonitor.getEvents(),
      particlePoolSize: this.particles.length,
      playerPos: { x: Math.round(this.px), y: Math.round(this.py) },
      cameraPos: { x: Math.round(this.camX), y: Math.round(this.camY) },
    };
  }

  private pushHud(force: boolean): void {
    if (!force && this.elapsedTime - this.lastHudPush < 0.1) return;
    this.lastHudPush = this.elapsedTime;
    const theme = this.getCurrentTheme();
    const tier = getDifficultyTier(this.currentLevel.id);
    this.callbacks.onHudUpdate({
      levelId: this.currentLevel.id,
      levelTitle: this.currentLevel.title,
      levelSubtitle: this.currentLevel.subtitle,
      worldNameBn: theme.nameBn,
      difficultyNameBn: tier.nameBn,
      difficultyColor: tier.color,
      personalityLabel: this.currentLevel.personality ?? 'ট্রল',
      deathsThisLevel: this.deathsThisLevel,
      totalDeaths: this.totalDeaths,
      totalTrolls: this.totalTrolls,
      controlsReversed: this.controlsReversed,
      reverseTimeLeft: Math.max(0, this.reverseTimer),
      gravityInverted: this.gravityScale < 0,
      checkpointActive: this.checkpointActive,
      activeTaunt: this.activeTaunt,
      envEventLabel: this.envEventLabel,
      isPhase2: this.isPhase2,
      progressPct: this.computeProgressPct(),
      secretsFound: this.secretsFound,
    });
  }

  private aabb(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private computeAnimState(): CharacterAnimState {
    if (this.frozenForDeath) return 'defeat';
    if (this.victoryPoseActive) return 'victory';
    if (this.surpriseTimer > 0) return 'trapped';
    if (!this.onGround) {
      const goingUp = this.gravityScale > 0 ? this.pvy < 0 : this.pvy > 0;
      return goingUp ? 'jump' : 'fall';
    }
    if (this.landAnimTimer > 0) return 'land';

    const keyAxis = (this.keysHeld.right ? 1 : 0) - (this.keysHeld.left ? 1 : 0);
    const rawAxis = keyAxis !== 0 ? keyAxis : this.touchAxisX;
    const moveAxis = this.controlsReversed ? -rawAxis : rawAxis;
    const moveDir = Math.abs(moveAxis) > 0.05 ? Math.sign(moveAxis) : 0;

    if (moveDir !== 0 && Math.abs(this.pvx) > 45 && Math.sign(this.pvx) !== moveDir) {
      return 'slide';
    }
    if (Math.abs(this.pvx) > 190) return 'run';
    if (Math.abs(this.pvx) > 16) return 'walk';
    return 'idle';
  }

  private render(): void {
    const theme = this.getCurrentTheme();
    const sx = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
    const sy = (Math.random() - 0.5) * 2 * this.shakeMagnitude;

    renderGameFrame(this.ctx, {
      time: this.elapsedTime,
      theme,
      graphics: this.graphics,
      worldWidth: this.worldWidth,
      worldHeight: this.worldHeight,
      camX: this.camX,
      camY: this.camY,
      cameraZoom: this.cameraZoom,
      shakeX: sx,
      shakeY: sy,
      chromaticTimer: this.chromaticTimer,
      levelTransitionAlpha: this.levelTransitionAlpha,
      envWindX: this.envWindX,
      envEventTint: this.envEventTint,
      victoryFx: this.victoryPoseActive
        ? {
            active: true,
            style: this.victoryStyle,
            timer: this.victoryElapsed,
            flashAlpha: this.victoryFlashAlpha,
            focusX: this.victoryFocusX,
            focusY: this.victoryFocusY,
          }
        : undefined,
      player: {
        x: this.px,
        y: this.py,
        w: this.pw,
        h: this.ph,
        vx: this.pvx,
        vy: this.pvy,
        onGround: this.onGround,
        facing: this.facing,
        scaleX: this.scaleX,
        scaleY: this.scaleY,
        gravityScale: this.gravityScale,
        controlsReversed: this.controlsReversed,
        runCycle: this.runCycle,
        frozenForDeath: this.frozenForDeath,
        deathAnimTimer: this.deathAnimTimer,
        scarfPoints: this.scarfPoints,
        trail: this.trail,
        isSurprised: this.surpriseTimer > 0 || (!this.onGround && Math.abs(this.pvy) > 480),
        animState: this.computeAnimState(),
        victoryStyle: this.victoryPoseActive ? this.victoryStyle : undefined,
        victoryTime: this.victoryPoseActive ? this.victoryElapsed : undefined,
        worldScale: this.charScale,
        morphTelegraph: this.extremeState.morphTelegraphActive,
        morphPulsePhase: this.extremeState.morphPulsePhase,
      },
      platforms: this.platforms,
      hazards: this.hazards,
      doors: this.doors,
      checkpoints: this.checkpoints,
      gravityZones: this.gravityZones,
      buttons: this.buttons,
      idleAnvil: this.idleAnvil,
      physicsObjects: this.physicsObjects,
      illusions: this.illusionEngine.getSnapshot(),
      trapEvolution: this.trapEvolution.getSnapshot(),
      particles: this.particles,
      shockwaves: this.shockwaves,
      floatingTags: this.floatingTags,
      bgMotes: this.bgMotes,
    });
  }
}
