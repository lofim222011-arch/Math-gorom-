import type {
  AIDebugSnapshot,
  DeathReason,
  IntelligenceStage,
  MemoryLayersStatus,
  OpticalIllusionType,
  PhysicsPrankFlavor,
  PlayerBehaviorProfile,
  PlayerPlaystyleClass,
  PrankPlanX4Summary,
  PredictedNextAction,
  PredictionSummary,
  TrapBrainState,
  TrapPersonality,
  TrapTacticMode,
} from './types';
import { ALL_OPTICAL_ILLUSION_TYPES } from './opticalIllusions';

const BRAIN_STORAGE_KEY = 'matha_gorom_devil_brain_profile';

export const INTELLIGENCE_STAGE_LABELS: Record<IntelligenceStage, string> = {
  1: 'Stage 1 · প্রাথমিক সচেতনতা (Basic Awareness)',
  2: 'Stage 2 · গতিবিধি ছন্দ (Pattern Recognition)',
  3: 'Stage 3 · অভিযোজিত চ্যালেঞ্জ (Adaptive Selection)',
  4: 'Stage 4 · ভবিষ্যদ্বাণী (Predictive Behaviour)',
  5: 'Stage 5 · যৌথ সমন্বয় (Collective Coordination)',
  6: 'Stage 6 · বহু-ধাপ চক্রান্ত (Multi-Stage Generation)',
  7: 'Stage 7 · ডেভিল ব্রেইন X.3',
};

export const DEFAULT_BEHAVIOR_PROFILE: PlayerBehaviorProfile = {
  roundsAnalyzed: 0,
  jumpFrequencyPerSec: 0.45,
  avgJumpIntervalSec: 1.4,
  avgJumpDistancePx: 120,
  landingAccuracy: 0.72,
  runRatio: 0.5,
  waitRatio: 0.15,
  directionChangeRate: 0.35,
  avgReactionTimeSec: 0.42,
  checkpointTrustScore: 0.7,
  upperRoutePreference: 0.5,
  avgCompletionTimeSec: 25,
  recentFailedReasons: [],
  habitFlags: {
    jumpHabit: false,
    runningHabit: false,
    waitingHabit: false,
    routeHabit: false,
    predictablePattern: false,
  },
  playstyle: 'balanced',
  adaptiveDifficultyScore: 0.45,
  recentPatternSignature: 'balanced',
  lastAdaptationDecision: 'প্রাথমিক পর্যবেক্ষণ মোড চালু',
};

export interface TrapInternalMemory {
  encounters: number;
  avoidances: number;
  deathsCaused: number;
  lastObservedStyle: PlayerPlaystyleClass;
  lastDecision: string;
  lastDecisionTime: number;
}

export interface TrapUtilityPriorities {
  intercept: number;
  delay: number;
  coordinate: number;
  deceive: number;
}

export interface TrapNode {
  id: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  basePersonality: TrapPersonality;
  personality: TrapPersonality;
  tacticMode: TrapTacticMode;
  activationDelaySec: number;
  phaseShiftOffset: number;
  targetRouteBand: 'upper' | 'lower' | 'any';
  jumpReactive: boolean;
  state: TrapBrainState;
  btBranch: string;
  groupId?: string;
  speedMultiplier: number;
  triggerRadiusBias: number;
  predictedTargetX: number;
  predictionConfidence: number;
  coordinatedBy?: string;
  cooldownTimer: number;
  observedStyle?: PlayerPlaystyleClass;
  priorities: TrapUtilityPriorities;
  memory: TrapInternalMemory;
  bossPhase?: number;
}

export type NetworkSignalEventType =
  | 'observation'
  | 'avoided'
  | 'triggered'
  | 'coordinate_puzzle'
  | 'boss_phase';

export interface NetworkSignal {
  eventType: NetworkSignalEventType;
  fromTrapId: string;
  fromPersonality: TrapPersonality;
  groupId?: string;
  x: number;
  observedStyle: PlayerPlaystyleClass;
  predictedAction: PredictedNextAction;
  habitNote: string;
  timestamp: number;
}

interface ShortTermSample {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
}

export interface LiveTelemetryInput {
  elapsedTime: number;
  levelTime: number;
  px: number;
  py: number;
  pvx: number;
  pvy: number;
  facing: 1 | -1;
  onGround: boolean;
  worldHeight: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function defaultPrioritiesFor(p: TrapPersonality): TrapUtilityPriorities {
  switch (p) {
    case 'hunter':
      return { intercept: 0.78, delay: 0.42, coordinate: 0.35, deceive: 0.25 };
    case 'mimic':
    case 'deception':
      return { intercept: 0.3, delay: 0.55, coordinate: 0.4, deceive: 0.92 };
    case 'phantom':
      return { intercept: 0.55, delay: 0.76, coordinate: 0.35, deceive: 0.8 };
    case 'predictor':
      return { intercept: 0.92, delay: 0.3, coordinate: 0.55, deceive: 0.4 };
    case 'guardian':
      return { intercept: 0.52, delay: 0.48, coordinate: 0.95, deceive: 0.3 };
    case 'boss':
      return { intercept: 0.85, delay: 0.55, coordinate: 0.95, deceive: 0.7 };
    case 'intelligent_platform':
      return { intercept: 0.45, delay: 0.62, coordinate: 0.65, deceive: 0.6 };
    case 'chaos':
    default:
      return { intercept: 0.64, delay: 0.64, coordinate: 0.52, deceive: 0.72 };
  }
}

/**
 * Devil Brain X.2 — Gameplay Trap & Boss Intelligence Network.
 * Uses Behaviour Trees, FSM, Utility AI, Event-Driven Collective Bus,
 * 4-Layer Memory, Probabilistic Movement Prediction & 7 Evolution Stages.
 */
class DevilBrainSystem {
  // Layer 4: Long-Term Memory (persisted compactly across sessions/levels)
  private profile: PlayerBehaviorProfile;
  private profileVersion = 1;

  // Layer 1: Short-Term Memory (bounded sliding window inside current challenge, decays > 4.5s)
  private shortTermSamples: ShortTermSample[] = [];

  // Layer 2: Level Memory (activated & avoided traps in current level)
  private activatedTrapIds = new Set<string>();
  private avoidedTrapIds = new Set<string>();
  private successfulAvoidanceKinds: string[] = [];

  // Layer 3: Round Memory (eliminations & retries in current level round)
  private roundLevelId = 1;
  private roundRetries = 0;
  private roundEliminationSpots: Array<{ x: number; y: number; reason: DeathReason }> = [];
  private failedTrapIdsInRound = new Set<string>();

  // Per-round live telemetry counters
  private roundSampleTimer = 0;
  private strategyTimer = 0;
  private sampleCount = 0;
  private runSamples = 0;
  private waitSamples = 0;
  private upperSamples = 0;
  private dirChanges = 0;
  private lastMoveSign = 0;
  private jumpTimes: number[] = [];
  private jumpStartX: number | null = null;
  private jumpDistances: number[] = [];
  private landingAccuracySamples: number[] = [];
  private actionSequence: string[] = [];
  private lastActionCode = '';
  private lastHazardCueTime: number | null = null;
  private reactionSamples: number[] = [];
  private checkpointInteractions = 0;
  private checkpointSkips = 0;

