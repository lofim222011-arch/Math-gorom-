import type {
  AirControlPrankMode,
  DynamicSizeMode,
  ExtremePhysicsPrankId,
  PlatformDef,
  PrankDifficultyTier,
} from './types';

export interface ActiveExtremePrank {
  id: ExtremePhysicsPrankId;
  remainingSec: number;
  totalSec: number;
  labelBn: string;
  color: string;
}

export type ExtremePrankEventKind =
  | 'size_telegraph_start'
  | 'size_changed'
  | 'fake_morph_resolved'
  | 'size_restored'
  | 'physics_prank_start'
  | 'physics_prank_end'
  | 'fake_recovery_start'
  | 'fake_recovery_ambush'
  | 'illusion_transition_flash';

export interface ExtremePrankEvent {
  kind: ExtremePrankEventKind;
  textBn: string;
  color: string;
  prankId?: ExtremePhysicsPrankId | DynamicSizeMode;
  grow?: boolean;
  isSlowMo?: boolean;
}

export interface ComputedExtremePhysicsState {
  difficultyTier: PrankDifficultyTier;
  sizeMode: DynamicSizeMode;
  targetCharScale: number;
  morphTelegraphActive: boolean;
  morphPulsePhase: number;
  gravitySign: 1 | -1;
  jumpMult: number;
  speedMult: number;
  slipperyGround: boolean;
  stickyGround: boolean;
  bounceFloor: boolean;
  airControlMode: AirControlPrankMode;
  fakeLandingArmed: boolean;
  timeScale: number;
  invisiblePlatformIds: string[];
  activeLabels: string[];
}

type ConflictGroup = 'gravity' | 'jump' | 'surface' | 'speed_time' | 'visibility' | 'meta';

const PRANK_CONFLICT_GROUP: Record<ExtremePhysicsPrankId, ConflictGroup> = {
  gravity_flip: 'gravity',
  super_jump: 'jump',
  tiny_jump: 'jump',
  slippery_ground: 'surface',
  sticky_ground: 'surface',
  bounce_floor: 'surface',
  fake_landing: 'surface',
  air_control_prank: 'meta',
  speed_burst: 'speed_time',
  slow_motion: 'speed_time',
  invisible_platform: 'visibility',
  fake_physics_recovery: 'meta',
};

const PRANK_META: Record<
  ExtremePhysicsPrankId,
  { labelBn: string; color: string; minTier: PrankDifficultyTier; baseDur: number }
> = {
  gravity_flip: { labelBn: 'গ্রেভিটি উল্টে গেছে! 🙃', color: '#22ff88', minTier: 1, baseDur: 2.2 },
  super_jump: { labelBn: 'সুপার জাম্প! 🚀', color: '#facc15', minTier: 1, baseDur: 3.6 },
  tiny_jump: { labelBn: 'ছোট লাফ! 🐜', color: '#fb923c', minTier: 1, baseDur: 3.1 },
  slippery_ground: { labelBn: 'পিচ্ছিল মাটি! 🧊', color: '#38bdf8', minTier: 1, baseDur: 3.6 },
  sticky_ground: { labelBn: 'আঠালো মাটি! 🍯', color: '#f59e0b', minTier: 1, baseDur: 3.1 },
  air_control_prank: { labelBn: 'বাতাসে কন্ট্রোল ভ্রম! 🌀', color: '#c084fc', minTier: 2, baseDur: 3.4 },
  bounce_floor: { labelBn: 'বাউন্স ফ্লোর! ⚡', color: '#10b981', minTier: 1, baseDur: 3.6 },
  fake_landing: { labelBn: 'নকল ল্যান্ডিং ফাঁদ! 😂', color: '#e879f9', minTier: 2, baseDur: 4.0 },
  speed_burst: { labelBn: 'টার্বো স্পিড! 💨', color: '#22d3ee', minTier: 1, baseDur: 3.0 },
  slow_motion: { labelBn: 'স্লো মোশন! ⏱️', color: '#a855f7', minTier: 2, baseDur: 2.7 },
  invisible_platform: { labelBn: 'অদৃশ্য প্ল্যাটফর্ম! 👻', color: '#94a3b8', minTier: 2, baseDur: 2.8 },
  fake_physics_recovery: { labelBn: 'ফিজিক্স স্বাভাবিক হয়েছে! ✓', color: '#22ff88', minTier: 2, baseDur: 0.9 },
};

