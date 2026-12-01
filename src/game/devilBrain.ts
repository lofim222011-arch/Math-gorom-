import type {
  AIDebugSnapshot,
  DeathReason,
  PlayerBehaviorProfile,
  PlayerPlaystyleClass,
  TrapBrainState,
  TrapPersonality,
} from './types';

const BRAIN_STORAGE_KEY = 'matha_gorom_devil_brain_profile';

export const DEFAULT_BEHAVIOR_PROFILE: PlayerBehaviorProfile = {
  roundsAnalyzed: 0,
  jumpFrequencyPerSec: 0.45,
  avgJumpIntervalSec: 1.4,
  avgJumpDistancePx: 120,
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

export interface TrapNode {
  id: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  personality: TrapPersonality;
  state: TrapBrainState;
  groupId?: string;
  speedMultiplier: number;
  triggerRadiusBias: number;
  predictedTargetX: number;
  coordinatedBy?: string;
  cooldownTimer: number;
  observedStyle?: PlayerPlaystyleClass;
}

export interface NetworkSignal {
  fromTrapId: string;
  groupId?: string;
  x: number;
  observedStyle: PlayerPlaystyleClass;
  habitNote: string;
  timestamp: number;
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

class DevilBrainSystem {
  private profile: PlayerBehaviorProfile;
  private profileVersion = 1;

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
  private actionSequence: string[] = [];
  private lastActionCode = '';
  private lastHazardCueTime: number | null = null;
  private reactionSamples: number[] = [];
  private checkpointInteractions = 0;
  private checkpointSkips = 0;

  // Active trap network for current level
  private trapNodes = new Map<string, TrapNode>();
  private networkBus: NetworkSignal[] = [];
  private activeFocusTrapId: string | null = null;
  private lastCoordStatus = 'নিষ্ক্রিয় (কোনো সিগন্যাল নেই)';
  private lastGlobalTriggerTime = -10;

  constructor() {
    this.profile = this.loadProfile();
  }

  private loadProfile(): PlayerBehaviorProfile {
    try {
      const raw = localStorage.getItem(BRAIN_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_BEHAVIOR_PROFILE, habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags } };
      const parsed = JSON.parse(raw) as Partial<PlayerBehaviorProfile>;
      return {
        ...DEFAULT_BEHAVIOR_PROFILE,
        ...parsed,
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
      localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }

  getProfile(): PlayerBehaviorProfile {
    return this.profile;
  }

  getProfileVersion(): number {
    return this.profileVersion;
  }

  resetProfile(): void {
    this.profile = {
      ...DEFAULT_BEHAVIOR_PROFILE,
      habitFlags: { ...DEFAULT_BEHAVIOR_PROFILE.habitFlags },
      recentFailedReasons: [],
    };
    this.profileVersion += 1;
    this.saveProfile();
  }

  beginLevelSession(): void {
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
    this.actionSequence = [];
    this.lastActionCode = '';
    this.lastHazardCueTime = null;
    this.reactionSamples = [];
    this.checkpointInteractions = 0;
    this.checkpointSkips = 0;
    this.networkBus = [];
    this.activeFocusTrapId = null;
    this.lastCoordStatus = 'ফাঁদ নেটওয়ার্ক পর্যবেক্ষণে...';
    this.lastGlobalTriggerTime = -10;
  }

  registerTrap(node: Omit<TrapNode, 'state' | 'speedMultiplier' | 'triggerRadiusBias' | 'predictedTargetX' | 'cooldownTimer'>): TrapNode {
    const built: TrapNode = {
      ...node,
      state: 'dormant',
      speedMultiplier: 1,
      triggerRadiusBias: 0,
      predictedTargetX: node.x,
      cooldownTimer: 0,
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
      if (react > 0.05 && react < 2.0) {
        this.reactionSamples.push(react);
        if (this.reactionSamples.length > 10) this.reactionSamples.shift();
      }
      this.lastHazardCueTime = null;
    }
  }

  recordLanding(px: number): void {
    if (this.jumpStartX !== null) {
      const dist = Math.abs(px - this.jumpStartX);
      if (dist > 8 && dist < 320) {
        this.jumpDistances.push(dist);
        if (this.jumpDistances.length > 16) this.jumpDistances.shift();
      }
      this.jumpStartX = null;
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

  recordDeath(reason: DeathReason, levelTime: number): string {
    this.profile.recentFailedReasons = [...this.profile.recentFailedReasons, reason].slice(-10);
    // Struggling protection: soften slightly after repeated fast deaths without removing challenge
    if (levelTime < 4.5) {
      this.profile.adaptiveDifficultyScore = clamp(this.profile.adaptiveDifficultyScore - 0.015, 0.22, 0.95);
    }
    this.evaluateCurrentBehavior(Math.max(1, levelTime));
    this.saveProfile();
    return this.profile.lastAdaptationDecision;
  }

  finalizeRound(completed: boolean, levelTime: number, deathsThisLevel: number): void {
    this.evaluateCurrentBehavior(Math.max(1, levelTime));
    this.profile.roundsAnalyzed += 1;

    if (completed) {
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

  /**
   * Throttled strategic & behavior tick (runs every 0.15s–0.25s, never per-frame)
   */
  tick(dt: number, input: LiveTelemetryInput): void {
    // 1. Sample player movement at 4Hz (every 0.25s)
    this.roundSampleTimer += dt;
    if (this.roundSampleTimer >= 0.25) {
      this.roundSampleTimer = 0;
      this.sampleCount += 1;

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

      if (this.sampleCount % 4 === 0) {
        this.evaluateCurrentBehavior(Math.max(1, input.levelTime));
      }
    }

    // 2. Strategic AI Trap Brain & Network Coordination tick (~6.6Hz)
    this.strategyTimer += dt;
    if (this.strategyTimer >= 0.15) {
      const stratDt = this.strategyTimer;
      this.strategyTimer = 0;
      this.updateTrapNetwork(stratDt, input);
    }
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

    // Exponential moving average into persistent cross-round memory
    const alpha = 0.28;
    this.profile.runRatio = lerp(this.profile.runRatio, curRunRatio, alpha);
    this.profile.waitRatio = lerp(this.profile.waitRatio, curWaitRatio, alpha);
    this.profile.upperRoutePreference = lerp(this.profile.upperRoutePreference, curUpperPref, alpha);
    this.profile.jumpFrequencyPerSec = lerp(this.profile.jumpFrequencyPerSec, curJumpFreq, alpha);
    this.profile.avgJumpIntervalSec = lerp(this.profile.avgJumpIntervalSec, avgJumpInterval, alpha);
    this.profile.avgJumpDistancePx = lerp(this.profile.avgJumpDistancePx, avgJumpDist, alpha);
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

    // Classify dominant playstyle
    let playstyle: PlayerPlaystyleClass = 'balanced';
    if (flags.predictablePattern) playstyle = 'pattern_locked';
    else if (flags.runningHabit && !flags.waitingHabit) playstyle = 'sprinter';
    else if (flags.jumpHabit) playstyle = 'hopper';
    else if (flags.waitingHabit) playstyle = 'hesitant';
    this.profile.playstyle = playstyle;
    this.profile.recentPatternSignature = seq.slice(-6) || playstyle;

    // Human-readable adaptation decision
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

    // Prune stale network signals (> 6s old)
    this.networkBus = this.networkBus.filter((s) => input.elapsedTime - s.timestamp < 6.0);

    let closestNode: TrapNode | null = null;
    let closestDist = Infinity;

    for (const node of this.trapNodes.values()) {
      if (node.cooldownTimer > 0) {
        node.cooldownTimer = Math.max(0, node.cooldownTimer - dt);
      }

      const trapCx = node.x + node.w / 2;
      const dx = trapCx - playerCx;
      const dist = Math.abs(dx);

      // Only run full AI state transitions for nearby active-region traps (< 540px)
      if (dist > 540) {
        node.state = 'dormant';
        continue;
      }

      if (dist < closestDist) {
        closestDist = dist;
        closestNode = node;
      }

      // Check incoming trap-to-trap coordination signals
      const inboundSignal = this.networkBus.find(
        (sig) =>
          sig.fromTrapId !== node.id &&
          ((node.groupId && sig.groupId === node.groupId) || (node.x > sig.x + 60 && node.x - sig.x < 460))
      );

      // Finite-State Machine per Trap Personality (always capped inside fairness bounds!)
      const leadSeconds = clamp(0.18 + Math.abs(input.pvx) / 1400, 0.18, 0.36);
      node.predictedTargetX = playerCx + input.pvx * leadSeconds;

      switch (node.personality) {
        case 'hunter': {
          // Adjusts trigger sensitivity based on player rush vs hesitation, never unfair
          if (style === 'sprinter') {
            node.triggerRadiusBias = 16;
            node.speedMultiplier = 1.15;
          } else if (style === 'hesitant') {
            // Waits slightly longer before snapping so bait-stepping doesn't trick it immediately
            node.triggerRadiusBias = -12;
            node.speedMultiplier = 0.96;
          } else {
            node.triggerRadiusBias = 4;
            node.speedMultiplier = 1.05;
          }
          node.state = dist < 135 ? 'primed' : 'observing';
          break;
        }
        case 'predictor': {
          // Uses predicted landing/trajectory position
          const predDist = Math.abs(trapCx - node.predictedTargetX);
          node.state = predDist < 120 ? 'predicting' : 'observing';
          node.triggerRadiusBias = style === 'hopper' || style === 'sprinter' ? 14 : 0;
          node.speedMultiplier = clamp(1 + this.profile.adaptiveDifficultyScore * 0.22, 0.95, 1.24);
          break;
        }
        case 'intelligent_platform': {
          // Adapts moving/rotating/phasing tempo smoothly (within 0.85x..1.25x fairness bounds)
          if (style === 'sprinter') {
            node.speedMultiplier = 1.18;
          } else if (style === 'hesitant') {
            node.speedMultiplier = 0.9;
          } else {
            node.speedMultiplier = 1.05;
          }
          node.state = dist < 210 ? 'executing' : 'observing';
          break;
        }
        case 'deception': {
          node.triggerRadiusBias = 0;
          node.speedMultiplier = 1.0;
          node.state = dist < 165 ? 'primed' : 'observing';
          break;
        }
        case 'guardian': {
          if (inboundSignal) {
            node.state = 'coordinating';
            node.coordinatedBy = inboundSignal.fromTrapId;
            node.observedStyle = inboundSignal.observedStyle;
            // Complementary response to previous trap's observation!
            if (inboundSignal.observedStyle === 'sprinter') {
              node.speedMultiplier = 1.18;
              node.triggerRadiusBias = 12;
            } else if (inboundSignal.observedStyle === 'hopper') {
              node.speedMultiplier = 1.08;
              node.triggerRadiusBias = 8;
            } else {
              node.speedMultiplier = 0.95;
            }
          } else {
            node.state = dist < 180 ? 'observing' : 'dormant';
          }
          break;
        }
        case 'chaos': {
          // Deterministic bounded variation scaled safely
          const wave = Math.sin(input.elapsedTime * 1.9 + node.x * 0.02);
          node.speedMultiplier = clamp(1.0 + wave * 0.16, 0.85, 1.24);
          node.state = dist < 190 ? 'executing' : 'observing';
          break;
        }
      }
    }

    this.activeFocusTrapId = closestNode?.id ?? null;
  }

  /**
   * Called when a trap activates/erupts so it can stagger simultaneous activations
   * and share player observations with downstream traps.
   */
  notifyTrapTriggered(trapId: string, elapsedTime: number): boolean {
    const node = this.trapNodes.get(trapId);
    // Fairness guard: prevent simultaneous lockouts in < 0.06s unless explicitly linked
    if (elapsedTime - this.lastGlobalTriggerTime < 0.05 && node?.personality !== 'guardian') {
      return false;
    }
    this.lastGlobalTriggerTime = elapsedTime;

    if (!node) return true;
    node.state = 'executing';
    node.cooldownTimer = 1.4;

    const signal: NetworkSignal = {
      fromTrapId: node.id,
      groupId: node.groupId,
      x: node.x,
      observedStyle: this.profile.playstyle,
      habitNote: this.profile.lastAdaptationDecision,
      timestamp: elapsedTime,
    };
    this.networkBus.push(signal);
    if (this.networkBus.length > 16) this.networkBus.shift();

    this.lastCoordStatus = `ফাঁদ #${node.id.slice(-6)} → পরবর্তী ফাঁদে সিগন্যাল পাঠিয়েছে (${this.profile.playstyle})`;
    return true;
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

    return {
      activeTrapPersonality: focus ? focus.personality : 'observing_network',
      activeTrapState: focus ? focus.state : 'dormant',
      playerClassification: this.profile.playstyle,
      difficultyScore: this.profile.adaptiveDifficultyScore,
      adaptationDecision: this.profile.lastAdaptationDecision,
      coordinationStatus: this.lastCoordStatus,
      habitSummary: activeHabits.length > 0 ? activeHabits.join(' · ') : 'কোনো নির্দিষ্ট অভ্যাস নেই',
      networkSignalsCount: this.networkBus.length,
      profile: { ...this.profile, habitFlags: { ...this.profile.habitFlags } },
    };
  }
}

export const devilBrain = new DevilBrainSystem();
