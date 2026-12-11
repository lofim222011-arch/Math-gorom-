import type {
  DoorDef,
  EvolvedTrapKind,
  ExtremeTrapTier,
  HazardDef,
  PlatformDef,
  TrapCombinationId,
} from './types';

export interface TeleportTrapNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  destX: number;
  destY: number;
  cooldown: number;
  activeFlash: number;
  usesLeft: number;
}

export interface FakeExitTrapNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  triggered: boolean;
  revealTimer: number;
  isOpeningAmbush: boolean;
}

export interface ShadowTrapState {
  enabled: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: 'stalking' | 'locking' | 'striking' | 'cooldown';
  timer: number;
  strikeRadius: number;
  cooldownSec: number;
  eyePulse: number;
}

export interface GravitySwitchNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cooldown: number;
  activeFlipTimer: number;
  flipDuration: number;
  pulsePhase: number;
}

export interface CloneDecoyNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  decoyKind: 'platform' | 'spike';
  shattered: boolean;
  reformTimer: number;
  shimmerPhase: number;
}

export interface EvolvedPlatformState {
  // Phantom Floor
  phantomState: 'armed' | 'vanished' | 'cooldown';
  phantomTimer: number;
  // Mimic Platform
  mimicTriggered: boolean;
  mimicBehavior: 'slide' | 'shrink' | 'phase';
  mimicTimer: number;
  mimicRestoreTimer: number;
  origW: number;
  origH: number;
  // Vanishing Bridge
  bridgeGroupId?: string;
  bridgeSegmentIdx: number;
  bridgeTotalSegments: number;
  bridgeTimer: number;
  // Morphing Wall
  morphPhase: number;
  morphAmpX: number;
  morphAmpY: number;
  morphSpeed: number;
  // Delayed Collapse
  delayedArmed: boolean;
  delayedCountdown: number;
  delayedReformTimer: number;
}

export interface TrapEvolutionSnapshot {
  tier: ExtremeTrapTier;
  activeCombination: TrapCombinationId | null;
  combinationLabelBn: string | null;
  shadowTrap: ShadowTrapState;
  teleportNodes: TeleportTrapNode[];
  fakeExitNodes: FakeExitTrapNode[];
  gravitySwitchNodes: GravitySwitchNode[];
  cloneDecoys: CloneDecoyNode[];
  activeEvolvedTags: EvolvedTrapKind[];
}

export interface TrapEvolutionEvent {
  kind:
    | 'phantom_vanish'
    | 'phantom_reappear'
    | 'mimic_trigger'
    | 'shadow_lock'
    | 'shadow_strike'
    | 'reverse_snap'
    | 'teleport_warp'
    | 'fake_exit_ambush'
    | 'clone_shatter'
    | 'gravity_switch_flip'
    | 'gravity_switch_end'
    | 'morph_wall_shift'
    | 'delayed_collapse_crack'
    | 'delayed_collapse_break'
    | 'delayed_collapse_reform';
  x: number;
  y: number;
  textBn: string;
  color: string;
  destX?: number;
  destY?: number;
}

export const ALL_EVOLVED_TRAP_KINDS: readonly EvolvedTrapKind[] = [
  'phantom_floor',
  'mimic_platform',
  'shadow_trap',
  'reverse_platform',
  'teleport_trap',
  'fake_exit_trap',
  'elastic_floor',
  'vanishing_bridge',
  'clone_decoy',
  'gravity_switch_trap',
  'morphing_wall',
  'delayed_collapse',
] as const;

export const ALL_TRAP_COMBINATIONS: readonly TrapCombinationId[] = [
  'phantom_plus_moving',
  'fake_exit_plus_vanishing',
  'gravity_plus_elastic',
  'morph_wall_plus_reverse',
  'mimic_plus_collapse',
] as const;

const COMBINATION_LABELS_BN: Record<TrapCombinationId, string> = {
  phantom_plus_moving: 'ফ্যান্টম ফ্লোর + চলন্ত পাটাতন',
  fake_exit_plus_vanishing: 'ভুয়া এক্সিট + অদৃশ্য সেতু',
  gravity_plus_elastic: 'গ্রেভিটি সুইচ + ইলাস্টিক ফ্লোর',
  morph_wall_plus_reverse: 'মর্ফিং ওয়াল + রিভার্স প্ল্যাটফর্ম',
  mimic_plus_collapse: 'মিমিক প্ল্যাটফর্ম + ডিলেইড কলাপ্স',
};

export function getExtremeTrapTier(levelId: number, isPhase2 = false): ExtremeTrapTier {
  if (isPhase2 || levelId >= 33) return 'INSANE';
  if (levelId >= 15) return 'HARD';
  return 'NORMAL';
}