export function getPrankDifficultyTier(levelId: number, isPhase2 = false): PrankDifficultyTier {
  if (isPhase2 || levelId >= 33) return 3;
  if (levelId >= 16) return 2;
  return 1;
}

export class ExtremePrankManager {
  private levelId = 1;
  private tier: PrankDifficultyTier = 1;
  private deathsThisLevel = 0;

  // Dynamic Character Size State
  private sizeMode: DynamicSizeMode = 'normal';
  private targetCharScale = 1;
  private sizeRemainingSec = 0;
  private morphTelegraphTimer = 0;
  private pendingSizeMode: DynamicSizeMode = 'normal';
  private isFakeMorphTelegraph = false;
  private alternateTimer = 0;
  private alternateHigh = true;
  private morphPulsePhase = 0;

  // Active Physics Pranks & Cooldowns
  private activePranks: ActiveExtremePrank[] = [];
  private invisiblePlatformIds: string[] = [];
  private fakeRecoveryPending = false;
  private fakeRecoveryTimer = 0;
  private airControlFlavor: AirControlPrankMode = 'normal';

  // Scheduling & Spatial Triggers
  private nextPrankCooldown = 2.6;
  private nextSizeCooldown = 3.8;
  private nextIllusionTransitionCooldown = 9.5;
  private recentPrankHistory: string[] = [];
  private triggeredSpatialKeys = new Set<string>();
  private runDurationAccum = 0;
  private jumpCountTracked = 0;

  reset(levelId: number, isPhase2: boolean, deathsThisLevel: number): void {
    this.levelId = Math.max(1, levelId);
    this.tier = getPrankDifficultyTier(this.levelId, isPhase2);
    this.deathsThisLevel = Math.max(0, deathsThisLevel);

    this.sizeMode = 'normal';
    this.targetCharScale = 1;
    this.sizeRemainingSec = 0;
    this.morphTelegraphTimer = 0;
    this.pendingSizeMode = 'normal';
    this.isFakeMorphTelegraph = false;
    this.alternateTimer = 0;
    this.alternateHigh = true;
    this.morphPulsePhase = 0;

    this.activePranks = [];
    this.invisiblePlatformIds = [];
    this.fakeRecoveryPending = false;
    this.fakeRecoveryTimer = 0;
    this.airControlFlavor = 'normal';

    const softenMult = this.deathsThisLevel >= 6 ? 1.28 : 1;
    this.nextPrankCooldown =
      (this.tier === 1 ? 3.2 : this.tier === 2 ? 2.4 : 1.7) * softenMult;
    this.nextSizeCooldown =
      (this.tier === 1 ? 4.4 : this.tier === 2 ? 3.2 : 2.3) * softenMult;
    this.nextIllusionTransitionCooldown = this.tier === 1 ? 16 : this.tier === 2 ? 11 : 7.8;

    this.triggeredSpatialKeys.clear();
    this.runDurationAccum = 0;
    this.jumpCountTracked = 0;
  }

  private pushHistory(key: string): void {
    this.recentPrankHistory.push(key);
    if (this.recentPrankHistory.length > 5) {
      this.recentPrankHistory.shift();
    }
  }

  private pickScaleForMode(mode: DynamicSizeMode): number {
    if (mode === 'giant_2x') return 2.0;
    if (mode === 'titan_3x') return 2.85;
    if (mode === 'tiny') return 0.5;
    if (mode === 'alternate_chaos') return this.alternateHigh ? 2.05 : 0.52;
    return 1.0;
  }