  // Probabilistic prediction snapshot (X.3 includes jump landing & direction/route)
  private currentPrediction: PredictionSummary = {
    nextAction: 'run_forward',
    predictedX: 120,
    confidence: 0.45,
    predictedLandingX: 120,
    jumpPhase: 'grounded',
    preferredRoute: 'mid',
    movingDirection: 0,
  };

  // Active trap network & Boss state
  private trapNodes = new Map<string, TrapNode>();
  private networkBus: NetworkSignal[] = [];
  private recentDecisions: string[] = [];
  private activeFocusTrapId: string | null = null;
  private lastCoordStatus = 'নিষ্ক্রিয় (কোনো সিগন্যাল নেই)';
  private bossPhase = 1;
  private lastTickMs = 0.1;

  // X.3 Attempt-based combination state (changes trap tactics & timing after every elimination)
  private attemptComboSeq = 1;
  private attemptCombinationId = 'X3-L1-A1-init';
  private previousAttemptTactics = new Map<string, TrapTacticMode>();
  private previousAttemptDelays = new Map<string, number>();

  // X.4 Physics + Optical Illusion Prank Director state (prevents consecutive repeats)
  private recentX4ComboSignatures: string[] = [];
  private activePrankPlanX4: PrankPlanX4Summary = {
    comboId: 'X4-init',
    activeIllusions: [],
    activePhysicsPranks: [],
    multiStageNoteBn: 'প্রাথমিক পর্যবেক্ষণ',
  };

  constructor() {
    this.profile = this.loadProfile();
  }