function hashSeed(n: number): number {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDefaultEvolvedPlatformState(p: PlatformDef): EvolvedPlatformState {
  return {
    phantomState: 'armed',
    phantomTimer: 0,
    mimicTriggered: false,
    mimicBehavior: p.mimicBehavior ?? 'shrink',
    mimicTimer: 0,
    mimicRestoreTimer: 0,
    origW: p.w,
    origH: p.h,
    bridgeGroupId: p.bridgeGroupId,
    bridgeSegmentIdx: p.bridgeSegmentIdx ?? 0,
    bridgeTotalSegments: Math.max(1, p.bridgeTotalSegments ?? 3),
    bridgeTimer: (p.phaseOffset ?? 0) + (p.bridgeSegmentIdx ?? 0) * 0.65,
    morphPhase: p.phaseOffset ?? 0,
    morphAmpX: p.morphAmplitudeX ?? 0,
    morphAmpY: p.morphAmplitudeY ?? 18,
    morphSpeed: p.morphSpeed ?? 1.5,
    delayedArmed: false,
    delayedCountdown: p.crumbleDelay ?? 0.68,
    delayedReformTimer: 0,
  };
}

export class ExtremeTrapEvolutionManager {
  private tier: ExtremeTrapTier = 'NORMAL';
  private activeCombination: TrapCombinationId | null = null;
  private activeTags = new Set<EvolvedTrapKind>();

  private teleportNodes: TeleportTrapNode[] = [];
  private fakeExitNodes: FakeExitTrapNode[] = [];
  private gravitySwitchNodes: GravitySwitchNode[] = [];
  private cloneDecoys: CloneDecoyNode[] = [];
  private shadowTrap: ShadowTrapState = {
    enabled: false,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    state: 'cooldown',
    timer: 3.5,
    strikeRadius: 34,
    cooldownSec: 4.5,
    eyePulse: 0,
  };

  private hasOverheadCeilingGlobal = false;
  private gravityFlipTimeLeft = 0;

  reset(): void {
    this.activeCombination = null;
    this.activeTags.clear();
    this.teleportNodes = [];
    this.fakeExitNodes = [];
    this.gravitySwitchNodes = [];
    this.cloneDecoys = [];
    this.gravityFlipTimeLeft = 0;
    this.hasOverheadCeilingGlobal = false;
    this.shadowTrap = {
      enabled: false,
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      state: 'cooldown',
      timer: 3.6,
      strikeRadius: 32,
      cooldownSec: 4.8,
      eyePulse: 0,
    };
  }

  /**
   * Builds and injects evolved trap setups & non-softlocking combinations for the current attempt.
   * Every trap created or upgraded resets deterministically when respawnAtCheckpoint / loadLevel runs.
   */
  configureForAttempt(params: {
    levelId: number;
    attemptIndex: number;
    deathsThisLevel: number;
    isPhase2: boolean;
    worldWidth: number;
    worldHeight: number;
    spawn: { x: number; y: number };
    platforms: PlatformDef[];
    hazards: HazardDef[];
    doors: DoorDef[];
  }): { addedPlatforms: PlatformDef[]; shadowEnabled: boolean } {
    this.reset();
    const {
      levelId,
      attemptIndex,
      deathsThisLevel,
      isPhase2,
      worldWidth,
      worldHeight,
      spawn,
      platforms,
      hazards,
      doors,
    } = params;

    this.tier = getExtremeTrapTier(levelId, isPhase2);
    const soften = deathsThisLevel >= 6;
    const rng = makeRng(hashSeed(levelId * 97 + attemptIndex * 43 + 17));
    const addedPlatforms: PlatformDef[] = [];

    // Helper: check if a candidate X/Y spot is safe from spawn, doors, and lethal spikes
    const isSpotClearOfSpikes = (x: number, y: number, w: number, h: number): boolean => {
      for (const hz of hazards) {
        if (hz.kind === 'fake_spike') continue;
        if (x < hz.x + hz.w + 18 && x + w + 18 > hz.x && y < hz.y + hz.h + 18 && y + h + 18 > hz.y) {
          return false;
        }
      }
      return true;
    };

    const realDoor = doors.find((d) => !d.isFake) ?? doors[0];
    const safeMidSolids = platforms.filter((p) => {
      if (p.kind !== 'solid') return false;
      if (p.x < spawn.x + 150) return false;
      if (realDoor && p.x + p.w > realDoor.x - 50 && p.x < realDoor.x + realDoor.w + 50) {
        return false;
      }
      return p.w >= 72 && isSpotClearOfSpikes(p.x, p.y - 40, p.w, 42);
    });

    this.hasOverheadCeilingGlobal = platforms.some(
      (p) => p.kind === 'solid' && p.y < 230 && p.w >= 90
    );

    // Upgrade existing moving platforms with surprise Reverse Platform patterns on HARD/INSANE or combo
    for (const p of platforms) {
      if (p.kind === 'moving' && (this.tier !== 'NORMAL' || rng() < 0.35)) {
        if (!p.reverseOnMid && Math.abs(p.dx ?? 0) >= 60 && rng() < 0.55) {
          p.reversePattern = true;
          this.activeTags.add('reverse_platform');
        }
      }
    }

    // Select Combination Trap based on tier & level cadence (avoid impossible overlaps!)
    const eligibleCombos = ALL_TRAP_COMBINATIONS.filter((cid) => {
      if (cid === 'gravity_plus_elastic' && !this.hasOverheadCeilingGlobal) return false;
      if (this.tier === 'NORMAL' && (cid === 'morph_wall_plus_reverse' || cid === 'fake_exit_plus_vanishing')) {
        return levelId >= 6;
      }
      return true;
    });

    if (eligibleCombos.length > 0 && (levelId >= 3 || attemptIndex > 1)) {
      const comboIdx = (levelId + attemptIndex) % eligibleCombos.length;
      const chosenCombo = eligibleCombos[comboIdx];
      this.activeCombination = chosenCombo;

      // Anchor region in mid-level away from spawn & real door
      const anchorPlat =
        safeMidSolids.length > 0
          ? safeMidSolids[Math.floor(rng() * safeMidSolids.length)]
          : null;

      if (chosenCombo === 'phantom_plus_moving' && anchorPlat) {
        this.activeTags.add('phantom_floor');
        this.activeTags.add('reverse_platform');
        if (anchorPlat.w >= 96 && isSpotClearOfSpikes(anchorPlat.x, anchorPlat.y - 36, anchorPlat.w, 36)) {
          anchorPlat.kind = 'phantom_floor';
          anchorPlat.evolvedTrapTag = 'phantom_floor';
        }
        // Add companion reversing shuttle above/nearby
        const shuttleX = Math.min(worldWidth - 220, anchorPlat.x + anchorPlat.w + 32);
        const shuttleY = Math.max(160, anchorPlat.y - 52);
        addedPlatforms.push({
          id: `evo_combo_rev_${levelId}_${attemptIndex}`,
          x: shuttleX,
          y: shuttleY,
          w: 84,
          h: 18,
          kind: 'moving',
          dx: 90,
          dy: 0,
          speed: soften ? 1.15 : this.tier === 'INSANE' ? 1.65 : 1.35,
          reverseOnMid: true,
          reversePattern: true,
          evolvedTrapTag: 'reverse_platform',
        });
      } else if (chosenCombo === 'fake_exit_plus_vanishing') {
        this.activeTags.add('vanishing_bridge');
        this.activeTags.add('fake_exit_trap');
        const bx = anchorPlat ? Math.min(worldWidth - 360, anchorPlat.x + 20) : Math.min(worldWidth * 0.45, 420);
        const by = anchorPlat ? Math.max(185, anchorPlat.y - 68) : 330;
        for (let s = 0; s < 3; s++) {
          addedPlatforms.push({
            id: `evo_bridge_${levelId}_${attemptIndex}_${s}`,
            x: bx + s * 56,
            y: by,
            w: 48,
            h: 16,
            kind: 'vanishing_bridge',
            bridgeGroupId: `bg_${levelId}`,
            bridgeSegmentIdx: s,
            bridgeTotalSegments: 3,
            activeDuration: soften ? 1.8 : 1.45,
            offDuration: 0.9,
            phaseOffset: s * 0.55,
            evolvedTrapTag: 'vanishing_bridge',
          });
        }
        const feX = bx + 178;
        const feY = by - 52;
        if (!realDoor || Math.abs(feX - realDoor.x) > 140) {
          addedPlatforms.push({
            id: `evo_fe_pad_${levelId}_${attemptIndex}`,
            x: feX - 10,
            y: by,
            w: 62,
            h: 20,
            kind: 'solid',
          });
          this.fakeExitNodes.push({
            id: `evo_fake_exit_${levelId}_${attemptIndex}`,
            x: feX,
            y: feY,
            w: 36,
            h: 52,
            triggered: false,
            revealTimer: 0,
            isOpeningAmbush: false,
          });
        }
      } else if (chosenCombo === 'gravity_plus_elastic' && anchorPlat) {
        this.activeTags.add('gravity_switch_trap');
        this.activeTags.add('elastic_floor');
        anchorPlat.kind = 'elastic_floor';
        anchorPlat.bounceFactor = this.tier === 'INSANE' ? 1.42 : 1.3;
        anchorPlat.evolvedTrapTag = 'elastic_floor';
        this.gravitySwitchNodes.push({
          id: `evo_grav_${levelId}_${attemptIndex}`,
          x: anchorPlat.x + anchorPlat.w / 2 - 22,
          y: Math.max(120, anchorPlat.y - 96),
          w: 44,
          h: 44,
          cooldown: 0,
          activeFlipTimer: 0,
          flipDuration: soften ? 1.45 : 1.85,
          pulsePhase: rng() * Math.PI * 2,
        });
      } else if (chosenCombo === 'morph_wall_plus_reverse' && anchorPlat) {
        this.activeTags.add('morphing_wall');
        this.activeTags.add('reverse_platform');
        const mwX = Math.min(worldWidth - 200, anchorPlat.x + anchorPlat.w + 26);
        const mwY = Math.max(140, anchorPlat.y - 78);
        addedPlatforms.push({
          id: `evo_morphwall_${levelId}_${attemptIndex}`,
          x: mwX,
          y: mwY,
          w: 22,
          h: 64,
          kind: 'morphing_wall',
          morphAmplitudeX: 10,
          morphAmplitudeY: this.tier === 'INSANE' ? 32 : 22,
          morphSpeed: soften ? 1.4 : this.tier === 'INSANE' ? 2.2 : 1.75,
          phaseOffset: rng() * Math.PI,
          evolvedTrapTag: 'morphing_wall',
        });
        addedPlatforms.push({
          id: `evo_revplat_${levelId}_${attemptIndex}`,
          x: Math.max(spawn.x + 160, mwX - 96),
          y: anchorPlat.y - 38,
          w: 76,
          h: 18,
          kind: 'moving',
          dx: 78,
          dy: -20,
          speed: 1.4,
          reverseOnMid: true,
          reversePattern: true,
          evolvedTrapTag: 'reverse_platform',
        });
      } else if (chosenCombo === 'mimic_plus_collapse' && anchorPlat) {
        this.activeTags.add('mimic_platform');
        this.activeTags.add('delayed_collapse');
        const mimicBehaviors: Array<'slide' | 'shrink' | 'phase'> = ['slide', 'shrink', 'phase'];
        anchorPlat.kind = 'mimic_platform';
        anchorPlat.mimicBehavior = mimicBehaviors[(levelId + attemptIndex) % mimicBehaviors.length];
        anchorPlat.evolvedTrapTag = 'mimic_platform';

        if (safeMidSolids.length >= 2) {
          const second = safeMidSolids.find((s) => s.id !== anchorPlat.id);
          if (second) {
            second.kind = 'delayed_collapse';
            second.crumbleDelay = soften ? 0.85 : this.tier === 'INSANE' ? 0.52 : 0.68;
            second.collapseReformSec = 2.5;
            second.evolvedTrapTag = 'delayed_collapse';
          }
        }
      }
    }

    // Additional Tier-based Uncommon Traps (Teleport Trap, Clone Decoy, Elastic/Delayed/Phantom accents, Shadow Trap)
    // 1. Teleport Trap (fair destination guaranteed on a spike-free solid platform)
    if (safeMidSolids.length >= 2 && (this.tier !== 'NORMAL' || levelId % 3 === 0)) {
      const srcPlat = safeMidSolids[0];
      const destPlat = safeMidSolids[safeMidSolids.length - 1];
      if (srcPlat && destPlat && srcPlat.id !== destPlat.id && srcPlat.kind === 'solid') {
        this.activeTags.add('teleport_trap');
        this.teleportNodes.push({
          id: `evo_tp_${levelId}_${attemptIndex}`,
          x: srcPlat.x + srcPlat.w / 2 - 16,
          y: srcPlat.y - 8,
          w: 32,
          h: 10,
          destX: destPlat.x + destPlat.w / 2 - 12,
          destY: destPlat.y - 36,
          cooldown: 0,
          activeFlash: 0,
          usesLeft: 3,
        });
      }
    }

    // 2. Clone Decoy (visual holographic fake platforms & harmless clone spikes)
    if (this.tier !== 'NORMAL' || levelId >= 5) {
      const decoyCount = this.tier === 'INSANE' ? 3 : this.tier === 'HARD' ? 2 : 1;
      for (let d = 0; d < decoyCount; d++) {
        const ref = safeMidSolids[(d + attemptIndex) % Math.max(1, safeMidSolids.length)];
        if (ref) {
          this.activeTags.add('clone_decoy');
          const offsetY = ref.y > 260 ? -56 : 52;
          const offsetX = d % 2 === 0 ? 52 : -46;
          this.cloneDecoys.push({
            id: `evo_decoy_${levelId}_${attemptIndex}_${d}`,
            x: Math.max(spawn.x + 140, Math.min(worldWidth - 180, ref.x + offsetX)),
            y: Math.max(110, Math.min(worldHeight - 80, ref.y + offsetY)),
            w: Math.min(92, Math.max(54, ref.w * 0.75)),
            h: 20,
            decoyKind: d === 2 && hazards.length > 0 ? 'spike' : 'platform',
            shattered: false,
            reformTimer: 0,
            shimmerPhase: d * 1.4,
          });
        }
      }
    }

    // 3. Secondary Delayed Collapse or Elastic upgrade in HARD/INSANE
    if (this.tier !== 'NORMAL' && safeMidSolids.length >= 3) {
      const extraPlat = safeMidSolids[Math.floor(safeMidSolids.length / 2)];
      if (extraPlat && extraPlat.kind === 'solid') {
        if ((levelId + attemptIndex) % 2 === 0) {
          extraPlat.kind = 'delayed_collapse';
          extraPlat.crumbleDelay = soften ? 0.85 : 0.6;
          extraPlat.collapseReformSec = 2.6;
          extraPlat.evolvedTrapTag = 'delayed_collapse';
          this.activeTags.add('delayed_collapse');
        } else {
          extraPlat.kind = 'elastic_floor';
          extraPlat.bounceFactor = 1.32;
          extraPlat.evolvedTrapTag = 'elastic_floor';
          this.activeTags.add('elastic_floor');
        }
      }
    }

    // 4. Shadow Trap stalker (HARD / INSANE / milestone NORMAL levels >= 4)
    const enableShadow =
      !soften && (this.tier === 'INSANE' || (this.tier === 'HARD' && levelId % 2 === 1) || levelId === 8 || levelId === 12);
    if (enableShadow) {
      this.activeTags.add('shadow_trap');
      this.shadowTrap = {
        enabled: true,
        x: Math.max(20, spawn.x - 40),
        y: Math.max(80, spawn.y - 60),
        targetX: spawn.x,
        targetY: spawn.y,
        state: 'cooldown',
        timer: this.tier === 'INSANE' ? 3.2 : 4.4,
        strikeRadius: this.tier === 'INSANE' ? 34 : 28,
        cooldownSec: this.tier === 'INSANE' ? 4.2 : 5.4,
        eyePulse: 0,
      };
    }

    return {
      addedPlatforms,
      shadowEnabled: enableShadow,
    };
  }

  getActiveGravityOverride(): 1 | -1 {
    return this.gravityFlipTimeLeft > 0 ? -1 : 1;
  }

  /**
   * Steps platform-level evolved mechanics cleanly synchronized with platform colliders.
   */
  stepEvolvedPlatform(
    plat: PlatformDef & {
      origX: number;
      origY: number;
      vx: number;
      vy: number;
      phase: number;
      broken: boolean;
      active: boolean;
      isPhasedOut: boolean;
      phaseFraction: number;
      revealed: boolean;
      revealFlash: number;
      crumbling: boolean;
      evo: EvolvedPlatformState;
    },
    playerStandingHere: boolean,
    playerCx: number,
    playerCy: number,
    dt: number,
    events: TrapEvolutionEvent[]
  ): void {
    const evo = plat.evo;

    // 1. PHANTOM FLOOR: Looks completely normal, vanishes on approach, reforms cleanly after interval
    if (plat.kind === 'phantom_floor' && plat.active) {
      const dist = Math.hypot(playerCx - (plat.x + plat.w / 2), playerCy - (plat.y + plat.h / 2));
      if (evo.phantomState === 'armed') {
        if (dist < 76 || playerStandingHere) {
          evo.phantomState = 'vanished';
          evo.phantomTimer = this.tier === 'INSANE' ? 1.85 : 1.55;
          plat.isPhasedOut = true;
          plat.revealed = true;
          plat.revealFlash = 0.25;
          events.push({
            kind: 'phantom_vanish',
            x: plat.x + plat.w / 2,
            y: plat.y,
            textBn: 'ভ্যানিশ ফ্লোর! 👻',
            color: '#c084fc',
          });
        }
      } else if (evo.phantomState === 'vanished') {
        evo.phantomTimer -= dt;
        if (evo.phantomTimer <= 0) {
          evo.phantomState = 'cooldown';
          evo.phantomTimer = 1.45;
          plat.isPhasedOut = false;
          plat.revealFlash = 0.22;
          events.push({
            kind: 'phantom_reappear',
            x: plat.x + plat.w / 2,
            y: plat.y,
            textBn: 'ফিরে এসেছে!',
            color: '#a855f7',
          });
        }
      } else if (evo.phantomState === 'cooldown') {
        evo.phantomTimer -= dt;
        if (evo.phantomTimer <= 0) {
          evo.phantomState = 'armed';
        }
      }
      return;
    }

    // 2. MIMIC PLATFORM: Safe facade, then slides, shrinks, or phases unexpectedly on contact/approach
    if (plat.kind === 'mimic_platform' && plat.active) {
      const dist = Math.hypot(playerCx - (plat.x + plat.w / 2), playerCy - (plat.y + plat.h / 2));
      if (!evo.mimicTriggered && (playerStandingHere || dist < 44)) {
        evo.mimicTriggered = true;
        evo.mimicTimer = 0;
        evo.mimicRestoreTimer = 2.6;
        plat.revealed = true;
        plat.revealFlash = 0.3;
        events.push({
          kind: 'mimic_trigger',
          x: plat.x + plat.w / 2,
          y: plat.y,
          textBn:
            evo.mimicBehavior === 'shrink'
              ? 'মিমিক! ছোট হচ্ছে! 😈'
              : evo.mimicBehavior === 'slide'
                ? 'মিমিক! সরে পালাচ্ছে!'
                : 'মিমিক! অদৃশ্য হচ্ছে!',
          color: '#f43f5e',
        });
      }

      if (evo.mimicTriggered) {
        evo.mimicTimer += dt;
        evo.mimicRestoreTimer -= dt;

        if (evo.mimicBehavior === 'shrink') {
          const t = Math.min(1, evo.mimicTimer / 0.45);
          const targetW = Math.max(36, Math.round(evo.origW * (1 - 0.48 * t)));
          const centerX = plat.origX + evo.origW / 2;
          plat.w = targetW;
          plat.x = centerX - targetW / 2;
        } else if (evo.mimicBehavior === 'slide') {
          const prevX = plat.x;
          const slideSpan = 66;
          plat.x = plat.origX + Math.sin(evo.mimicTimer * 4.5) * slideSpan;
          plat.vx = (plat.x - prevX) / Math.max(dt, 0.001);
        } else {
          // phase blink
          plat.isPhasedOut = evo.mimicTimer > 0.28 && evo.mimicTimer < 1.55;
        }

        if (evo.mimicRestoreTimer <= 0) {
          evo.mimicTriggered = false;
          plat.x = plat.origX;
          plat.w = evo.origW;
          plat.vx = 0;
          plat.isPhasedOut = false;
        }
      }
      return;
    }

    // 3. VANISHING BRIDGE: Multi-segment coordinated wave disappearing & reappearing
    if (plat.kind === 'vanishing_bridge' && plat.active) {
      const onDur = plat.activeDuration ?? 1.45;
      const offDur = plat.offDuration ?? 0.9;
      const cycle = onDur + offDur;
      const speedMult = this.tier === 'INSANE' ? 1.18 : 1;
      evo.bridgeTimer = (evo.bridgeTimer + dt * speedMult) % cycle;
      plat.isPhasedOut = evo.bridgeTimer >= onDur;
      plat.phaseFraction = plat.isPhasedOut ? 1 : evo.bridgeTimer / onDur;
      return;
    }

    // 4. MORPHING WALL: Changes shape (height/width) and position cyclically
    if (plat.kind === 'morphing_wall' && plat.active) {
      const prevX = plat.x;
      const prevY = plat.y;
      evo.morphPhase += dt * evo.morphSpeed;
      const s = Math.sin(evo.morphPhase);
      const c = Math.cos(evo.morphPhase * 0.85);
      plat.x = plat.origX + c * evo.morphAmpX;
      plat.y = plat.origY + s * evo.morphAmpY;
      const heightMod = 1 + Math.sin(evo.morphPhase * 1.4) * 0.28;
      plat.h = Math.max(24, Math.round(evo.origH * heightMod));
      plat.vx = (plat.x - prevX) / Math.max(dt, 0.001);
      plat.vy = (plat.y - prevY) / Math.max(dt, 0.001);
      if (Math.abs(s) > 0.992 && Math.random() < 0.08) {
        events.push({
          kind: 'morph_wall_shift',
          x: plat.x + plat.w / 2,
          y: plat.y + plat.h / 2,
          textBn: 'দেয়াল নড়ছে!',
          color: '#fb923c',
        });
      }
      return;
    }

    // 5. DELAYED COLLAPSE: Steady on contact, cracks after delay, collapses, then reforms cleanly
    if (plat.kind === 'delayed_collapse') {
      if (!plat.broken) {
        if (playerStandingHere && !evo.delayedArmed) {
          evo.delayedArmed = true;
          evo.delayedCountdown = plat.crumbleDelay ?? 0.65;
          plat.crumbling = true;
          plat.revealed = true;
          plat.revealFlash = 0.22;
          events.push({
            kind: 'delayed_collapse_crack',
            x: plat.x + plat.w / 2,
            y: plat.y,
            textBn: 'ফাটল ধরেছে... ⏳',
            color: '#f59e0b',
          });
        }
        if (evo.delayedArmed) {
          evo.delayedCountdown -= dt;
          if (evo.delayedCountdown <= 0) {
            plat.broken = true;
            plat.crumbling = false;
            evo.delayedReformTimer = plat.collapseReformSec ?? 2.6;
            events.push({
              kind: 'delayed_collapse_break',
              x: plat.x + plat.w / 2,
              y: plat.y + plat.h / 2,
              textBn: 'ভেঙে পড়ল! 💥',
              color: '#ff2e4c',
            });
          }
        }
      } else {
        evo.delayedReformTimer -= dt;
        if (evo.delayedReformTimer <= 0) {
          plat.broken = false;
          evo.delayedArmed = false;
          plat.crumbling = false;
          plat.revealFlash = 0.28;
          events.push({
            kind: 'delayed_collapse_reform',
            x: plat.x + plat.w / 2,
            y: plat.y,
            textBn: 'পুনর্গঠিত!',
            color: '#22d3ee',
          });
        }
      }
    }
  }

  /**
   * Steps Shadow Trap, Teleport Traps, Fake Exit Traps, Clone Decoys, Gravity Switch Traps,
   * and returns whether the player was killed by Shadow Strike or warped by a Teleport Trap.
   */
  stepGlobalTraps(
    dt: number,
    player: { x: number; y: number; w: number; h: number; vx: number; vy: number; facing: 1 | -1 },
    events: TrapEvolutionEvent[]
  ): {
    shadowKill: boolean;
    teleportTo: { x: number; y: number } | null;
    fakeExitAmbushTriggered: boolean;
  } {
    let shadowKill = false;
    let teleportTo: { x: number; y: number } | null = null;
    let fakeExitAmbushTriggered = false;
    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;

    // 1. SHADOW TRAP
    if (this.shadowTrap.enabled) {
      const sh = this.shadowTrap;
      sh.eyePulse += dt * 7;
      if (sh.state === 'cooldown' || sh.state === 'stalking') {
        const trailX = pcx - player.facing * 52;
        const trailY = pcy - 34 + Math.sin(sh.eyePulse * 0.5) * 8;
        sh.x += (trailX - sh.x) * Math.min(1, dt * 4.2);
        sh.y += (trailY - sh.y) * Math.min(1, dt * 4.2);
        sh.timer -= dt;
        if (sh.timer <= 0) {
          sh.state = 'locking';
          sh.timer = this.tier === 'INSANE' ? 0.65 : 0.82;
          sh.targetX = pcx + player.vx * 0.14;
          sh.targetY = pcy;
          events.push({
            kind: 'shadow_lock',
            x: sh.targetX,
            y: sh.targetY,
            textBn: 'ছায়ার নিশানা! সর! 👁️',
            color: '#a855f7',
          });
        }
      } else if (sh.state === 'locking') {
        sh.x += (sh.targetX - sh.x) * Math.min(1, dt * 9);
        sh.y += (sh.targetY - 24 - sh.y) * Math.min(1, dt * 9);
        sh.timer -= dt;
        if (sh.timer <= 0) {
          sh.state = 'striking';
          sh.timer = 0.24;
          sh.x = sh.targetX;
          sh.y = sh.targetY;
          events.push({
            kind: 'shadow_strike',
            x: sh.targetX,
            y: sh.targetY,
            textBn: 'ছায়া আঘাত! 💀',
            color: '#ff2e4c',
          });
        }
      } else if (sh.state === 'striking') {
        const hitDist = Math.hypot(pcx - sh.targetX, pcy - sh.targetY);
        if (hitDist <= sh.strikeRadius) {
          shadowKill = true;
        }
        sh.timer -= dt;
        if (sh.timer <= 0) {
          sh.state = 'cooldown';
          sh.timer = sh.cooldownSec;
        }
      }
    }

    // 2. TELEPORT TRAPS (fair destinations guaranteed)
    for (const tp of this.teleportNodes) {
      if (tp.cooldown > 0) tp.cooldown = Math.max(0, tp.cooldown - dt);
      if (tp.activeFlash > 0) tp.activeFlash = Math.max(0, tp.activeFlash - dt);
      if (tp.cooldown <= 0 && tp.usesLeft > 0) {
        const hit =
          player.x < tp.x + tp.w &&
          player.x + player.w > tp.x &&
          player.y < tp.y + tp.h &&
          player.y + player.h > tp.y;
        if (hit) {
          tp.cooldown = 3.5;
          tp.activeFlash = 0.45;
          tp.usesLeft -= 1;
          teleportTo = { x: tp.destX, y: tp.destY };
          events.push({
            kind: 'teleport_warp',
            x: tp.x + tp.w / 2,
            y: tp.y,
            destX: tp.destX,
            destY: tp.destY,
            textBn: 'টেলিপোর্ট ফাঁদ! কোথায় এলি?! 🌀',
            color: '#22d3ee',
          });
        }
      }
    }

    // 3. FAKE EXIT TRAPS (triggers surprise gauntlet challenge instead of completing level)
    for (const fe of this.fakeExitNodes) {
      if (fe.revealTimer > 0) fe.revealTimer = Math.max(0, fe.revealTimer - dt);
      if (!fe.triggered) {
        const hit =
          player.x < fe.x + fe.w &&
          player.x + player.w > fe.x &&
          player.y < fe.y + fe.h &&
          player.y + player.h > fe.y;
        if (hit) {
          fe.triggered = true;
          fe.revealTimer = 0.85;
          fe.isOpeningAmbush = true;
          fakeExitAmbushTriggered = true;
          events.push({
            kind: 'fake_exit_ambush',
            x: fe.x + fe.w / 2,
            y: fe.y,
            textBn: 'ভুয়া এক্সিট! সারপ্রাইজ চ্যালেঞ্জ! 😈',
            color: '#ff2e4c',
          });
        }
      }
    }

    // 4. CLONE DECOYS (touching a fake platform or fake spike shatters it cleanly!)
    for (const dec of this.cloneDecoys) {
      dec.shimmerPhase += dt * 4.5;
      if (dec.shattered) {
        dec.reformTimer -= dt;
        if (dec.reformTimer <= 0) {
          dec.shattered = false;
        }
        continue;
      }
      const hit =
        player.x < dec.x + dec.w &&
        player.x + player.w > dec.x &&
        player.y < dec.y + dec.h &&
        player.y + player.h > dec.y;
      if (hit) {
        dec.shattered = true;
        dec.reformTimer = 3.2;
        events.push({
          kind: 'clone_shatter',
          x: dec.x + dec.w / 2,
          y: dec.y + dec.h / 2,
          textBn: 'ক্লোন ভ্রম! আসল নয়! ✨',
          color: '#38bdf8',
        });
      }
    }

    // 5. GRAVITY SWITCH TRAP
    if (this.gravityFlipTimeLeft > 0) {
      this.gravityFlipTimeLeft -= dt;
      if (this.gravityFlipTimeLeft <= 0) {
        this.gravityFlipTimeLeft = 0;
        events.push({
          kind: 'gravity_switch_end',
          x: pcx,
          y: pcy,
          textBn: 'গ্রেভিটি স্বাভাবিক!',
          color: '#22ff88',
        });
      }
    }
    for (const gs of this.gravitySwitchNodes) {
      gs.pulsePhase += dt * 4;
      if (gs.cooldown > 0) gs.cooldown = Math.max(0, gs.cooldown - dt);
      if (gs.activeFlipTimer > 0) gs.activeFlipTimer = Math.max(0, gs.activeFlipTimer - dt);
      if (gs.cooldown <= 0 && this.hasOverheadCeilingGlobal) {
        const hit =
          player.x < gs.x + gs.w &&
          player.x + player.w > gs.x &&
          player.y < gs.y + gs.h &&
          player.y + player.h > gs.y;
        if (hit) {
          gs.cooldown = 4.0;
          gs.activeFlipTimer = gs.flipDuration;
          this.gravityFlipTimeLeft = gs.flipDuration;
          events.push({
            kind: 'gravity_switch_flip',
            x: gs.x + gs.w / 2,
            y: gs.y + gs.h / 2,
            textBn: 'গ্রেভিটি সুইচ! উল্টে গেল! 🙃',
            color: '#22ff88',
          });
        }
      }
    }

    return {
      shadowKill,
      teleportTo,
      fakeExitAmbushTriggered,
    };
  }

  getSnapshot(): TrapEvolutionSnapshot {
    return {
      tier: this.tier,
      activeCombination: this.activeCombination,
      combinationLabelBn: this.activeCombination
        ? COMBINATION_LABELS_BN[this.activeCombination]
        : null,
      shadowTrap: { ...this.shadowTrap },
      teleportNodes: this.teleportNodes.map((n) => ({ ...n })),
      fakeExitNodes: this.fakeExitNodes.map((n) => ({ ...n })),
      gravitySwitchNodes: this.gravitySwitchNodes.map((n) => ({ ...n })),
      cloneDecoys: this.cloneDecoys.map((n) => ({ ...n })),
      activeEvolvedTags: Array.from(this.activeTags),
    };
  }
}