  private hasActiveConflict(id: ExtremePhysicsPrankId): boolean {
    const grp = PRANK_CONFLICT_GROUP[id];
    if (grp === 'meta') {
      return this.activePranks.some((p) => p.id === id);
    }
    return this.activePranks.some((p) => PRANK_CONFLICT_GROUP[p.id] === grp);
  }

  private maxSimultaneousPranks(): number {
    if (this.deathsThisLevel >= 7) return this.tier === 3 ? 2 : 1;
    if (this.tier === 1) return 1;
    if (this.tier === 2) return 2;
    return 3;
  }

  /**
   * Triggers a dynamic character size morph (with a brief fake-shimmer telegraph first).
   */
  requestSizePrank(
    events: ExtremePrankEvent[],
    opts: {
      forceMode?: DynamicSizeMode;
      allowFake?: boolean;
      headroomFactor: number; // e.g. max safe scale allowed above character
    }
  ): boolean {
    if (this.morphTelegraphTimer > 0) return false;
    if (this.sizeMode !== 'normal' && this.sizeRemainingSec > 1.2) return false;

    const pool: DynamicSizeMode[] =
      this.tier === 1
        ? ['giant_2x', 'tiny']
        : this.tier === 2
          ? ['giant_2x', 'titan_3x', 'tiny', 'alternate_chaos']
          : ['giant_2x', 'titan_3x', 'tiny', 'alternate_chaos'];

    // Filter out recently repeated & unsafe large modes when ceiling is low
    let candidates = pool.filter((m) => {
      if ((m === 'giant_2x' || m === 'titan_3x' || m === 'alternate_chaos') && opts.headroomFactor < 1.55) {
        return false;
      }
      if (m === 'titan_3x' && opts.headroomFactor < 2.45) {
        return false;
      }
      return this.recentPrankHistory[this.recentPrankHistory.length - 1] !== `size:${m}`;
    });

    if (candidates.length === 0) {
      candidates = ['tiny'];
    }

    const chosenMode =
      opts.forceMode ?? candidates[Math.floor(Math.random() * candidates.length)] ?? 'tiny';

    // 32% chance of Fake Size-Change Prank unless forced
    const isFake =
      Boolean(opts.allowFake) &&
      chosenMode !== 'normal' &&
      this.recentPrankHistory[this.recentPrankHistory.length - 1] !== 'size:fake_morph' &&
      Math.random() < 0.34;

    this.pendingSizeMode = chosenMode;
    this.isFakeMorphTelegraph = isFake;
    this.morphTelegraphTimer = 0.38;
    this.morphPulsePhase = 0;

    events.push({
      kind: 'size_telegraph_start',
      textBn: 'আকার বদলাচ্ছে?!',
      color: '#e879f9',
      prankId: isFake ? 'fake_morph' : chosenMode,
      grow: chosenMode === 'giant_2x' || chosenMode === 'titan_3x',
    });

    return true;
  }

