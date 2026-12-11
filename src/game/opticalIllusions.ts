import type {
  DoorDef,
  GraphicsSettings,
  OpticalIllusionType,
  PlatformDef,
} from './types';

export interface PlatformVisualTransform {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  preWarningGlow: number;
  deceptiveCrumbleWarning: boolean;
  fakeMovingRailSpan: number;
  illusionTag?: OpticalIllusionType;
}

export interface PerspectiveBridgeVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export interface DuplicatePlatformGhost {
  x: number;
  y: number;
  w: number;
  h: number;
  phaseOffset: number;
}

export interface FalseExitVisual {
  x: number;
  y: number;
  w: number;
  h: number;
  dissolved: boolean;
  dissolveAlpha: number;
  isFakeFinishRibbon?: boolean;
}

export interface OpticalIllusionFrameSnapshot {
  activeIllusions: OpticalIllusionType[];
  worldRotationRad: number;
  bgVectionVx: number;
  perspectiveBridges: PerspectiveBridgeVisual[];
  duplicateGhosts: DuplicatePlatformGhost[];
  falseExits: FalseExitVisual[];
  platformTransforms: Map<string, PlatformVisualTransform>;
  shadowSweepGlobalX: number;
}

function hashSeed(n: number): number {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ALL_OPTICAL_ILLUSION_TYPES: readonly OpticalIllusionType[] = [
  'fake_depth',
  'perspective_illusion',
  'false_shadow',
  'fake_safe_visual',
  'moving_background',
  'fake_distance',
  'disappearing_visual',
  'duplicate_platform',
  'false_exit_visual',
  'perspective_rotation',
  'shadow_movement',
  'visual_scale',
  'fake_moving_platform',
  'deceptive_anim',
  'platform_resizing',
  'fake_finish_effect',
  'illusion_transition',
] as const;

export const ILLUSION_LABELS_BN: Record<OpticalIllusionType, string> = {
  fake_depth: 'ভ্রান্ত গভীরতা (Fake Depth)',
  perspective_illusion: 'দৃষ্টিকোণ ধাঁধা (Perspective)',
  false_shadow: 'ভুয়া ছায়া (False Shadow)',
  fake_safe_visual: 'নকল নিরাপদ ঝিলিক',
  moving_background: 'চলন্ত ব্যাকগ্রাউন্ড ভ্রম',
  fake_distance: 'দূরত্ব বিভ্রম (Fake Distance)',
  disappearing_visual: 'অদৃশ্য দৃশ্য (Visual Fade)',
  duplicate_platform: 'নকল ছায়া-প্ল্যাটফর্ম',
  false_exit_visual: 'মায়াবী নকল দরজা',
  perspective_rotation: 'কাত হওয়া দুনিয়া',
  shadow_movement: 'চলমান ছায়া',
  visual_scale: 'সংকোচন-প্রসারণ ভ্রম',
  fake_moving_platform: 'নকল চলন্ত প্ল্যাটফর্ম',
  deceptive_anim: 'ধোঁকাবাজ অ্যানিমেশন',
  platform_resizing: 'প্ল্যাটফর্ম রিসাইজ বিভ্রম',
  fake_finish_effect: 'ভুয়া ফিনিশ লাইন ভ্রম',
  illusion_transition: 'মায়াবী লেভেল ট্রানজিশন',
};

/**
 * Dedicated Optical Illusion Engine (X.4 + Extreme Prank Upgrade).
 * Strictly separated from collision geometry: computes visual-only transforms,
 * decoys, shadows, fake moving rails, resizing pulses, and vection cues WITHOUT ever corrupting physics bounds.
 */
export class OpticalIllusionEngine {
  private activeIllusions: OpticalIllusionType[] = [];
  private targetPlatformIds = new Map<OpticalIllusionType, string[]>();
  private tempInvisiblePlatformIds = new Set<string>();
  private perspectiveBridges: PerspectiveBridgeVisual[] = [];
  private duplicateGhosts: DuplicatePlatformGhost[] = [];
  private falseExits: FalseExitVisual[] = [];
  private platformTransforms = new Map<string, PlatformVisualTransform>();
  private worldRotationRad = 0;
  private bgVectionVx = 0;
  private shadowSweepGlobalX = 0;
  private levelSeed = 1;

  reset(): void {
    this.activeIllusions = [];
    this.targetPlatformIds.clear();
    this.tempInvisiblePlatformIds.clear();
    this.perspectiveBridges = [];
    this.duplicateGhosts = [];
    this.falseExits = [];
    this.platformTransforms.clear();
    this.worldRotationRad = 0;
    this.bgVectionVx = 0;
    this.shadowSweepGlobalX = 0;
  }

  setTemporaryInvisiblePlatforms(ids: string[]): void {
    this.tempInvisiblePlatformIds.clear();
    for (const id of ids) {
      this.tempInvisiblePlatformIds.add(id);
    }
  }

  configureForAttempt(params: {
    levelId: number;
    attemptIndex: number;
    activeIllusions: OpticalIllusionType[];
    platforms: Array<PlatformDef & { essential?: boolean }>;
    doors: DoorDef[];
    spawn: { x: number; y: number };
  }): void {
    this.reset();
    const { levelId, attemptIndex, activeIllusions, platforms, doors, spawn } = params;
    this.activeIllusions = [...activeIllusions];
    this.levelSeed = hashSeed(levelId * 53 + attemptIndex * 29 + 11);
    const rand = seededRand(this.levelSeed);

    // Pick safe mid-corridor platforms (never alter spawn pad or door landing pad invisibly)
    const eligibleMid = platforms.filter((p) => {
      if (p.kind === 'invisible_block' || p.kind === 'invisible_safe' || p.kind === 'fake_solid') {
        return false;
      }
      if (p.x < spawn.x + 180) return false;
      const nearDoor = doors.some((d) => p.x <= d.x + d.w + 60 && p.x + p.w >= d.x - 60);
      if (nearDoor) return false;
      return true;
    });

    const solidMid = eligibleMid.filter((p) => p.kind === 'solid' && p.w >= 64);

    // Pre-register transform slots for eligible platforms (zero per-frame Map churn)
    for (const p of eligibleMid) {
      this.platformTransforms.set(p.id, {
        offsetX: 0,
        offsetY: 0,
        scaleX: 1,
        scaleY: 1,
        alpha: 1,
        shadowOffsetX: 6,
        shadowOffsetY: 0,
        preWarningGlow: 0,
        deceptiveCrumbleWarning: false,
        fakeMovingRailSpan: 0,
      });
    }

    const assignTargets = (type: OpticalIllusionType, pool: PlatformDef[], count: number) => {
      const chosen: string[] = [];
      for (let i = 0; i < pool.length && chosen.length < count; i++) {
        const pick = pool[Math.floor(rand() * pool.length)];
        if (pick && !chosen.includes(pick.id)) {
          chosen.push(pick.id);
          const tr = this.platformTransforms.get(pick.id);
          if (tr && !tr.illusionTag) {
            tr.illusionTag = type;
          }
        }
      }
      this.targetPlatformIds.set(type, chosen);
    };

    if (activeIllusions.includes('fake_depth')) {
      assignTargets('fake_depth', eligibleMid, 3);
    }
    if (activeIllusions.includes('false_shadow')) {
      assignTargets('false_shadow', eligibleMid, 4);
    }
    if (activeIllusions.includes('shadow_movement')) {
      assignTargets('shadow_movement', eligibleMid, 4);
    }
    if (activeIllusions.includes('fake_distance')) {
      assignTargets('fake_distance', solidMid, 2);
    }
    if (activeIllusions.includes('disappearing_visual')) {
      assignTargets('disappearing_visual', solidMid, 2);
    }
    if (activeIllusions.includes('visual_scale')) {
      assignTargets('visual_scale', solidMid, 2);
    }
    if (activeIllusions.includes('platform_resizing')) {
      assignTargets('platform_resizing', solidMid, 3);
    }
    if (activeIllusions.includes('fake_moving_platform')) {
      assignTargets('fake_moving_platform', solidMid, 2);
    }
    if (activeIllusions.includes('deceptive_anim')) {
      assignTargets('deceptive_anim', solidMid, 3);
    }
    if (activeIllusions.includes('fake_safe_visual')) {
      const trapLike = eligibleMid.filter(
        (p) => p.kind === 'crumble' || p.kind === 'temp_safe' || p.kind === 'hidden_hole'
      );
      assignTargets('fake_safe_visual', trapLike.length > 0 ? trapLike : eligibleMid, 2);
    }

    // Perspective illusion: angled decorative bridge beams across gaps
    if (activeIllusions.includes('perspective_illusion') && solidMid.length >= 2) {
      for (let i = 0; i < Math.min(2, solidMid.length - 1); i++) {
        const a = solidMid[i];
        const b = solidMid[i + 1];
        if (a && b && Math.abs(b.x - (a.x + a.w)) < 260) {
          this.perspectiveBridges.push({
            x1: a.x + a.w - 4,
            y1: a.y + 4,
            x2: b.x + 4,
            y2: b.y + 10,
            color: i % 2 === 0 ? 'rgba(168, 85, 247, 0.38)' : 'rgba(56, 189, 248, 0.34)',
          });
        }
      }
    }

    // Duplicate platform: purely visual ghost mirror decoys
    if (activeIllusions.includes('duplicate_platform') && solidMid.length > 0) {
      for (let i = 0; i < Math.min(2, solidMid.length); i++) {
        const src = solidMid[Math.floor(rand() * solidMid.length)];
        if (!src) continue;
        this.duplicateGhosts.push({
          x: src.x + (i % 2 === 0 ? 18 : -18),
          y: src.y - 54,
          w: Math.min(115, src.w),
          h: Math.min(24, src.h),
          phaseOffset: i * 1.4,
        });
      }
    }

    // False exit visual or Fake Finish Line effect
    if (
      (activeIllusions.includes('false_exit_visual') || activeIllusions.includes('fake_finish_effect')) &&
      solidMid.length > 0
    ) {
      const anchor = solidMid[Math.floor(solidMid.length * (activeIllusions.includes('fake_finish_effect') ? 0.68 : 0.55))];
      if (anchor && anchor.w >= 80) {
        this.falseExits.push({
          x: anchor.x + Math.round(anchor.w * 0.5) - 18,
          y: anchor.y - 52,
          w: 36,
          h: 52,
          dissolved: false,
          dissolveAlpha: 1,
          isFakeFinishRibbon: activeIllusions.includes('fake_finish_effect'),
        });
      }
    }
  }

  update(params: {
    time: number;
    dt: number;
    camX: number;
    playerX: number;
    playerY: number;
    platforms: Array<PlatformDef & { crumbling?: boolean; isPhasedOut?: boolean }>;
    graphics: GraphicsSettings;
    screenShakeEnabled: boolean;
    reducedMotion?: boolean;
  }): { falseExitDissolvedNow?: FalseExitVisual } {
    const {
      time,
      dt,
      camX,
      playerX,
      playerY,
      platforms,
      graphics,
      screenShakeEnabled,
      reducedMotion,
    } = params;

    let falseExitDissolvedNow: FalseExitVisual | undefined;

    // 1. Moving background vection speed (unexpected directional drift)
    this.bgVectionVx =
      this.activeIllusions.includes('moving_background') && graphics.motionEffects && !graphics.performanceMode
        ? Math.sin(time * 0.65) * 56 + Math.cos(time * 1.35) * 28
        : 0;

    // 2. Subtle viewport perspective rotation (strictly visual camera tilt; physics axes stay untouched)
    const allowTilt =
      this.activeIllusions.includes('perspective_rotation') &&
      graphics.motionEffects &&
      screenShakeEnabled &&
      !graphics.performanceMode &&
      !reducedMotion &&
      graphics.preset !== 'low';
    if (allowTilt) {
      const targetRot = Math.sin(time * 0.72) * 0.036; // ~±2.06 deg
      this.worldRotationRad += (targetRot - this.worldRotationRad) * Math.min(1, dt * 4);
    } else {
      this.worldRotationRad += (0 - this.worldRotationRad) * Math.min(1, dt * 6);
    }

    // 3. Sweeping independent shadow wave
    this.shadowSweepGlobalX = this.activeIllusions.includes('shadow_movement')
      ? Math.sin(time * 1.45) * 26
      : 0;

    // Reset all transforms smoothly first
    for (const tr of this.platformTransforms.values()) {
      tr.offsetX = 0;
      tr.offsetY = 0;
      tr.scaleX = 1;
      tr.scaleY = 1;
      tr.alpha = 1;
      tr.shadowOffsetX = 6;
      tr.shadowOffsetY = 0;
      tr.preWarningGlow = 0;
      tr.deceptiveCrumbleWarning = false;
      tr.fakeMovingRailSpan = 0;
    }

    // Ensure temp-invisible platforms have a transform entry even if outside mid-pool
    for (const pid of this.tempInvisiblePlatformIds) {
      let tr = this.platformTransforms.get(pid);
      if (!tr) {
        tr = {
          offsetX: 0,
          offsetY: 0,
          scaleX: 1,
          scaleY: 1,
          alpha: 1,
          shadowOffsetX: 6,
          shadowOffsetY: 0,
          preWarningGlow: 0,
          deceptiveCrumbleWarning: false,
          fakeMovingRailSpan: 0,
        };
        this.platformTransforms.set(pid, tr);
      }
      const plat = platforms.find((p) => p.id === pid);
      const dist = plat ? Math.hypot(playerX - (plat.x + plat.w / 2), playerY - plat.y) : 999;
      // Fair proximity shimmer when close (< 90px), otherwise nearly invisible!
      tr.alpha = dist < 90 ? 0.24 : 0.04;
    }

    const fakeDepthIds = this.targetPlatformIds.get('fake_depth') ?? [];
    for (let i = 0; i < fakeDepthIds.length; i++) {
      const tr = this.platformTransforms.get(fakeDepthIds[i]);
      if (!tr) continue;
      tr.offsetX = Math.sin(camX * 0.012 + i * 1.3) * 4.5;
      tr.offsetY = Math.cos(time * 1.8 + i) * 2.5;
    }

    const falseShadowIds = this.targetPlatformIds.get('false_shadow') ?? [];
    for (let i = 0; i < falseShadowIds.length; i++) {
      const tr = this.platformTransforms.get(falseShadowIds[i]);
      if (!tr) continue;
      tr.shadowOffsetX = (i % 2 === 0 ? 1 : -1) * (18 + Math.sin(time * 1.3 + i) * 10);
      tr.shadowOffsetY = 6;
    }

    const shadowMoveIds = this.targetPlatformIds.get('shadow_movement') ?? [];
    for (let i = 0; i < shadowMoveIds.length; i++) {
      const tr = this.platformTransforms.get(shadowMoveIds[i]);
      if (!tr) continue;
      tr.shadowOffsetX += Math.sin(time * 1.8 + i * 0.9) * 22;
    }

    const fakeDistIds = this.targetPlatformIds.get('fake_distance') ?? [];
    for (let i = 0; i < fakeDistIds.length; i++) {
      const pid = fakeDistIds[i];
      const tr = this.platformTransforms.get(pid);
      const plat = platforms.find((p) => p.id === pid);
      if (!tr || !plat) continue;
      const dist = Math.abs(playerX - (plat.x + plat.w / 2));
      const blend = Math.max(0, Math.min(1, (dist - 120) / 140));
      tr.offsetX += Math.sin(time * 2.2 + i) * 7.5 * blend;
    }

    // Fake Moving Platform: static platform visually oscillates & shows a ghost rail until approached closely
    const fakeMoveIds = this.targetPlatformIds.get('fake_moving_platform') ?? [];
    for (let i = 0; i < fakeMoveIds.length; i++) {
      const pid = fakeMoveIds[i];
      const tr = this.platformTransforms.get(pid);
      const plat = platforms.find((p) => p.id === pid);
      if (!tr || !plat) continue;
      const dist = Math.abs(playerX - (plat.x + plat.w / 2));
      const blend = Math.max(0, Math.min(1, (dist - 95) / 110));
      tr.offsetX += Math.sin(time * 2.5 + i * 1.7) * 22 * blend;
      tr.offsetY += Math.cos(time * 2.0 + i) * 4 * blend;
      tr.fakeMovingRailSpan = 26;
    }

    // Deceptive Animation: solid platform mimics a shaking/cracking unstable trap visually without ever breaking
    const deceptiveIds = this.targetPlatformIds.get('deceptive_anim') ?? [];
    for (let i = 0; i < deceptiveIds.length; i++) {
      const tr = this.platformTransforms.get(deceptiveIds[i]);
      if (!tr) continue;
      tr.deceptiveCrumbleWarning = true;
      tr.offsetX += Math.sin(time * 32 + i * 2) * 1.4;
      tr.offsetY += Math.cos(time * 28 + i) * 0.9;
    }

    const disappIds = this.targetPlatformIds.get('disappearing_visual') ?? [];
    for (let i = 0; i < disappIds.length; i++) {
      const pid = disappIds[i];
      if (this.tempInvisiblePlatformIds.has(pid)) continue;
      const tr = this.platformTransforms.get(pid);
      if (!tr) continue;
      const wave = Math.sin(time * 2.1 + i * 1.7);
      tr.alpha = wave < -0.15 ? 0.14 : 0.45 + (wave + 0.15) * 0.48;
    }

    const scaleIds = this.targetPlatformIds.get('visual_scale') ?? [];
    for (let i = 0; i < scaleIds.length; i++) {
      const tr = this.platformTransforms.get(scaleIds[i]);
      if (!tr) continue;
      const pulse = Math.sin(time * 2.6 + i * 1.2);
      tr.scaleX = 1 + pulse * 0.11;
      tr.scaleY = 1 - pulse * 0.09;
    }

    // Unexpected Platform Resizing (dramatic width/height optical illusion pulse)
    const resizeIds = this.targetPlatformIds.get('platform_resizing') ?? [];
    for (let i = 0; i < resizeIds.length; i++) {
      const tr = this.platformTransforms.get(resizeIds[i]);
      if (!tr) continue;
      const wave = Math.sin(time * 3.1 + i * 1.9);
      tr.scaleX *= 1 + wave * 0.22;
      tr.scaleY *= 1 - wave * 0.16;
    }

    const fakeSafeIds = this.targetPlatformIds.get('fake_safe_visual') ?? [];
    for (let i = 0; i < fakeSafeIds.length; i++) {
      const tr = this.platformTransforms.get(fakeSafeIds[i]);
      if (!tr) continue;
      tr.preWarningGlow = 0.35 + Math.sin(time * 4.5 + i) * 0.25;
    }

    // 4. False decorative exit / Fake Finish Line dissolve check
    for (const fe of this.falseExits) {
      if (!fe.dissolved) {
        const dist = Math.hypot(playerX - (fe.x + fe.w / 2), playerY - (fe.y + fe.h / 2));
        if (dist < 78) {
          fe.dissolved = true;
          falseExitDissolvedNow = fe;
        }
      } else if (fe.dissolveAlpha > 0) {
        fe.dissolveAlpha = Math.max(0, fe.dissolveAlpha - dt * 2.4);
      }
    }

    return { falseExitDissolvedNow };
  }

  getSnapshot(): OpticalIllusionFrameSnapshot {
    return {
      activeIllusions: this.activeIllusions,
      worldRotationRad: this.worldRotationRad,
      bgVectionVx: this.bgVectionVx,
      perspectiveBridges: this.perspectiveBridges,
      duplicateGhosts: this.duplicateGhosts,
      falseExits: this.falseExits,
      platformTransforms: this.platformTransforms,
      shadowSweepGlobalX: this.shadowSweepGlobalX,
    };
  }
}