  private loadProfile(): PlayerBehaviorProfile {
    try {
      if (typeof localStorage === 'undefined') {
        return { ...DEFAULT_BEHAVIOR_PROFILE, habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags } };
      }
      const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_BEHAVIOR_PROFILE, habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags } };
      }
      const parsed = JSON.parse(raw) as Partial<PlayerBehaviorProfile>;
      return {
        ...DEFAULT_BEHAVIOR_PROFILE,
        ...parsed,
        landingAccuracy: clamp(parsed.landingAccuracy ?? DEFAULT_BEHAVIOR_PROFILE.landingAccuracy, 0.15, 0.99),
        habitFlags: {
          ...DEFAULT_BEHAVIOR_PROFILE.habitFlags,
          ...(parsed.habitFlags || {}),
        },
        recentFailedReasons: Array.isArray(parsed.recentFailedReasons)
          ? parsed.recentFailedReasons.slice(-10)
          : [],
      };
    } catch {
      return { ...DEFAULT_BEHAVIOR_PROFILE, habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags } };
    }
  }

  private saveProfile(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage restrictions
    }
  }

  getProfile(): PlayerBehaviorProfile {
    return this.profile;
  }

  getProfileVersion(): number {
    return this.profileVersion;
  }

  getIntelligenceStage(): IntelligenceStage {
    const score =
      this.profile.roundsAnalyzed * 4 +
      this.profile.adaptiveDifficultyScore * 45 +
      this.roundRetries * 6;
    if (score >= 90) return 7;
    if (score >= 72) return 6;
    if (score >= 56) return 5;
    if (score >= 42) return 4;
    if (score >= 28) return 3;
    if (score >= 16) return 2;
    return 1;
  }

  getPrediction(): PredictionSummary {
    return { ...this.currentPrediction };
  }

  getBossPhase(): number {
    return this.bossPhase;
  }

  getAttemptCombinationId(): string {
    return this.attemptCombinationId;
  }

  getRegisteredTraps(): TrapNode[] {
    return Array.from(this.trapNodes.values());
  }

  resetProfile(): void {
    this.profile = {
      ...DEFAULT_BEHAVIOR_PROFILE,
      habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags },
      recentFailedReasons: [],
    };
    this.shortTermSamples = [];
    this.activatedTrapIds.clear();
    this.avoidedTrapIds.clear();
    this.successfulAvoidanceKinds = [];
    this.roundEliminationSpots = [];
    this.roundRetries = 0;
    this.failedTrapIdsInRound.clear();
    this.recentDecisions = [];
    this.bossPhase = 1;
    this.attemptComboSeq = 1;
    this.attemptCombinationId = 'X3-L1-A1-reset';
    this.previousAttemptTactics.clear();
    this.previousAttemptDelays.clear();
    this.recentX4ComboSignatures = [];
    this.activePrankPlanX4 = {
      comboId: 'X4-reset',
      activeIllusions: [],
      activePhysicsPranks: [],
      multiStageNoteBn: 'মেমরি রিসেট সম্পন্ন',
    };
    this.profileVersion += 1;
    this.saveProfile();
  }

  beginLevelSession(levelId = this.roundLevelId): void {
    if (levelId !== this.roundLevelId) {
      this.roundLevelId = levelId;
      this.roundRetries = 0;
      this.roundEliminationSpots = [];
      this.failedTrapIdsInRound.clear();
      this.previousAttemptTactics.clear();
      this.previousAttemptDelays.clear();
    }

    const lastReason =
      this.profile.recentFailedReasons[this.profile.recentFailedReasons.length - 1] ?? 'none';
    this.attemptCombinationId = `X3-L${levelId}-A${this.attemptComboSeq}-${lastReason}-${this.profile.playstyle}`;

    this.shortTermSamples = [];
    this.activatedTrapIds.clear();
    this.avoidedTrapIds.clear();
    this.successfulAvoidanceKinds = [];
    this.roundSampleTimer = 0;
    this.strategyTimer = 0;
    this.sampleCount = 0;
    this.runSamples = 0;
    this.waitSamples = 0;
    this.upperSamples = 0;
    this.dirChanges = 0;
    this.lastMoveSign = 0;
    this.jumpTimes = [];
    this.jumpStartX = null;
    this.jumpDistances = [];
    this.landingAccuracySamples = [];
    this.actionSequence = [];
    this.lastActionCode = '';
    this.lastHazardCueTime = null;
    this.reactionSamples = [];
    this.checkpointInteractions = 0;
    this.checkpointSkips = 0;
    this.networkBus = [];
    this.recentDecisions = [];
    this.activeFocusTrapId = null;
    this.bossPhase = 1;
    this.lastCoordStatus = `DEVIL BRAIN X.3 (${this.attemptCombinationId})`;
  }

  private pickTacticForTrap(nodeId: string, kind: string, x: number, y: number, personality: TrapPersonality): {
    tacticMode: TrapTacticMode;
    activationDelaySec: number;
    phaseShiftOffset: number;
    targetRouteBand: 'upper' | 'lower' | 'any';
    jumpReactive: boolean;
  } {
    const allTactics: TrapTacticMode[] =
      kind === 'pop_spike' || kind === 'falling_spike'
        ? ['approach', 'delayed_ambush', 'jump_reactive', 'coordinated_relay', 'fake_harmless', 'adaptive_shift']
        : kind === 'moving' || kind === 'rotating' || kind === 'temp_safe' || kind === 'teleport'
          ? ['adaptive_shift', 'jump_reactive', 'route_trap', 'coordinated_relay', 'delayed_ambush']
          : ['approach', 'delayed_ambush', 'jump_reactive', 'route_trap', 'coordinated_relay', 'fake_harmless'];

    let idHash = 0;
    for (let i = 0; i < nodeId.length; i++) {
      idHash = ((idHash * 31) + nodeId.charCodeAt(i)) >>> 0;
    }

    const mix = (idHash + this.attemptComboSeq * 7 + Math.round(x) * 3 + this.roundLevelId * 13) >>> 0;
    let chosen = allTactics[mix % allTactics.length];
    const prevTactic = this.previousAttemptTactics.get(nodeId);
    if (prevTactic && chosen === prevTactic && allTactics.length > 1) {
      chosen = allTactics[(mix + 1 + (this.attemptComboSeq % (allTactics.length - 1))) % allTactics.length];
    }

    // Bias tactic smoothly to match personality & player habits
    if (personality === 'predictor' && this.attemptComboSeq % 2 === 0 && chosen === 'approach') {
      chosen = 'jump_reactive';
    } else if ((personality === 'mimic' || personality === 'deception') && chosen === 'approach') {
      chosen = prevTactic === 'fake_harmless' ? 'delayed_ambush' : 'fake_harmless';
    } else if (personality === 'guardian' && prevTactic !== 'coordinated_relay') {
      chosen = 'coordinated_relay';
    }

    const prevDelay = this.previousAttemptDelays.get(nodeId) ?? -1;
    let activationDelaySec = 0;
    if (chosen === 'delayed_ambush') {
      activationDelaySec = 0.16 + ((mix % 5) * 0.05);
    } else if (chosen === 'fake_harmless') {
      activationDelaySec = 0.24 + ((mix % 4) * 0.06);
    } else if (chosen === 'coordinated_relay') {
      activationDelaySec = 0.08 + ((mix % 3) * 0.05);
    }
    if (Math.abs(activationDelaySec - prevDelay) < 0.04 && activationDelaySec > 0) {
      activationDelaySec = clamp(activationDelaySec + 0.09, 0.08, 0.44);
    }

    const phaseShiftOffset = (((this.attemptComboSeq * 1.17) + (idHash % 11) * 0.55) % (Math.PI * 2));
    const targetRouteBand: 'upper' | 'lower' | 'any' =
      chosen === 'route_trap'
        ? this.profile.upperRoutePreference >= 0.52 || y < 340
          ? 'upper'
          : 'lower'
        : 'any';
    const jumpReactive =
      chosen === 'jump_reactive' ||
      personality === 'predictor' ||
      (this.profile.habitFlags.jumpHabit && mix % 2 === 0);

    return {
      tacticMode: chosen,
      activationDelaySec: Number(activationDelaySec.toFixed(2)),
      phaseShiftOffset: Number(phaseShiftOffset.toFixed(2)),
      targetRouteBand,
      jumpReactive,
    };
  }

  registerTrap(
    node: Omit<
      TrapNode,
      | 'basePersonality'
      | 'tacticMode'
      | 'activationDelaySec'
      | 'phaseShiftOffset'
      | 'targetRouteBand'
      | 'jumpReactive'
      | 'state'
      | 'btBranch'
      | 'speedMultiplier'
      | 'triggerRadiusBias'
      | 'predictedTargetX'
      | 'predictionConfidence'
      | 'cooldownTimer'
      | 'priorities'
      | 'memory'
    >
  ): TrapNode {
    const tactic = this.pickTacticForTrap(node.id, node.kind, node.x, node.y, node.personality);
    const built: TrapNode = {
      ...node,
      basePersonality: node.personality,
      tacticMode: tactic.tacticMode,
      activationDelaySec: tactic.activationDelaySec,
      phaseShiftOffset: tactic.phaseShiftOffset,
      targetRouteBand: tactic.targetRouteBand,
      jumpReactive: tactic.jumpReactive,
      state: 'dormant',
      btBranch: `X3:${tactic.tacticMode}`,
      speedMultiplier: 1,
      triggerRadiusBias: 0,
      predictedTargetX: node.x,
      predictionConfidence: 0.45,
      cooldownTimer: 0,
      priorities: defaultPrioritiesFor(node.personality),
      memory: {
        encounters: 0,
        avoidances: 0,
        deathsCaused: 0,
        lastObservedStyle: this.profile.playstyle,
        lastDecision: `প্রস্তুত (${tactic.tacticMode})`,
        lastDecisionTime: 0,
      },
      bossPhase: node.personality === 'boss' ? this.bossPhase : undefined,
    };
    this.trapNodes.set(node.id, built);
    return built;
  }

  clearTraps(): void {
    this.trapNodes.clear();
    this.networkBus = [];
    this.activeFocusTrapId = null;
  }

  getTrapNode(id: string): TrapNode | undefined {
    return this.trapNodes.get(id);
  }

  recordJump(px: number, levelTime: number): void {
    this.jumpTimes.push(levelTime);
    if (this.jumpTimes.length > 24) this.jumpTimes.shift();
    this.jumpStartX = px;
    this.pushActionCode('J');

    if (this.lastHazardCueTime !== null) {
      const react = levelTime - this.lastHazardCueTime;
      if (react > 0.05 && react < 2.2) {
        this.reactionSamples.push(react);
        if (this.reactionSamples.length > 10) this.reactionSamples.shift();
      }
      this.lastHazardCueTime = null;
    }
  }

  recordLanding(px: number, platCenterX?: number, platWidth?: number): void {
    if (this.jumpStartX !== null) {
      const dist = Math.abs(px - this.jumpStartX);
      if (dist > 8 && dist < 320) {
        this.jumpDistances.push(dist);
        if (this.jumpDistances.length > 16) this.jumpDistances.shift();
      }
      this.jumpStartX = null;
    }

    if (platCenterX !== undefined && platWidth !== undefined && platWidth > 16) {
      const playerCenter = px + 12;
      const offsetRatio = Math.abs(playerCenter - platCenterX) / (platWidth / 2);
      const accuracy = clamp(1 - offsetRatio * 0.75, 0.15, 1.0);
      this.landingAccuracySamples.push(accuracy);
      if (this.landingAccuracySamples.length > 16) this.landingAccuracySamples.shift();
    }
  }

  recordHazardCue(levelTime: number): void {
    this.lastHazardCueTime = levelTime;
  }

  recordCheckpoint(trusted: boolean): void {
    if (trusted) {
      this.checkpointInteractions += 1;
    } else {
      this.checkpointSkips += 1;
    }
  }

  recordTrapAvoided(trapId: string, trapKind: string, elapsedTime: number): void {
    if (this.avoidedTrapIds.has(trapId)) return;
    this.avoidedTrapIds.add(trapId);
    this.successfulAvoidanceKinds.push(trapKind);
    if (this.successfulAvoidanceKinds.length > 12) this.successfulAvoidanceKinds.shift();

    const node = this.trapNodes.get(trapId);
    if (!node) return;
    node.memory.avoidances += 1;
    node.memory.lastObservedStyle = this.profile.playstyle;

    // Personality evolution if a trap gets outplayed repeatedly
    if (node.memory.avoidances >= 1 && this.getIntelligenceStage() >= 3) {
      if (node.personality === 'hunter') {
        node.personality = 'predictor';
      } else if (node.personality === 'mimic' || node.personality === 'deception') {
        node.personality = 'phantom';
      } else if (node.personality === 'boss') {
        this.bossPhase = Math.min(3, this.bossPhase + 1);
        node.bossPhase = this.bossPhase;
      }
      node.priorities = defaultPrioritiesFor(node.personality);
      node.memory.lastDecision = `এড়ানো হয়েছে → ${node.personality} ভূমিকায় বিবর্তন`;
      this.logDecision(`#${trapId.slice(-5)}: এড়ানো হয়েছে → ${node.personality}`);
    }

    this.publishSignal({
      eventType: 'avoided',
      fromTrapId: node.id,
      fromPersonality: node.personality,
      groupId: node.groupId,
      x: node.x,
      observedStyle: this.profile.playstyle,
      predictedAction: this.currentPrediction.nextAction,
      habitNote: `প্লেয়ার ${trapKind} এড়িয়ে গেছে`,
      timestamp: elapsedTime,
    });
  }

  notifyBossPhase(phase: number, elapsedTime: number): void {
    this.bossPhase = clamp(Math.round(phase), 1, 3);
    for (const node of this.trapNodes.values()) {
      if (node.personality === 'boss' || node.kind === 'boss_sweeper') {
        node.bossPhase = this.bossPhase;
        node.memory.lastDecision = `বস ফেজ ${this.bossPhase} · প্লেয়ার অভ্যাস বিশ্লেষণ`;
      }
    }
    this.publishSignal({
      eventType: 'boss_phase',
      fromTrapId: 'boss_core',
      fromPersonality: 'boss',
      x: this.currentPrediction.predictedX,
      observedStyle: this.profile.playstyle,
      predictedAction: this.currentPrediction.nextAction,
      habitNote: `বস ফেজ ${this.bossPhase} সমন্বয় চালু`,
      timestamp: elapsedTime,
    });
    this.logDecision(`Boss AI → ফেজ ${this.bossPhase} সক্রিয় (${this.profile.playstyle})`);
  }

  recordDeath(reason: DeathReason, levelTime: number, x = 0, y = 0, trapId?: string): string {
    this.roundRetries += 1;
    this.attemptComboSeq += 1;

    // Snapshot current trap tactics & delays so next attempt rotates cleanly without repeating
    this.previousAttemptTactics.clear();
    this.previousAttemptDelays.clear();
    for (const node of this.trapNodes.values()) {
      this.previousAttemptTactics.set(node.id, node.tacticMode);
      this.previousAttemptDelays.set(node.id, node.activationDelaySec);
    }

    this.roundEliminationSpots.push({ x: Math.round(x), y: Math.round(y), reason });
    if (this.roundEliminationSpots.length > 12) this.roundEliminationSpots.shift();
    if (trapId) {
      this.failedTrapIdsInRound.add(trapId);
      const node = this.trapNodes.get(trapId);
      if (node) {
        node.memory.deathsCaused += 1;
        node.memory.lastDecision = `সফল অ্যাম্বুশ (${reason})`;
      }
    }

    this.profile.recentFailedReasons = [...this.profile.recentFailedReasons, reason].slice(-10);
    // Struggling protection: soften slightly after repeated fast deaths without removing challenge
    if (levelTime < 4.5) {
      this.profile.adaptiveDifficultyScore = clamp(this.profile.adaptiveDifficultyScore - 0.015, 0.22, 0.95);
    }
    this.evaluateCurrentBehavior(Math.max(1, levelTime));
    this.attemptCombinationId = `X3-L${this.roundLevelId}-A${this.attemptComboSeq}-${reason}-${this.profile.playstyle}`;
    this.logDecision(`Eliminated (${reason}) → নতুন কম্বো ${this.attemptCombinationId}`);
    this.saveProfile();
    return this.profile.lastAdaptationDecision;
  }

  finalizeRound(completed: boolean, levelTime: number, deathsThisLevel: number): void {
    this.evaluateCurrentBehavior(Math.max(1, levelTime));
    this.profile.roundsAnalyzed += 1;

    if (completed) {
      this.roundRetries = 0;
      this.profile.avgCompletionTimeSec = lerp(
        this.profile.avgCompletionTimeSec,
        clamp(levelTime, 5, 180),
        0.35
      );
      if (deathsThisLevel <= 1) {
        this.profile.adaptiveDifficultyScore = clamp(
          this.profile.adaptiveDifficultyScore + 0.09,
          0.22,
          0.95
        );
      } else if (deathsThisLevel <= 3) {
        this.profile.adaptiveDifficultyScore = clamp(
          this.profile.adaptiveDifficultyScore + 0.04,
          0.22,
          0.95
        );
      } else if (deathsThisLevel >= 7) {
        this.profile.adaptiveDifficultyScore = clamp(
          this.profile.adaptiveDifficultyScore - 0.08,
          0.22,
          0.95
        );
      }
    }

    this.profileVersion += 1;
    this.saveProfile();
  }

  private pushActionCode(code: string): void {
    if (this.lastActionCode === code && code !== 'J') return;
    this.lastActionCode = code;
    this.actionSequence.push(code);
    if (this.actionSequence.length > 14) this.actionSequence.shift();
  }

  private logDecision(msg: string): void {
    if (this.recentDecisions[this.recentDecisions.length - 1] === msg) return;
    this.recentDecisions.push(msg);
    if (this.recentDecisions.length > 8) this.recentDecisions.shift();
  }

  private publishSignal(sig: NetworkSignal): void {
    this.networkBus.push(sig);
    if (this.networkBus.length > 18) this.networkBus.shift();
    this.lastCoordStatus = `${sig.fromPersonality.toUpperCase()} → ${sig.habitNote}`;
  }

  /**
   * Throttled strategic & behavior tick (4Hz telemetry, ~6.6Hz trap network).
   * Never executes heavy per-frame logic.
   */
  tick(dt: number, input: LiveTelemetryInput): void {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

    // 1. Sample player movement at 4Hz (every 0.25s) into Layer 1 Short-Term Memory
    this.roundSampleTimer += dt;
    if (this.roundSampleTimer >= 0.25) {
      this.roundSampleTimer = 0;
      this.sampleCount += 1;

      this.shortTermSamples.push({
        t: input.elapsedTime,
        x: input.px,
        y: input.py,
        vx: input.pvx,
        vy: input.pvy,
        onGround: input.onGround,
      });
      // Decay old short-term observations (> 4.5s or > 16 entries)
      this.shortTermSamples = this.shortTermSamples
        .filter((s) => input.elapsedTime - s.t <= 4.5)
        .slice(-16);

      const absVx = Math.abs(input.pvx);
      if (absVx > 165) {
        this.runSamples += 1;
        this.pushActionCode('R');
      } else if (absVx < 18 && input.onGround) {
        this.waitSamples += 1;
        this.pushActionCode('W');
      }

      if (input.py < input.worldHeight * 0.56) {
        this.upperSamples += 1;
      }

      const sign = absVx > 30 ? Math.sign(input.pvx) : 0;
      if (sign !== 0 && this.lastMoveSign !== 0 && sign !== this.lastMoveSign) {
        this.dirChanges += 1;
        this.pushActionCode('B');
      }
      if (sign !== 0) this.lastMoveSign = sign;

      this.currentPrediction = this.predictNextMovement(input);

      if (this.sampleCount % 4 === 0) {
        this.evaluateCurrentBehavior(Math.max(1, input.levelTime));
      }
    }

    // 2. Strategic AI Trap Brain, Behaviour Trees & Collective Bus (~6.6Hz)
    this.strategyTimer += dt;
    if (this.strategyTimer >= 0.15) {
      const stratDt = this.strategyTimer;
      this.strategyTimer = 0;
      this.updateTrapNetwork(stratDt, input);
    }

    if (t0 > 0) {
      const elapsedMs = performance.now() - t0;
      this.lastTickMs = lerp(this.lastTickMs, elapsedMs, 0.25);
    }
  }

  /**
   * Probabilistic next-movement estimator (uses Short-Term Memory, jump cadence & momentum).
   * Explicitly probabilistic (confidence 0.35..0.91), never assumes perfect omniscience.
   */
  private predictNextMovement(input: LiveTelemetryInput): PredictionSummary {
    const playerCx = input.px + 12;
    const avgVx =
      this.shortTermSamples.length >= 2
        ? this.shortTermSamples.reduce((s, a) => s + a.vx, 0) / this.shortTermSamples.length
        : input.pvx;

    const movingDirection: -1 | 0 | 1 =
      Math.abs(input.pvx) > 25 ? (input.pvx > 0 ? 1 : -1) : 0;
    const jumpPhase: 'grounded' | 'rising' | 'falling' = input.onGround
      ? 'grounded'
      : input.pvy < 0
        ? 'rising'
        : 'falling';
    const preferredRoute: 'upper' | 'mid' | 'lower' =
      input.py < input.worldHeight * 0.44
        ? 'upper'
        : input.py > input.worldHeight * 0.68
          ? 'lower'
          : 'mid';

    // Estimate jump landing X when airborne using kinematic parabolic arc under base gravity (~1450 px/s^2)
    let predictedLandingX = playerCx + avgVx * 0.28;
    if (!input.onGround) {
      const approxRemainAirSec =
        input.pvy < 0 ? Math.min(0.62, (-input.pvy / 1450) * 1.9 + 0.14) : 0.26;
      predictedLandingX = playerCx + input.pvx * approxRemainAirSec;
    } else if (this.profile.habitFlags.jumpHabit) {
      predictedLandingX = playerCx + input.facing * clamp(this.profile.avgJumpDistancePx, 75, 195);
    }

    // Probability scores across candidate next actions
    let pRun = 0.28 + (Math.abs(avgVx) > 130 ? 0.32 : 0) + this.profile.runRatio * 0.2;
    let pJump = 0.2 + this.profile.jumpFrequencyPerSec * 0.22;
    let pWait = 0.14 + (Math.abs(input.pvx) < 18 && input.onGround ? 0.28 : 0) + this.profile.waitRatio * 0.18;
    let pBack = 0.1 + this.profile.directionChangeRate * 0.2;

    if (this.jumpTimes.length >= 2) {
      const sinceLastJump = input.levelTime - this.jumpTimes[this.jumpTimes.length - 1];
      if (Math.abs(sinceLastJump - this.profile.avgJumpIntervalSec) < 0.35 && input.onGround) {
        pJump += 0.26;
      }
    }
    if (!input.onGround) {
      pJump *= 0.45;
      pRun += 0.15;
    }

    const total = Math.max(0.01, pRun + pJump + pWait + pBack);
    const probs: Array<{ action: PredictedNextAction; p: number }> = [
      { action: 'run_forward', p: pRun / total },
      { action: 'jump', p: pJump / total },
      { action: 'wait', p: pWait / total },
      { action: 'backtrack', p: pBack / total },
    ];
    probs.sort((a, b) => b.p - a.p);

    const top = probs[0];
    const leadSec = clamp(0.2 + Math.abs(avgVx) / 1350, 0.18, 0.42);
    const predictedX =
      top.action === 'wait'
        ? playerCx
        : top.action === 'backtrack'
          ? playerCx - Math.sign(avgVx || input.facing) * 65
          : playerCx + avgVx * leadSec + (top.action === 'jump' ? input.facing * 26 : 0);

    return {
      nextAction: top.action,
      predictedX: Math.round(predictedX),
      confidence: clamp(0.35 + (top.p - 0.25) * 1.05, 0.35, 0.91),
      predictedLandingX: Math.round(predictedLandingX),
      jumpPhase,
      preferredRoute,
      movingDirection,
    };
  }

  private evaluateCurrentBehavior(levelDuration: number): void {
    if (this.sampleCount < 4) return;

    const curRunRatio = this.runSamples / this.sampleCount;
    const curWaitRatio = this.waitSamples / this.sampleCount;
    const curUpperPref = this.upperSamples / this.sampleCount;
    const curJumpFreq = this.jumpTimes.length / Math.max(2, levelDuration);
    const curDirRate = this.dirChanges / Math.max(2, levelDuration);

    let avgJumpInterval = this.profile.avgJumpIntervalSec;
    let jumpIntervalLowVar = false;
    if (this.jumpTimes.length >= 4) {
      const intervals: number[] = [];
      for (let i = 1; i < this.jumpTimes.length; i++) {
        intervals.push(this.jumpTimes[i] - this.jumpTimes[i - 1]);
      }
      const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const variance =
        intervals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / intervals.length;
      avgJumpInterval = mean;
      jumpIntervalLowVar = Math.sqrt(variance) < 0.28 && mean < 2.2;
    }

    const avgJumpDist =
      this.jumpDistances.length > 0
        ? this.jumpDistances.reduce((a, b) => a + b, 0) / this.jumpDistances.length
        : this.profile.avgJumpDistancePx;

    const avgLandAcc =
      this.landingAccuracySamples.length > 0
        ? this.landingAccuracySamples.reduce((a, b) => a + b, 0) / this.landingAccuracySamples.length
        : this.profile.landingAccuracy;

    const avgReact =
      this.reactionSamples.length > 0
        ? this.reactionSamples.reduce((a, b) => a + b, 0) / this.reactionSamples.length
        : this.profile.avgReactionTimeSec;

    // Detect repeating 2-char or 3-char action loops (e.g. R-J-R-J)
    const seq = this.actionSequence.join('');
    let repeatedPattern = false;
    if (seq.length >= 6) {
      const tail2 = seq.slice(-2);
      const prev2 = seq.slice(-4, -2);
      const prev2b = seq.slice(-6, -4);
      if (tail2 === prev2 && prev2 === prev2b) repeatedPattern = true;
    }

    // Exponential moving average into Layer 4 Long-Term Memory (bounded decay)
    const alpha = 0.28;
    this.profile.runRatio = lerp(this.profile.runRatio, curRunRatio, alpha);
    this.profile.waitRatio = lerp(this.profile.waitRatio, curWaitRatio, alpha);
    this.profile.upperRoutePreference = lerp(this.profile.upperRoutePreference, curUpperPref, alpha);
    this.profile.jumpFrequencyPerSec = lerp(this.profile.jumpFrequencyPerSec, curJumpFreq, alpha);
    this.profile.avgJumpIntervalSec = lerp(this.profile.avgJumpIntervalSec, avgJumpInterval, alpha);
    this.profile.avgJumpDistancePx = lerp(this.profile.avgJumpDistancePx, avgJumpDist, alpha);
    this.profile.landingAccuracy = lerp(this.profile.landingAccuracy, avgLandAcc, alpha);
    this.profile.directionChangeRate = lerp(this.profile.directionChangeRate, curDirRate, alpha);
    this.profile.avgReactionTimeSec = lerp(this.profile.avgReactionTimeSec, avgReact, alpha);

    if (this.checkpointInteractions + this.checkpointSkips > 0) {
      const trust = this.checkpointInteractions / (this.checkpointInteractions + this.checkpointSkips);
      this.profile.checkpointTrustScore = lerp(this.profile.checkpointTrustScore, trust, 0.35);
    }

    const flags = {
      jumpHabit: this.profile.jumpFrequencyPerSec > 0.68 || jumpIntervalLowVar,
      runningHabit: this.profile.runRatio > 0.58 && this.profile.directionChangeRate < 0.45,
      waitingHabit: this.profile.waitRatio > 0.27,
      routeHabit: this.profile.upperRoutePreference > 0.64 || this.profile.upperRoutePreference < 0.32,
      predictablePattern: repeatedPattern || (jumpIntervalLowVar && this.profile.runRatio > 0.5),
    };
    this.profile.habitFlags = flags;

    let playstyle: PlayerPlaystyleClass = 'balanced';
    if (flags.predictablePattern) playstyle = 'pattern_locked';
    else if (flags.runningHabit && !flags.waitingHabit) playstyle = 'sprinter';
    else if (flags.jumpHabit) playstyle = 'hopper';
    else if (flags.waitingHabit) playstyle = 'hesitant';
    this.profile.playstyle = playstyle;
    this.profile.recentPatternSignature = seq.slice(-6) || playstyle;

    if (flags.predictablePattern) {
      this.profile.lastAdaptationDecision = 'পুনরাবৃত্ত ছন্দ ধরা পড়েছে → মিশ্র টাইমিং ও ছাদ-ফাঁদ সক্রিয়';
    } else if (flags.runningHabit) {
      this.profile.lastAdaptationDecision = 'একটানা দৌড় শনাক্ত → থামানো গর্ত ও গতির চ্যালেঞ্জ';
    } else if (flags.jumpHabit) {
      this.profile.lastAdaptationDecision = 'অতিরিক্ত লাফ শনাক্ত → উঁচু ব্লক ও টাইমিং প্ল্যাটফর্ম';
    } else if (flags.waitingHabit) {
      this.profile.lastAdaptationDecision = 'অপেক্ষার অভ্যাস শনাক্ত → ক্ষণস্থায়ী সেতু ও প্রহরী ফাঁদ';
    } else if (flags.routeHabit) {
      this.profile.lastAdaptationDecision = 'একই রুট পছন্দ শনাক্ত → বিকল্প রুট অদলবদল';
    } else {
      this.profile.lastAdaptationDecision = 'সুষম খেলার ধরন → বহুমুখী এআই সমন্বয়';
    }
  }

  private updateTrapNetwork(dt: number, input: LiveTelemetryInput): void {
    const playerCx = input.px + 12;
    const style = this.profile.playstyle;
    const stage = this.getIntelligenceStage();
    const pred = this.currentPrediction;

    // Prune stale network signals (> 6s old)
    this.networkBus = this.networkBus.filter((s) => input.elapsedTime - s.timestamp < 6.0);

    let closestNode: TrapNode | null = null;
    let closestDist = Infinity;

    for (const node of this.trapNodes.values()) {
      if (node.cooldownTimer > 0) {
        node.cooldownTimer = Math.max(0, node.cooldownTimer - dt);
      }

      const trapCx = node.x + node.w / 2;
      const dist = Math.abs(trapCx - playerCx);

      if (dist > 540) {
        node.state = 'dormant';
        node.btBranch = 'BT:DormantSleep';
        continue;
      }

      if (dist < closestDist) {
        closestDist = dist;
        closestNode = node;
      }

      // Check incoming trap-to-trap coordination signals (active from Stage 1+ in X.3)
      const inboundSignal = this.networkBus.find(
        (sig) =>
          sig.fromTrapId !== node.id &&
          ((node.groupId && sig.groupId === node.groupId) ||
            Math.abs(node.x - sig.x) < 380)
      );

      const jumpLandingTargetX = pred.predictedLandingX ?? pred.predictedX;
      node.predictedTargetX = node.jumpReactive ? jumpLandingTargetX : pred.predictedX;
      node.predictionConfidence = pred.confidence;
      if (dist < 220) {
        node.memory.encounters = Math.max(node.memory.encounters, 1);
      }

      // Compute X.3 tactic bias cleanly before personality evaluation
      const retryBias = Math.min(0.14, this.roundRetries * 0.03);
      let tacticSpeedAdj = 1;
      let tacticRadiusAdj = 0;
      if (node.tacticMode === 'jump_reactive' && pred.jumpPhase !== 'grounded') {
        tacticRadiusAdj += 16;
        tacticSpeedAdj += 0.1;
      } else if (node.tacticMode === 'route_trap' && node.targetRouteBand !== 'any') {
        if (pred.preferredRoute === node.targetRouteBand) {
          tacticRadiusAdj += 14;
          tacticSpeedAdj += 0.08;
        }
      } else if (node.tacticMode === 'adaptive_shift') {
        const shiftWave = Math.sin(input.elapsedTime * 2.2 + node.phaseShiftOffset);
        tacticSpeedAdj += shiftWave * 0.12 + retryBias * 0.4;
      } else if (node.tacticMode === 'fake_harmless') {
        tacticRadiusAdj -= 8;
      }

      // Evaluate Utility AI + Personality-specific Behaviour Tree (strictly within fairness bounds)
      switch (node.personality) {
        case 'hunter': {
          if (style === 'sprinter' || pred.nextAction === 'run_forward') {
            node.triggerRadiusBias = clamp(14 + tacticRadiusAdj, -14, 24);
            node.speedMultiplier = clamp((1.12 + retryBias * 0.3) * tacticSpeedAdj, 0.85, 1.25);
            node.btBranch = `X3:HunterChase(${node.tacticMode})`;
          } else if (style === 'hesitant' || pred.nextAction === 'wait') {
            node.triggerRadiusBias = clamp(-10 + tacticRadiusAdj, -14, 20);
            node.speedMultiplier = clamp(0.96 * tacticSpeedAdj, 0.85, 1.25);
            node.btBranch = `X3:HunterAmbush(${node.tacticMode})`;
          } else {
            node.triggerRadiusBias = clamp(5 + tacticRadiusAdj, -14, 22);
            node.speedMultiplier = clamp(1.05 * tacticSpeedAdj, 0.85, 1.25);
            node.btBranch = `X3:HunterStalk(${node.tacticMode})`;
          }
          node.state = dist < 145 ? 'primed' : 'observing';
          break;
        }

        case 'mimic':
        case 'deception': {
          node.triggerRadiusBias = clamp((style === 'pattern_locked' ? 6 : 0) + tacticRadiusAdj, -14, 20);
          node.speedMultiplier = clamp(1.0 * tacticSpeedAdj, 0.85, 1.25);
          node.btBranch =
            this.profile.checkpointTrustScore > 0.65
              ? `X3:MimicBait(${node.tacticMode})`
              : `X3:MimicFeint(${node.tacticMode})`;
          node.state = dist < 170 ? 'primed' : 'observing';
          break;
        }

        case 'phantom': {
          const phaseWave = Math.sin(input.elapsedTime * 2.1 + node.phaseShiftOffset);
          node.triggerRadiusBias = clamp((phaseWave > 0.2 ? 12 : -6) + tacticRadiusAdj, -14, 22);
          node.speedMultiplier = clamp((1.0 + phaseWave * 0.14) * tacticSpeedAdj, 0.85, 1.25);
          node.btBranch = `X3:PhantomShift(${node.tacticMode})`;
          node.state = dist < 175 ? 'predicting' : 'observing';
          break;
        }

        case 'predictor': {
          const predDist = Math.abs(trapCx - node.predictedTargetX);
          const usesPrediction = pred.confidence >= 0.45;
          node.state = (usesPrediction ? predDist < 135 : dist < 130) ? 'predicting' : 'observing';
          node.triggerRadiusBias = clamp(
            (pred.nextAction === 'jump' || pred.jumpPhase !== 'grounded' || style === 'hopper' ? 16 : 4) +
              tacticRadiusAdj,
            -12,
            24
          );
          node.speedMultiplier = clamp(
            (1 + this.profile.adaptiveDifficultyScore * 0.22) * tacticSpeedAdj,
            0.9,
            1.25
          );
          node.btBranch = usesPrediction ? `X3:LandingLock(${node.tacticMode})` : 'X3:PredictorScan';
          break;
        }

        case 'guardian': {
          if (inboundSignal) {
            node.state = 'coordinating';
            node.coordinatedBy = inboundSignal.fromTrapId;
            node.observedStyle = inboundSignal.observedStyle;
            node.btBranch =
              inboundSignal.eventType === 'avoided'
                ? 'X3:GuardianRelayIntercept'
                : 'X3:GuardianCoordinatedPinch';

            if (inboundSignal.observedStyle === 'sprinter' || inboundSignal.predictedAction === 'run_forward') {
              node.speedMultiplier = clamp(1.18 * tacticSpeedAdj, 0.88, 1.25);
              node.triggerRadiusBias = clamp(14 + tacticRadiusAdj, -12, 24);
            } else if (inboundSignal.observedStyle === 'hopper' || inboundSignal.predictedAction === 'jump') {
              node.speedMultiplier = clamp(1.1 * tacticSpeedAdj, 0.88, 1.25);
              node.triggerRadiusBias = clamp(10 + tacticRadiusAdj, -12, 24);
            } else {
              node.speedMultiplier = clamp(0.98 * tacticSpeedAdj, 0.85, 1.25);
            }
            node.memory.lastDecision = `${inboundSignal.fromTrapId.slice(-5)} এর সাথে X.3 সমন্বয়`;
          } else {
            node.state = dist < 195 ? 'observing' : 'dormant';
            node.btBranch = `X3:GuardianWatch(${node.tacticMode})`;
          }
          break;
        }

        case 'intelligent_platform': {
          if (style === 'sprinter') {
            node.speedMultiplier = clamp(1.16 * tacticSpeedAdj, 0.86, 1.25);
            node.btBranch = `X3:SmartBridgeRush(${node.tacticMode})`;
          } else if (style === 'hesitant') {
            node.speedMultiplier = clamp(0.92 * tacticSpeedAdj, 0.85, 1.2);
            node.btBranch = `X3:SmartBridgeShift(${node.tacticMode})`;
          } else {
            node.speedMultiplier = clamp(1.05 * tacticSpeedAdj, 0.85, 1.25);
            node.btBranch = `X3:SmartBridgeSync(${node.tacticMode})`;
          }
          node.state = dist < 225 ? 'executing' : 'observing';
          break;
        }

        case 'boss': {
          const phaseFactor = 1 + (this.bossPhase - 1) * 0.08;
          const antiHabitBias =
            this.profile.habitFlags.jumpHabit && pred.nextAction === 'jump'
              ? 14
              : this.profile.habitFlags.runningHabit
                ? 10
                : 4;
          node.bossPhase = this.bossPhase;
          node.triggerRadiusBias = clamp(antiHabitBias + tacticRadiusAdj, -10, 24);
          node.speedMultiplier = clamp(
            phaseFactor * (0.98 + this.profile.adaptiveDifficultyScore * 0.14) * tacticSpeedAdj,
            0.92,
            1.25
          );
          node.state = inboundSignal || dist < 245 ? 'coordinating' : 'predicting';
          node.btBranch = `X3:BossPhase${this.bossPhase}(${node.tacticMode})`;
          break;
        }

        case 'chaos': {
          const wave = Math.sin(input.elapsedTime * 1.9 + node.phaseShiftOffset);
          node.speedMultiplier = clamp((1.0 + wave * 0.16) * tacticSpeedAdj, 0.85, 1.25);
          node.triggerRadiusBias = clamp(6 + tacticRadiusAdj, -12, 22);
          node.state = dist < 195 ? 'executing' : 'observing';
          node.btBranch = stage >= 6 ? `X3:ChaosCombo(${node.tacticMode})` : `X3:ChaosShift(${node.tacticMode})`;
          break;
        }
      }
    }

    this.activeFocusTrapId = closestNode?.id ?? null;
  }

  /**
   * Event-driven trap activation: NEVER permanently suppresses or drops trap activation.
   * Logs encounter, triggers collective bus relay for nearby traps, and keeps X.3 combo live.
   */
  notifyTrapTriggered(trapId: string, elapsedTime: number): boolean {
    this.activatedTrapIds.add(trapId);
    const node = this.trapNodes.get(trapId);
    if (!node) return true;

    node.state = 'executing';
    node.cooldownTimer = 0.85;
    node.memory.encounters += 1;
    node.memory.lastDecision = `সক্রিয় (${node.btBranch})`;
    node.memory.lastDecisionTime = elapsedTime;

    this.publishSignal({
      eventType: 'triggered',
      fromTrapId: node.id,
      fromPersonality: node.personality,
      groupId: node.groupId,
      x: node.x,
      observedStyle: this.profile.playstyle,
      predictedAction: this.currentPrediction.nextAction,
      habitNote: this.profile.lastAdaptationDecision,
      timestamp: elapsedTime,
    });

    this.logDecision(`#${node.id.slice(-5)} (${node.personality}/${node.tacticMode})`);
    return true;
  }

  getActiveSignals(): NetworkSignal[] {
    return this.networkBus;
  }

  getMemoryLayersStatus(): MemoryLayersStatus {
    return {
      shortTermSamples: this.shortTermSamples.length,
      levelTrapsActivated: this.activatedTrapIds.size,
      levelTrapsAvoided: this.avoidedTrapIds.size,
      roundRetries: this.roundRetries,
      longTermRounds: this.profile.roundsAnalyzed,
    };
  }

  /**
   * DEVIL BRAIN X.4: Selects a non-repeating, level-appropriate combination of
   * Optical Illusions and Environmental Physics Pranks tailored to player style.
   */
  selectPrankPlanX4(levelId: number, attemptSeq = this.attemptComboSeq): PrankPlanX4Summary {
    const safeLevel = Math.max(1, Math.floor(levelId));
    const safeAttempt = Math.max(1, Math.floor(attemptSeq));
    const soften = this.roundRetries >= 5 || this.profile.adaptiveDifficultyScore < 0.34;
    const style = this.profile.playstyle;

    const physicsPool: PhysicsPrankFlavor[] =
      safeLevel === 1
        ? ['bending_platform', 'bouncy_surface']
        : safeLevel === 2
          ? ['bending_platform', 'tilting_platform', 'slippery_surface', 'bouncy_surface', 'rolling_boulder']
          : [
              'tilting_platform',
              'bending_platform',
              'delayed_move',
              'slippery_surface',
              'bouncy_surface',
              'timed_shift',
              'low_gravity',
              ...(soften ? [] : (['high_gravity'] as PhysicsPrankFlavor[])),
              'gravity_illusion',
              'rolling_boulder',
              'bouncy_orb',
              'ricochet_crate',
            ];

    // Weight illusion selection subtly by detected playstyle while cycling cleanly across all 12 types
    const illusionPool: OpticalIllusionType[] =
      safeLevel === 1
        ? ['false_shadow', 'fake_safe_visual', 'moving_background']
        : [...ALL_OPTICAL_ILLUSION_TYPES];

    const illusionCount = safeLevel === 1 ? 2 : safeLevel <= 3 ? 2 : soften ? 2 : 3;
    const physicsCount = safeLevel === 1 ? 1 : safeLevel <= 3 ? 2 : 3;

    // Try up to 8 deterministic shifts so consecutive attempts NEVER share the exact same combo
    let chosenIllusions: OpticalIllusionType[] = [];
    let chosenPhysics: PhysicsPrankFlavor[] = [];
    let signature = '';

    for (let tryOffset = 0; tryOffset < 10; tryOffset++) {
      const seed = safeLevel * 47 + safeAttempt * 31 + tryOffset * 17 + this.roundRetries * 7;
      const illPick: OpticalIllusionType[] = [];
      for (let i = 0; i < illusionCount; i++) {
        const bias =
          style === 'sprinter' && i === 0
            ? (safeAttempt + tryOffset) % 2 === 0
              ? 'fake_distance'
              : 'false_exit_visual'
            : style === 'hopper' && i === 0
              ? 'disappearing_visual'
              : illusionPool[(seed + i * 5) % illusionPool.length];
        if (!illPick.includes(bias)) {
          illPick.push(bias);
        } else {
          illPick.push(illusionPool[(seed + i * 7 + 3) % illusionPool.length]);
        }
      }

      const physPick: PhysicsPrankFlavor[] = [];
      for (let i = 0; i < physicsCount; i++) {
        const pf = physicsPool[(seed + i * 3 + 1) % physicsPool.length];
        if (!physPick.includes(pf)) {
          physPick.push(pf);
        } else {
          physPick.push(physicsPool[(seed + i * 5 + 2) % physicsPool.length]);
        }
      }

      const sig = `${illPick.join('+')}|${physPick.join('+')}`;
      if (!this.recentX4ComboSignatures.includes(sig) || tryOffset === 9) {
        chosenIllusions = illPick;
        chosenPhysics = physPick;
        signature = sig;
        break;
      }
    }

    this.recentX4ComboSignatures.push(signature);
    if (this.recentX4ComboSignatures.length > 6) {
      this.recentX4ComboSignatures.shift();
    }

    const comboId = `X4-L${safeLevel}-A${safeAttempt}-${(chosenIllusions[0] ?? 'none').slice(0, 6)}`;
    const multiStageNoteBn = soften
      ? 'সহনশীল মায়া ও পদার্থবিজ্ঞান চক্রান্ত সক্রিয়'
      : chosenIllusions.includes('false_exit_visual')
        ? 'মায়াবী নকল দরজা + পরিবেশগত পদার্থবিজ্ঞান জুটি'
        : chosenPhysics.includes('low_gravity') || chosenPhysics.includes('high_gravity')
          ? 'অভিকর্ষ বিভ্রম ও দৃশ্যমান ধাঁধার সমন্বয়'
          : 'বহু-ধাপের অপটিক্যাল ইলুশন ও প্ল্যাটফর্ম চক্রান্ত';

    this.activePrankPlanX4 = {
      comboId,
      activeIllusions: chosenIllusions,
      activePhysicsPranks: chosenPhysics,
      multiStageNoteBn,
    };
    return this.activePrankPlanX4;
  }

  getActivePrankPlanX4(): PrankPlanX4Summary {
    return this.activePrankPlanX4;
  }

  getDebugSnapshot(): AIDebugSnapshot {
    const focus = this.activeFocusTrapId ? this.trapNodes.get(this.activeFocusTrapId) : undefined;
    const f = this.profile.habitFlags;
    const activeHabits: string[] = [];
    if (f.jumpHabit) activeHabits.push('জাম্প');
    if (f.runningHabit) activeHabits.push('দৌড়');
    if (f.waitingHabit) activeHabits.push('অপেক্ষা');
    if (f.routeHabit) activeHabits.push('নির্দিষ্ট রুট');
    if (f.predictablePattern) activeHabits.push('পুনরাবৃত্ত ছন্দ');

    const stage = this.getIntelligenceStage();
    let activeNodesCount = 0;
    for (const n of this.trapNodes.values()) {
      if (n.state !== 'dormant') activeNodesCount += 1;
    }

    return {
      activeTrapPersonality: focus ? focus.personality : 'observing_network',
      activeTrapState: focus ? focus.state : 'dormant',
      activeBehaviourBranch: focus?.btBranch ?? 'X3:NetworkScan',
      attemptCombinationId: this.attemptCombinationId,
      intelligenceStage: stage,
      intelligenceStageLabel: INTELLIGENCE_STAGE_LABELS[stage],
      playerClassification: this.profile.playstyle,
      difficultyScore: this.profile.adaptiveDifficultyScore,
      adaptationDecision: this.profile.lastAdaptationDecision,
      coordinationStatus: this.lastCoordStatus,
      habitSummary: activeHabits.length > 0 ? activeHabits.join(' · ') : 'কোনো নির্দিষ্ট অভ্যাস নেই',
      networkSignalsCount: this.networkBus.length,
      prediction: this.getPrediction(),
      memoryStatus: this.getMemoryLayersStatus(),
      recentDecisions: [...this.recentDecisions],
      bossPhase: this.bossPhase,
      perfTickMs: Number(this.lastTickMs.toFixed(3)),
      activeNodesCount,
      profile: { ...this.profile, habitFlags: { ...this.profile.habitFlags } },
      prankPlanX4: {
        ...this.activePrankPlanX4,
        activeIllusions: [...this.activePrankPlanX4.activeIllusions],
        activePhysicsPranks: [...this.activePrankPlanX4.activePhysicsPranks],
      },
    };
  }
}

export const devilBrain = new DevilBrainSystem();