  private activatePhysicsPrank(
    id: ExtremePhysicsPrankId,
    events: ExtremePrankEvent[],
    platforms: Array<PlatformDef & { broken?: boolean; active?: boolean }>,
    playerX: number
  ): boolean {
    if (this.hasActiveConflict(id)) return false;

    const meta = PRANK_META[id];
    const durScale = this.deathsThisLevel >= 6 ? 0.85 : 1;
    const duration = meta.baseDur * durScale * (0.9 + Math.random() * 0.25);

    if (id === 'fake_physics_recovery') {
      this.activePranks = [];
      this.invisiblePlatformIds = [];
      this.fakeRecoveryPending = true;
      this.fakeRecoveryTimer = 0.88;
      this.pushHistory('phys:fake_physics_recovery');
      events.push({
        kind: 'fake_recovery_start',
        textBn: meta.labelBn,
        color: meta.color,
        prankId: id,
      });
      return true;
    }

    if (id === 'invisible_platform') {
      const midCandidates = platforms.filter(
        (p) =>
          !p.broken &&
          p.active !== false &&
          p.kind === 'solid' &&
          p.x + p.w > playerX + 60 &&
          p.x < playerX + 440
      );
      if (midCandidates.length === 0) return false;
      this.invisiblePlatformIds = midCandidates.slice(0, this.tier === 3 ? 2 : 1).map((p) => p.id);
    }

    if (id === 'air_control_prank') {
      this.airControlFlavor = this.tier >= 3 && Math.random() < 0.55 ? 'inverted_air' : 'sluggish';
    }

    this.activePranks.push({
      id,
      remainingSec: duration,
      totalSec: duration,
      labelBn: meta.labelBn,
      color: meta.color,
    });
    this.pushHistory(`phys:${id}`);

    events.push({
      kind: 'physics_prank_start',
      textBn:
        id === 'air_control_prank' && this.airControlFlavor === 'inverted_air'
          ? 'বাতাসে কন্ট্রোল উল্টেছে! 🌀'
          : meta.labelBn,
      color: meta.color,
      prankId: id,
      isSlowMo: id === 'slow_motion',
    });

    return true;
  }

  notifyPlayerJump(
    events: ExtremePrankEvent[],
    opts: { headroomFactor: number }
  ): void {
    this.jumpCountTracked += 1;
    // Unexpected size change while jumping (~20% after cooldown window)
    if (
      this.nextSizeCooldown <= 0.7 &&
      this.morphTelegraphTimer <= 0 &&
      this.sizeMode === 'normal' &&
      this.jumpCountTracked >= 2 &&
      Math.random() < (this.tier === 1 ? 0.16 : 0.28)
    ) {
      this.nextSizeCooldown = this.tier === 1 ? 5.6 : 4.0;
      this.requestSizePrank(events, {
        allowFake: true,
        headroomFactor: opts.headroomFactor,
      });
    }
  }

  consumeFakeLandingTrigger(events: ExtremePrankEvent[]): 'bounce' | 'slip' | 'sag' | null {
    const idx = this.activePranks.findIndex((p) => p.id === 'fake_landing');
    if (idx < 0) return null;
    this.activePranks.splice(idx, 1);
    const roll = Math.random();
    const outcome: 'bounce' | 'slip' | 'sag' =
      roll < 0.42 ? 'bounce' : roll < 0.76 ? 'slip' : 'sag';
    events.push({
      kind: 'physics_prank_end',
      textBn:
        outcome === 'bounce'
          ? 'নকল ল্যান্ডিং! স্প্রিং ধাক্কা! 😂'
          : outcome === 'slip'
            ? 'নকল ল্যান্ডিং! পিছলে গেলি! 🧊'
            : 'নকল ল্যান্ডিং! পাটাতন দেবে গেছে!',
      color: '#e879f9',
      prankId: 'fake_landing',
    });
    return outcome;
  }

  step(
    dt: number,
    ctx: {
      levelTime: number;
      playerX: number;
      playerY: number;
      playerVx: number;
      onGround: boolean;
      inGravityZone: boolean;
      hasOverheadCeiling: boolean;
      headroomFactor: number;
      progressPct: number;
      platforms: Array<PlatformDef & { broken?: boolean; active?: boolean }>;
      nearCheckpointId: string | null;
      nearMidPlatformId: string | null;
      enableIllusionTransition: boolean;
    }
  ): { state: ComputedExtremePhysicsState; events: ExtremePrankEvent[] } {
    const events: ExtremePrankEvent[] = [];

    // 1. Update telegraph morph animation
    if (this.morphTelegraphTimer > 0) {
      this.morphTelegraphTimer -= dt;
      this.morphPulsePhase += dt * 26;
      if (this.morphTelegraphTimer <= 0) {
        this.morphTelegraphTimer = 0;
        if (this.isFakeMorphTelegraph) {
          this.isFakeMorphTelegraph = false;
          this.pushHistory('size:fake_morph');
          events.push({
            kind: 'fake_morph_resolved',
            textBn: 'ধোঁকা! আকার বদলায়নি 😂',
            color: '#facc15',
            prankId: 'fake_morph',
          });
        } else {
          this.sizeMode = this.pendingSizeMode;
          this.alternateHigh = true;
          this.alternateTimer = 0.95;
          this.targetCharScale = this.pickScaleForMode(this.sizeMode);
          // Occasional short duration (~2.1s) vs standard (3.4s..5.2s)
          const shortRestore = Math.random() < 0.28;
          this.sizeRemainingSec = shortRestore
            ? 2.1
            : this.tier === 1
              ? 3.6
              : this.tier === 2
                ? 4.4
                : 5.0;
          this.pushHistory(`size:${this.sizeMode}`);
          const label =
            this.sizeMode === 'titan_3x'
              ? 'দৈত্যাকার ৩x! 🦖'
              : this.sizeMode === 'giant_2x'
                ? 'বিশাল ২x আকার! 🐘'
                : this.sizeMode === 'tiny'
                  ? 'পিচ্চি আকার! 🐜'
                  : 'আকার পাগলামি! 🎭';
          events.push({
            kind: 'size_changed',
            textBn: label,
            color: this.sizeMode === 'tiny' ? '#38bdf8' : '#ff2e4c',
            prankId: this.sizeMode,
            grow: this.targetCharScale > 1.1,
          });
        }
      }
    }

    // 2. Step active size duration & alternate_chaos flips
    if (this.sizeMode !== 'normal') {
      this.sizeRemainingSec -= dt;
      if (this.sizeMode === 'alternate_chaos') {
        this.alternateTimer -= dt;
        if (this.alternateTimer <= 0) {
          this.alternateTimer = 0.92;
          this.alternateHigh = !this.alternateHigh;
          this.targetCharScale =
            this.alternateHigh && ctx.headroomFactor >= 1.85 ? 2.05 : 0.52;
        }
      }
      if (this.sizeRemainingSec <= 0) {
        this.sizeMode = 'normal';
        this.targetCharScale = 1.0;
        events.push({
          kind: 'size_restored',
          textBn: 'স্বাভাবিক আকার ফিরেছে! ✓',
          color: '#22ff88',
          prankId: 'normal',
        });
      }
    }

    // 3. Step active physics pranks
    for (let i = this.activePranks.length - 1; i >= 0; i--) {
      const pr = this.activePranks[i];
      pr.remainingSec -= dt;
      if (pr.remainingSec <= 0) {
        this.activePranks.splice(i, 1);
        if (pr.id === 'invisible_platform') {
          this.invisiblePlatformIds = [];
        } else if (pr.id === 'air_control_prank') {
          this.airControlFlavor = 'normal';
        }
        events.push({
          kind: 'physics_prank_end',
          textBn: pr.id === 'slow_motion' ? 'গতি স্বাভাবিক!' : `${pr.labelBn.split('!')[0]} শেষ`,
          color: '#a1a1aa',
          prankId: pr.id,
          isSlowMo: pr.id === 'slow_motion',
        });
      }
    }

    // Remove gravity_flip immediately if player enters an explicit authored gravityZone
    if (ctx.inGravityZone) {
      const gIdx = this.activePranks.findIndex((p) => p.id === 'gravity_flip');
      if (gIdx >= 0) {
        this.activePranks.splice(gIdx, 1);
      }
    }

    // 4. Fake Physics Recovery -> ambush with sudden new prank!
    if (this.fakeRecoveryPending) {
      this.fakeRecoveryTimer -= dt;
      if (this.fakeRecoveryTimer <= 0) {
        this.fakeRecoveryPending = false;
        const surprisePool: ExtremePhysicsPrankId[] = [
          'super_jump',
          'slippery_ground',
          'speed_burst',
          'bounce_floor',
          ...(this.tier >= 2 ? (['air_control_prank', 'slow_motion'] as ExtremePhysicsPrankId[]) : []),
        ];
        const pick = surprisePool[Math.floor(Math.random() * surprisePool.length)];
        this.activatePhysicsPrank(pick, events, ctx.platforms, ctx.playerX);
        events.push({
          kind: 'fake_recovery_ambush',
          textBn: 'ধোঁকা! আবার বদলেছে! 😈',
          color: '#ff2e4c',
          prankId: pick,
        });
      }
    }

    // 5. Spatial triggers: unexpected size changes near checkpoints & platforms + running triggers
    if (ctx.nearCheckpointId && !this.triggeredSpatialKeys.has(`cp_${ctx.nearCheckpointId}`)) {
      this.triggeredSpatialKeys.add(`cp_${ctx.nearCheckpointId}`);
      if (ctx.levelTime > 1.5 && Math.random() < 0.72) {
        this.requestSizePrank(events, {
          allowFake: true,
          headroomFactor: ctx.headroomFactor,
        });
      }
    }

    if (
      ctx.nearMidPlatformId &&
      !this.triggeredSpatialKeys.has(`plat_${ctx.nearMidPlatformId}`) &&
      this.nextSizeCooldown <= 0
    ) {
      this.triggeredSpatialKeys.add(`plat_${ctx.nearMidPlatformId}`);
      if (Math.random() < (this.tier === 1 ? 0.35 : 0.55)) {
        this.nextSizeCooldown = this.tier === 1 ? 5.8 : 4.2;
        this.requestSizePrank(events, {
          allowFake: true,
          headroomFactor: ctx.headroomFactor,
        });
      }
    }

    // Trigger while running continuously
    if (ctx.onGround && Math.abs(ctx.playerVx) > 175) {
      this.runDurationAccum += dt;
      if (this.runDurationAccum > 1.85 && this.nextSizeCooldown <= 0) {
        this.runDurationAccum = 0;
        this.nextSizeCooldown = this.tier === 1 ? 5.6 : 4.1;
        this.requestSizePrank(events, {
          allowFake: true,
          headroomFactor: ctx.headroomFactor,
        });
      }
    } else {
      this.runDurationAccum = Math.max(0, this.runDurationAccum - dt * 0.5);
    }

    // 6. Intelligent Dynamic Scheduler (combines 1..3 pranks by Tier, avoids repetition, protects recovery)
    this.nextPrankCooldown -= dt;
    this.nextSizeCooldown = Math.max(0, this.nextSizeCooldown - dt);
    this.nextIllusionTransitionCooldown -= dt;

    if (
      ctx.enableIllusionTransition &&
      this.nextIllusionTransitionCooldown <= 0 &&
      ctx.progressPct > 28 &&
      ctx.progressPct < 88
    ) {
      this.nextIllusionTransitionCooldown = this.tier === 3 ? 10 : 15;
      events.push({
        kind: 'illusion_transition_flash',
        textBn: 'লেভেল বদলে গেল?... না, ভ্রম! 😈',
        color: '#a855f7',
      });
    }

    if (
      this.nextPrankCooldown <= 0 &&
      !this.fakeRecoveryPending &&
      ctx.levelTime > 1.6 &&
      ctx.progressPct > 10 &&
      ctx.progressPct < 94
    ) {
      const soften = this.deathsThisLevel >= 6;
      const baseCd = this.tier === 1 ? 4.8 : this.tier === 2 ? 3.5 : 2.6;
      this.nextPrankCooldown = (baseCd + Math.random() * 1.4) * (soften ? 1.25 : 1);

      const slotsAvail = this.maxSimultaneousPranks() - this.activePranks.length;
      if (slotsAvail > 0) {
        const eligible: ExtremePhysicsPrankId[] = (
          Object.keys(PRANK_META) as ExtremePhysicsPrankId[]
        ).filter((id) => {
          if (PRANK_META[id].minTier > this.tier) return false;
          if (this.hasActiveConflict(id)) return false;
          if (this.recentPrankHistory.includes(`phys:${id}`)) return false;
          if (id === 'gravity_flip' && (ctx.inGravityZone || !ctx.hasOverheadCeiling)) return false;
          if (id === 'fake_physics_recovery' && this.activePranks.length === 0) return false;
          return true;
        });

        if (eligible.length > 0) {
          const primary = eligible[Math.floor(Math.random() * eligible.length)];
          this.activatePhysicsPrank(primary, events, ctx.platforms, ctx.playerX);

          // In Tier 2 & 3, chance to chain a second compatible prank OR rare surprise combo!
          const comboChance = this.tier === 3 ? 0.58 : this.tier === 2 ? 0.34 : 0;
          if (slotsAvail > 1 && Math.random() < comboChance && !this.fakeRecoveryPending) {
            const secondaryPool = eligible.filter(
              (id) =>
                id !== primary &&
                id !== 'fake_physics_recovery' &&
                !this.hasActiveConflict(id)
            );
            if (secondaryPool.length > 0) {
              const sec = secondaryPool[Math.floor(Math.random() * secondaryPool.length)];
              this.activatePhysicsPrank(sec, events, ctx.platforms, ctx.playerX);
            }
          }
        }
      }

      // Rare surprise simultaneous size morph in Tier 2/3
      if (this.tier >= 2 && this.nextSizeCooldown <= 0 && Math.random() < 0.25) {
        this.nextSizeCooldown = 4.6;
        this.requestSizePrank(events, {
          allowFake: true,
          headroomFactor: ctx.headroomFactor,
        });
      }
    }

    // 7. Compile unified state snapshot
    const has = (id: ExtremePhysicsPrankId) => this.activePranks.some((p) => p.id === id);

    const gravitySign: 1 | -1 = has('gravity_flip') ? -1 : 1;
    const jumpMult = has('super_jump') ? 1.42 : has('tiny_jump') ? 0.69 : 1.0;
    const speedMult = has('speed_burst') ? 1.54 : 1.0;
    const slipperyGround = has('slippery_ground');
    const stickyGround = has('sticky_ground');
    const bounceFloor = has('bounce_floor');
    const airControlMode: AirControlPrankMode = has('air_control_prank')
      ? this.airControlFlavor
      : 'normal';
    const fakeLandingArmed = has('fake_landing');
    const timeScale = has('slow_motion') ? 0.54 : 1.0;

    const activeLabels = this.activePranks.map((p) => p.labelBn);
    if (this.sizeMode !== 'normal') {
      activeLabels.push(
        this.sizeMode === 'titan_3x'
          ? '৩x সাইজ!'
          : this.sizeMode === 'giant_2x'
            ? '২x সাইজ!'
            : this.sizeMode === 'tiny'
              ? 'পিচ্চি সাইজ!'
              : 'সাইজ ক্যাওস!'
      );
    }

    return {
      state: {
        difficultyTier: this.tier,
        sizeMode: this.sizeMode,
        targetCharScale: this.targetCharScale,
        morphTelegraphActive: this.morphTelegraphTimer > 0,
        morphPulsePhase: this.morphPulsePhase,
        gravitySign,
        jumpMult,
        speedMult,
        slipperyGround,
        stickyGround,
        bounceFloor,
        airControlMode,
        fakeLandingArmed,
        timeScale,
        invisiblePlatformIds: this.invisiblePlatformIds,
        activeLabels,
      },
      events,
    };
  }

  getActiveLabels(): string[] {
    return this.activePranks.map((p) => p.labelBn);
  }
}
