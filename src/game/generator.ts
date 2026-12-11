import { getDifficultyTier, getWorldThemeForLevel } from './themes';
import type {
  CheckpointDef,
  DoorDef,
  EvolutionDirective,
  GravityZoneDef,
  HazardDef,
  LevelDef,
  PlatformDef,
  PlayerBehaviorProfile,
  TrapPersonality,
  TriggerZoneDef,
  TrollButtonDef,
  UndergroundHunterType,
} from './types';

interface PersonalityDef {
  id: string;
  label: string;
  preferredTrap: string;
}

const PERSONALITIES: PersonalityDef[] = [
  { id: 'trickster', label: 'প্রতারক', preferredTrap: 'ভুয়া মেঝে ও নকল দরজা' },
  { id: 'stealth', label: 'অদৃশ্য', preferredTrap: 'অদৃশ্য ব্লক ও লুকানো কাঁটা' },
  { id: 'kinetic', label: 'গতিময়', preferredTrap: 'ঘূর্ণায়মান ও টেলিপোর্ট প্ল্যাটফর্ম' },
  { id: 'patience', label: 'ধৈর্যনাশক', preferredTrap: 'ক্ষণস্থায়ী সেতু ও অপেক্ষার ফাঁদ' },
  { id: 'gravity', label: 'মাধ্যাকর্ষণ', preferredTrap: 'উল্টো গ্রেভিটি ও আবহাওয়া ঝটকা' },
  { id: 'labyrinth', label: 'গোলকধাঁধা', preferredTrap: 'সুইচ-তালা ও গোপন উঁচু পথ' },
  { id: 'chaos', label: 'বিশৃঙ্খলা', preferredTrap: 'বহুমুখী চরম ট্রল ফাঁদ' },
];

const BENGALI_PREFIXES = [
  'অতল',
  'ছায়া',
  'ভ্রান্ত',
  'নিষিদ্ধ',
  'রক্তিম',
  'বিষাক্ত',
  'অদৃশ্য',
  'পাগলা',
  'কাঁটাময়',
  'ধোঁকাবাজ',
  'মায়াবী',
  'শয়তানি',
  'অন্তহীন',
  'জ্বলন্ত',
  'হিমশীতল',
];

const BENGALI_NOUNS = [
  'সেতু',
  'গোলকধাঁধা',
  'প্রাসাদ',
  'খাদ',
  'দুর্গ',
  'সুড়ঙ্গ',
  'মিনার',
  'চক্রব্যূহ',
  'ফাঁদ',
  'সীমানা',
  'নরকপথ',
  'আখড়া',
];

const BENGALI_SUBTITLES = [
  'সামনের প্রতিটি পা ফেলিস মেপে মেপে!',
  'যেখানে সবচেয়ে নিরাপদ মনে হবে, বিপদ ঠিক সেখানেই!',
  'দুটি পথ আছে—কিন্তু কোনটা তোকে বাঁচাবে?',
  'সময়ের সাথে পাল্লা না দিলে পথ মিলিয়ে যাবে!',
  'উপরে তাকা, নিচে তাকা—গোপন পথও খুঁজিস!',
  'এখানে বিশ্বাস মানেই পরাজয়!',
];

export function seedForLevel(levelId: number): number {
  let h = (levelId * 2654435761) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickPersonality(levelId: number): PersonalityDef {
  const safeId = Number.isFinite(levelId) ? Math.max(1, Math.floor(levelId)) : 1;
  const tier = getDifficultyTier(safeId);
  const pool =
    tier.id === 'beginner_troll'
      ? PERSONALITIES.slice(0, 4)
      : PERSONALITIES;
  const len = Math.max(1, pool.length);
  const idx = (((safeId * 5 + Math.floor(safeId / 7)) % len) + len) % len;
  const prevIdx = ((((safeId - 1) * 5 + Math.floor((safeId - 1) / 7)) % len) + len) % len;
  const finalIdx = idx === prevIdx ? (idx + 1) % len : idx;
  return pool[finalIdx] ?? pool[0];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function shiftPlatform(p: PlatformDef, sx: number, sy: number, prefix: string): PlatformDef {
  return {
    ...p,
    id: `${prefix}${p.id}`,
    x: p.x + sx,
    y: p.y + sy,
    pivotX: p.pivotX !== undefined ? p.pivotX + sx : undefined,
    pivotY: p.pivotY !== undefined ? p.pivotY + sy : undefined,
  };
}

function shiftHazard(h: HazardDef, sx: number, sy: number, prefix: string): HazardDef {
  return {
    ...h,
    id: `${prefix}${h.id}`,
    x: h.x + sx,
    y: h.y + sy,
    triggerX: h.triggerX !== undefined ? h.triggerX + sx : undefined,
    triggerYMin: h.triggerYMin !== undefined ? h.triggerYMin + sy : undefined,
    triggerYMax: h.triggerYMax !== undefined ? h.triggerYMax + sy : undefined,
    minX: h.minX !== undefined ? h.minX + sx : undefined,
    maxX: h.maxX !== undefined ? h.maxX + sx : undefined,
  };
}

function shiftDoor(d: DoorDef, sx: number, sy: number, prefix: string): DoorDef {
  return {
    ...d,
    id: `${prefix}${d.id}`,
    x: d.x + sx,
    y: d.y + sy,
    evadeOffsets: d.evadeOffsets?.map((o) => ({ x: o.x + sx, y: o.y + sy })),
  };
}

/**
 * Validates that a generated level has a reachable path from spawn to at least one real door
 * within the player physics envelope (max climb <= 96px, max horizontal gap <= 170px).
 * If any gap is unreachable due to dynamic edge cases, repairs it with a solid stepping bridge.
 */
export function validateAndRepairLevel(level: LevelDef): LevelDef {
  const MAX_GAP = 165;
  const MAX_CLIMB = 92;

  // 0. Sanitize dimensions & deduplicate platform IDs to guarantee zero corrupted/NaN geometry
  const seenPlatIds = new Set<string>();
  level.platforms = level.platforms.filter((p) => {
    if (!p || !p.id || seenPlatIds.has(p.id)) return false;
    if (![p.x, p.y, p.w, p.h].every(Number.isFinite) || p.w < 8 || p.h < 8) return false;
    seenPlatIds.add(p.id);
    return true;
  });

  // Guarantee solid support beneath active spawn position
  const hasSpawnSupport = level.platforms.some(
    (p) =>
      p.kind !== 'fake_solid' &&
      p.kind !== 'invisible_block' &&
      p.kind !== 'falling_trap' &&
      p.x <= level.spawn.x + 28 &&
      p.x + p.w >= level.spawn.x - 4 &&
      p.y >= level.spawn.y + 16 &&
      p.y <= level.spawn.y + 96
  );
  if (!hasSpawnSupport) {
    level.platforms.unshift({
      id: `spawn_pad_${level.id}_${Math.round(level.spawn.x)}`,
      x: Math.max(10, Math.round(level.spawn.x - 48)),
      y: Math.round(level.spawn.y + 36),
      w: 140,
      h: 48,
      kind: 'solid',
    });
  }

  // 1. Spawn safety guarantee: never allow a hazard directly overlapping spawn
  level.hazards = level.hazards.filter((h) => {
    if (![h.x, h.y, h.w, h.h].every(Number.isFinite) || h.w <= 0 || h.h <= 0) return false;
    const nearSpawnX = h.x + h.w > level.spawn.x - 16 && h.x < level.spawn.x + 68;
    const nearSpawnY = Math.abs(h.y - (level.spawn.y + 24)) < 58;
    return !(nearSpawnX && nearSpawnY && h.kind !== 'fake_spike');
  });

  const traversable = level.platforms.filter(
    (p) =>
      p.kind !== 'fake_solid' &&
      p.kind !== 'invisible_block' &&
      p.kind !== 'falling_trap'
  );

  const effectiveBox = (p: PlatformDef) => {
    if (p.kind === 'moving') {
      const minX = Math.min(p.x, p.x + (p.dx ?? 0));
      const maxX = Math.max(p.x + p.w, p.x + p.w + (p.dx ?? 0));
      const minY = Math.min(p.y, p.y + (p.dy ?? 0));
      const maxY = Math.max(p.y + p.h, p.y + p.h + (p.dy ?? 0));
      return { x1: minX, x2: maxX, yTop: minY, yBot: maxY };
    }
    if (p.kind === 'rotating') {
      const px = p.pivotX ?? p.x;
      const py = p.pivotY ?? p.y;
      const rx = p.orbitRadiusX ?? 75;
      const ry = p.orbitRadiusY ?? 55;
      return {
        x1: px - rx - p.w / 2,
        x2: px + rx + p.w / 2,
        yTop: py - ry - p.h / 2,
        yBot: py + ry + p.h / 2,
      };
    }
    if (p.kind === 'teleport') {
      const minX = Math.min(p.x, p.x + (p.dx ?? 0));
      const maxX = Math.max(p.x + p.w, p.x + p.w + (p.dx ?? 0));
      const minY = Math.min(p.y, p.y + (p.dy ?? 0));
      const maxY = Math.max(p.y + p.h, p.y + p.h + (p.dy ?? 0));
      return { x1: minX, x2: maxX, yTop: minY, yBot: maxY };
    }
    return { x1: p.x, x2: p.x + p.w, yTop: p.y, yBot: p.y };
  };

  const canReach = (a: PlatformDef, b: PlatformDef): boolean => {
    const ba = effectiveBox(a);
    const bb = effectiveBox(b);
    const horizGap = Math.max(0, bb.x1 - ba.x2, ba.x1 - bb.x2);
    const climbNeeded = ba.yTop - bb.yTop;
    if (climbNeeded > MAX_CLIMB) {
      const hasGrav = (level.gravityZones ?? []).some(
        (gz) => gz.x <= Math.max(ba.x2, bb.x2) && gz.x + gz.w >= Math.min(ba.x1, bb.x1)
      );
      if (!hasGrav) return false;
    }
    return horizGap <= MAX_GAP;
  };

  const sorted = [...traversable].sort((a, b) => a.x - b.x);
  if (sorted.length === 0) return level;

  const spawnPlat =
    sorted.find(
      (p) =>
        p.x <= level.spawn.x + 28 &&
        p.x + p.w >= level.spawn.x &&
        p.y >= level.spawn.y
    ) ?? sorted[0];

  const computeReachableFrom = (startPlat: PlatformDef): Set<string> => {
    const visited = new Set<string>([startPlat.id]);
    const queue = [startPlat];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of sorted) {
        if (!visited.has(next.id) && canReach(curr, next)) {
          visited.add(next.id);
          queue.push(next);
        }
      }
    }
    return visited;
  };

  const bridgeTarget = (visited: Set<string>, targetX: number, targetY: number, tag: string) => {
    const goalPlat =
      sorted.find(
        (p) => p.x <= targetX + 40 && p.x + p.w >= targetX - 40 && Math.abs(p.y - targetY) <= 95
      ) ?? sorted[sorted.length - 1];
    if (!goalPlat || visited.has(goalPlat.id)) return;

    const furthest = sorted
      .filter((p) => visited.has(p.id) && p.x <= goalPlat.x + 80)
      .sort((a, b) => b.x + b.w - (a.x + a.w))[0] ?? sorted[0];

    if (furthest && furthest.id !== goalPlat.id) {
      const startX = furthest.x + furthest.w;
      const endX = goalPlat.x;
      const span = endX - startX;
      if (span > 140) {
        const steps = Math.ceil(span / 145);
        for (let s = 1; s < steps; s++) {
          const frac = s / steps;
          const repairPlat: PlatformDef = {
            id: `repair_${level.id}_${tag}_${s}`,
            x: Math.round(startX + span * frac - 45),
            y: Math.round(furthest.y + (goalPlat.y - furthest.y) * frac),
            w: 96,
            h: 22,
            kind: 'solid',
          };
          level.platforms.push(repairPlat);
          sorted.push(repairPlat);
        }
      } else if (furthest.y - goalPlat.y > MAX_CLIMB) {
        const midPlat: PlatformDef = {
          id: `repair_step_${level.id}_${tag}`,
          x: Math.round((furthest.x + furthest.w + goalPlat.x) / 2 - 48),
          y: Math.round((furthest.y + goalPlat.y) / 2),
          w: 96,
          h: 22,
          kind: 'solid',
        };
        level.platforms.push(midPlat);
        sorted.push(midPlat);
      }
    }
  };

  const realDoors = level.doors.filter((d) => !d.isFake);
  const targetDoor = realDoors[0] ?? level.doors[0];
  if (!targetDoor) return level;

  // Verify spawn -> real checkpoints -> real door reachability
  let visited = computeReachableFrom(spawnPlat);
  for (const cp of (level.checkpoints ?? []).filter((c) => !c.isTroll)) {
    const cpReached = sorted.some(
      (p) => visited.has(p.id) && p.x <= cp.x + 50 && p.x + p.w >= cp.x - 50 && Math.abs(p.y - cp.y) <= 85
    );
    if (!cpReached) {
      bridgeTarget(visited, cp.x, cp.y, `cp_${cp.id}`);
      visited = computeReachableFrom(spawnPlat);
    }
  }

  const doorReached = sorted.some(
    (p) =>
      visited.has(p.id) &&
      p.x <= targetDoor.x + targetDoor.w + 70 &&
      p.x + p.w >= targetDoor.x - 70 &&
      Math.abs(p.y - (targetDoor.y + targetDoor.h)) <= 90
  );
  if (!doorReached) {
    bridgeTarget(visited, targetDoor.x, targetDoor.y + targetDoor.h, 'door');
  }

  return level;
}

/**
 * Applies Devil Evolution Engine directives to an assembled level so every
 * elimination genuinely mutates layout, traps, routes, environment, and AI strategy
 * while strictly remaining fair and completable.
 */
export function applyEvolutionMutator(
  level: LevelDef,
  directive?: EvolutionDirective,
  profile?: PlayerBehaviorProfile
): LevelDef {
  if (!directive) return validateAndRepairLevel(level);

  const evoRand = mulberry32(
    seedForLevel(level.id * 97 + directive.evolutionVersion * 131 + directive.attemptCount * 17)
  );
  const v = directive.selectedVariation;
  const worldW = level.worldWidth ?? 2100;
  const worldH = level.worldHeight ?? 720;

  // Find wide solid platforms safely beyond spawn zone for structural pranks
  const midSolids = level.platforms.filter(
    (p) =>
      p.kind === 'solid' &&
      p.w >= 115 &&
      p.x > level.spawn.x + 260 &&
      p.x < worldW - 240
  );

  // 1. Memorized spot mutation: if player died near same X previously, swap mechanic there!
  if (directive.swapMemorizedZoneX !== null) {
    const zx = directive.swapMemorizedZoneX;
    for (const h of level.hazards) {
      if (Math.abs(h.x - zx) < 120 && Math.abs(h.x - level.spawn.x) > 150) {
        if (h.kind === 'pop_spike') {
          h.kind = 'falling_spike';
          h.dir = 'down';
          h.y = Math.max(80, h.y - 210);
          h.stealth = true;
          h.triggerX = h.x - 32;
          h.aiPersonality = 'predictor';
        } else if (h.kind === 'falling_spike') {
          h.kind = 'pop_spike';
          h.dir = 'up';
          h.y = Math.min(worldH - 160, h.y + 190);
          h.triggerRadius = 82;
          h.aiPersonality = 'hunter';
        } else if (h.kind === 'static_spike') {
          h.kind = 'moving_spike';
          h.stealth = true;
          h.triggerRadius = 110;
          h.moveRangeX = 56;
          h.moveSpeed = 148;
          h.aiPersonality = 'guardian';
        }
      }
    }
    for (const p of level.platforms) {
      if (Math.abs(p.x - zx) < 110 && p.w >= 75 && p.x > level.spawn.x + 200) {
        if (p.kind === 'crumble') {
          p.kind = 'hidden_hole';
          p.crumbleDelay = 0.16;
        } else if (p.kind === 'hidden_hole') {
          p.kind = 'temp_safe';
          p.activeDuration = 1.9;
          p.offDuration = 0.95;
        }
      }
    }
  }

  // 2. Category & Habit Counter Structural Mutations
  if (directive.forceEnvWind !== undefined) {
    level.envEventsEnabled = true;
    const anchor = midSolids[Math.floor(midSolids.length * 0.45)];
    if (anchor) {
      level.triggers = level.triggers ?? [];
      level.triggers.push({
        id: `evo_wind_${level.id}_${directive.evolutionVersion}`,
        x: anchor.x + 12,
        y: anchor.y - 160,
        w: Math.max(120, anchor.w),
        h: 170,
        effect: 'env_shift',
        duration: 3.1,
        envWindX: directive.forceEnvWind,
        message: directive.forceEnvWind > 0 ? 'হঠাৎ প্রবল দক্ষিণা ঝড়! →' : '← উল্টো সাইক্লোন ঝড়!',
      });
    }
  }

  if (directive.forceControlReverse && midSolids.length > 0) {
    const safePad = midSolids.find((p) => p.w >= 140) ?? midSolids[0];
    if (safePad) {
      level.triggers = level.triggers ?? [];
      level.triggers.push({
        id: `evo_rev_${level.id}_${directive.evolutionVersion}`,
        x: safePad.x + 18,
        y: safePad.y - 130,
        w: Math.max(96, safePad.w - 36),
        h: 140,
        effect: 'reverse_controls',
        duration: 2.5,
        message: 'কন্ট্রোল উল্টে গেছে! মাথা ঠান্ডা রাখ!',
      });
    }
  }

  if (directive.forceFakeCheckpointDecoy && midSolids.length > 1) {
    const decoyPad = midSolids[Math.floor(evoRand() * midSolids.length)];
    const hasRealCpNear = (level.checkpoints ?? []).some((c) => Math.abs(c.x - decoyPad.x) < 160);
    if (!hasRealCpNear) {
      const trigId = `evo_cp_trap_${level.id}_${directive.evolutionVersion}`;
      level.checkpoints = level.checkpoints ?? [];
      level.checkpoints.push({
        id: `evo_fake_cp_${directive.evolutionVersion}`,
        x: decoyPad.x + Math.round(decoyPad.w * 0.52),
        y: decoyPad.y,
        isTroll: true,
        activatesTriggerId: trigId,
        surpriseShift: directive.evolutionTier >= 2,
      });
      level.hazards.push({
        id: `evo_cp_drop_${directive.evolutionVersion}`,
        x: decoyPad.x + Math.round(decoyPad.w * 0.52) - 14,
        y: Math.max(70, decoyPad.y - 230),
        w: 28,
        h: 22,
        dir: 'down',
        kind: 'falling_spike',
        stealth: true,
        activateOnTriggerId: trigId,
        aiPersonality: 'deception',
      });
    }
  }

  if (directive.forceInvisibleSafeRoute && midSolids.length > 1) {
    const anchor = midSolids[Math.min(midSolids.length - 1, 1)];
    const skyY = Math.max(180, anchor.y - 84);
    level.platforms.push({
      id: `evo_sky_inv1_${directive.evolutionVersion}`,
      x: anchor.x + 25,
      y: skyY,
      w: 88,
      h: 18,
      kind: 'invisible_safe',
      isSecret: true,
    });
    level.platforms.push({
      id: `evo_sky_inv2_${directive.evolutionVersion}`,
      x: anchor.x + 150,
      y: skyY - 38,
      w: 112,
      h: 20,
      kind: 'solid',
      isSecret: true,
      label: 'বিকল্প আকাশ-পথ',
    });
    level.triggers = level.triggers ?? [];
    level.triggers.push({
      id: `evo_sec_tz_${directive.evolutionVersion}`,
      x: anchor.x + 155,
      y: skyY - 92,
      w: 100,
      h: 58,
      effect: 'secret_found',
      message: 'গোপন বিকল্প পথ আবিষ্কার!',
    });
  }

  if (directive.forceIllusionFakeSpikes && midSolids.length > 0) {
    const pad = midSolids[Math.floor(evoRand() * midSolids.length)];
    level.hazards.push({
      id: `evo_fakesp_${directive.evolutionVersion}`,
      x: pad.x + 24,
      y: pad.y - 20,
      w: 28,
      h: 20,
      dir: 'up',
      kind: 'fake_spike',
    });
    if (pad.w >= 135) {
      level.hazards.push({
        id: `evo_realpop_${directive.evolutionVersion}`,
        x: pad.x + pad.w - 48,
        y: pad.y - 20,
        w: 26,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        hunterType: 'ambush_hunter',
        minX: pad.x + Math.round(pad.w * 0.45),
        maxX: pad.x + pad.w - 6,
        triggerRadius: 72,
        aiPersonality: v.preferredPersonality,
      });
    }
  }

  if ((directive.counterMode === 'early_jump' || profile?.habitFlags.jumpHabit) && midSolids.length > 0) {
    const pad = midSolids[Math.floor(evoRand() * midSolids.length)];
    level.platforms.push({
      id: `evo_bonk_${directive.evolutionVersion}`,
      x: pad.x + Math.round(pad.w * 0.35),
      y: pad.y - 108,
      w: 44,
      h: 22,
      kind: 'invisible_block',
      aiPersonality: 'predictor',
    });
  }

  if (directive.forceTempSafeStagger) {
    let idx = 0;
    for (const p of level.platforms) {
      if (p.kind === 'temp_safe') {
        idx += 1;
        p.phaseOffset = ((p.phaseOffset ?? 0) + idx * 0.85 + (directive.evolutionVersion % 3) * 0.5) % 3.1;
      } else if (p.kind === 'crumble') {
        p.crumbleDelay = clamp((p.crumbleDelay ?? 0.3) - 0.04, 0.22, 0.36);
      }
    }
  }

  if (directive.forceMultiStageTrigger && midSolids.length > 0) {
    const pad = midSolids[midSolids.length - 1];
    const trigId = `evo_mst_${directive.evolutionVersion}`;
    level.triggers = level.triggers ?? [];
    level.triggers.push({
      id: trigId,
      x: pad.x + 14,
      y: pad.y - 120,
      w: 54,
      h: 120,
      effect: 'activate_traps',
      triggerWhen: v.id === 'tim_3_jump_over_bite' ? 'jump_over' : 'enter',
      message: 'বহু-ধাপের ফাঁদ সক্রিয়!',
    });
    level.platforms.push({
      id: `evo_mst_wall_${directive.evolutionVersion}`,
      x: pad.x + Math.round(pad.w * 0.56),
      y: pad.y - 84,
      w: 24,
      h: 64,
      kind: 'invisible_block',
      appearOnTriggerId: trigId,
      aiPersonality: 'guardian',
    });
  }

  if (directive.forceGravityTwist && (level.gravityZones?.length ?? 0) === 0 && midSolids.length > 1) {
    const pad = midSolids[Math.floor(midSolids.length * 0.5)];
    level.gravityZones = level.gravityZones ?? [];
    level.platforms.push({
      id: `evo_gz_ceil_${directive.evolutionVersion}`,
      x: pad.x - 10,
      y: Math.max(95, pad.y - 235),
      w: Math.max(150, pad.w + 20),
      h: 28,
      kind: 'solid',
    });
    level.gravityZones.push({
      id: `evo_gz_${directive.evolutionVersion}`,
      x: pad.x,
      y: Math.max(85, pad.y - 245),
      w: pad.w,
      h: 250,
      gravityScale: -1,
      label: 'উল্টো গ্রেভিটি!',
    });
  }

  if (directive.forceFakeDoorFlip && level.doors.length >= 2) {
    const realDoor = level.doors.find((d) => !d.isFake && !d.isFinalPhase1Door);
    const fakeDoor = level.doors.find((d) => d.isFake);
    if (realDoor && fakeDoor && !realDoor.requiresSwitchId) {
      // Swap X/Y cleanly while verifying floor support
      const rx = realDoor.x;
      const ry = realDoor.y;
      realDoor.x = fakeDoor.x;
      realDoor.y = fakeDoor.y;
      fakeDoor.x = rx;
      fakeDoor.y = ry;
    }
  } else if (v.categoryId === 'fake_exit' && v.id === 'fex_2_runner_door') {
    const realDoor = level.doors.find((d) => !d.isFake && !d.isFinalPhase1Door);
    if (realDoor && !realDoor.evadesApproach) {
      realDoor.evadesApproach = true;
      realDoor.evadeOffsets = [{ x: Math.max(level.spawn.x + 300, realDoor.x - 135), y: realDoor.y }];
    }
  }

  if (v.categoryId === 'unexpected_level_transition' && midSolids.length > 0) {
    const pad = midSolids[Math.floor(midSolids.length * 0.35)];
    level.triggers = level.triggers ?? [];
    level.triggers.push({
      id: `evo_shift_${directive.evolutionVersion}`,
      x: pad.x + 20,
      y: pad.y - 120,
      w: 65,
      h: 120,
      effect: 'surprise_shift',
      message: 'ম্যাপে অপ্রত্যাশিত রূপান্তর!',
    });
  }

  // Propagate evolved AI personality to unassigned traps
  const groupTag = `evo_net_${level.id}_${directive.evolutionVersion}`;
  for (let i = 0; i < level.hazards.length; i++) {
    const h = level.hazards[i];
    if (!h.aiPersonality && h.kind !== 'fake_spike') {
      h.aiPersonality = i % 2 === 0 ? v.preferredPersonality : 'guardian';
      h.aiGroupId = h.aiGroupId ?? groupTag;
    }
  }

  // Update evolved title/subtitle hints subtly
  level.personality = v.categoryBn;
  level.prankMechanic = `${v.categoryBn} · ${v.titleBn}`;
  if (directive.evolvedTitleTwist) {
    level.subtitle = directive.evolvedTitleTwist + ' — ' + v.subtitleTwistBn;
  }

  return validateAndRepairLevel(level);
}

/**
 * Expands handcrafted Levels 1-20 into multi-screen worlds (2000-2750px wide)
 * while keeping each level's signature troll finale 100% intact after a real mid-checkpoint!
 */
export function expandStoryLevel(
  base: LevelDef,
  profile?: PlayerBehaviorProfile,
  directive?: EvolutionDirective
): LevelDef {
  const theme = getWorldThemeForLevel(base.id, false);
  const personality = pickPersonality(base.id);
  const evoSalt = (directive?.evolutionVersion ?? 0) * 101 + (directive?.attemptCount ?? 0) * 19;
  const rand = mulberry32(seedForLevel(base.id * 31 + 7 + (profile?.roundsAnalyzed ?? 0) * 13 + evoSalt));

  const shiftX = base.id <= 3 ? 980 : 1220;
  const shiftY = 120;
  const worldWidth = shiftX + 960;
  const worldHeight = 720;
  const floorY = 580; // matches base 460 + shiftY 120
  const padBonus = (profile && profile.adaptiveDifficultyScore < 0.35) || directive?.softenDifficulty ? 16 : 0;

  const prefixPlatforms: PlatformDef[] = [];
  const prefixHazards: HazardDef[] = [];
  const prefixCheckpoints: CheckpointDef[] = [];
  const prefixTriggers: TriggerZoneDef[] = [];

  // Starting spawn zone
  prefixPlatforms.push({
    id: `pre_start_${base.id}`,
    x: 20,
    y: floorY,
    w: 250,
    h: 140,
    kind: 'solid',
  });

  let cursorX = 270;
  let cursorY = floorY;
  const targetJoinX = shiftX + 20;

  let modIdx = 0;
  while (cursorX < targetJoinX - 210) {
    modIdx += 1;
    const gap = 85 + Math.round(rand() * 48); // 85..133px (safe)
    const nextX = cursorX + gap;
    const remaining = targetJoinX - nextX;
    const width =
      remaining < 260
        ? Math.max(110, remaining - 35)
        : 130 + Math.round(rand() * 80) + padBonus;

    let nextY = cursorY;
    if (remaining > 320) {
      nextY = clamp(cursorY + (rand() > 0.5 ? -58 : 48), 430, 590);
    } else {
      nextY = floorY;
    }

    const roll = rand();
    const groupTag = `story_chain_${base.id}_${modIdx}`;
    if (base.id >= 4 && (roll < 0.24 || (profile?.habitFlags.runningHabit && modIdx === 2))) {
      // Moving or rotating intelligent platform
      if (base.id >= 6 && rand() > 0.5) {
        prefixPlatforms.push({
          id: `pre_rot_${base.id}_${modIdx}`,
          x: nextX,
          y: nextY,
          w: 96,
          h: 22,
          kind: 'rotating',
          pivotX: nextX + 48,
          pivotY: nextY - 22,
          orbitRadiusX: 46,
          orbitRadiusY: 28,
          speed: 1.45,
          phaseOffset: rand() * Math.PI,
          aiPersonality: 'intelligent_platform',
          aiGroupId: groupTag,
        });
      } else {
        prefixPlatforms.push({
          id: `pre_mov_${base.id}_${modIdx}`,
          x: nextX,
          y: nextY,
          w: 105,
          h: 22,
          kind: 'moving',
          dx: Math.min(85, Math.max(45, width - 55)),
          speed: 1.3 + rand() * 0.4,
          aiPersonality: 'intelligent_platform',
          aiGroupId: groupTag,
        });
      }
    } else if (base.id >= 3 && roll < 0.46) {
      const solidW = Math.floor(width * 0.55);
      prefixPlatforms.push({
        id: `pre_p_${base.id}_${modIdx}a`,
        x: nextX,
        y: nextY,
        w: solidW,
        h: 24,
        kind: 'solid',
      });
      prefixPlatforms.push({
        id: `pre_p_${base.id}_${modIdx}b`,
        x: nextX + solidW,
        y: nextY,
        w: Math.max(55, width - solidW),
        h: 24,
        kind: 'crumble',
        disguised: true,
        crumbleDelay: 0.3,
        aiPersonality: 'deception',
      });
    } else {
      prefixPlatforms.push({
        id: `pre_p_${base.id}_${modIdx}`,
        x: nextX,
        y: nextY,
        w: width,
        h: nextY >= 560 ? 150 : 24,
        kind: 'solid',
      });
      if (width >= 150 && modIdx > 1) {
        const pChoice: TrapPersonality =
          profile?.habitFlags.runningHabit
            ? 'predictor'
            : profile?.habitFlags.waitingHabit
              ? 'hunter'
              : 'guardian';
        const hChoice: UndergroundHunterType =
          pChoice === 'predictor'
            ? 'adaptive_hunter'
            : pChoice === 'hunter'
              ? 'fast_hunter'
              : 'stalker';
        prefixHazards.push({
          id: `pre_h_${base.id}_${modIdx}`,
          x: nextX + Math.round(width * 0.55),
          y: nextY - 20,
          w: 28,
          h: 20,
          dir: 'up',
          kind: rand() > 0.35 ? 'pop_spike' : 'static_spike',
          hunterType: hChoice,
          minX: nextX + 8,
          maxX: nextX + width - 8,
          triggerRadius: 78,
          aiPersonality: pChoice,
          aiGroupId: groupTag,
        });
      }
    }

    // Add optional Secret Upper Route on modIdx === 2
    if (modIdx === 2) {
      const secY = nextY - 82;
      prefixPlatforms.push({
        id: `pre_sec1_${base.id}`,
        x: nextX + 18,
        y: secY,
        w: 84,
        h: 18,
        kind: 'invisible_safe',
        isSecret: true,
      });
      prefixPlatforms.push({
        id: `pre_sec2_${base.id}`,
        x: nextX + 150,
        y: secY - 58,
        w: 115,
        h: 20,
        kind: 'solid',
        isSecret: true,
        label: 'গোপন পথ',
      });
      prefixTriggers.push({
        id: `tz_sec_${base.id}`,
        x: nextX + 155,
        y: secY - 108,
        w: 105,
        h: 55,
        effect: 'secret_found',
        message: 'গোপন রুট খুঁজে পেয়েছিস!',
      });
    }

    cursorX = nextX + width;
    cursorY = nextY;
  }

  // Junction bridge + Real Mid-Checkpoint right before the classic handcrafted section
  const joinGap = Math.max(0, targetJoinX - cursorX);
  if (joinGap > 85) {
    prefixPlatforms.push({
      id: `pre_join_${base.id}`,
      x: cursorX + Math.round(joinGap / 2) - 65,
      y: floorY,
      w: 145,
      h: 140,
      kind: 'solid',
    });
    prefixCheckpoints.push({
      id: `cp_mid_${base.id}`,
      x: cursorX + Math.round(joinGap / 2) + 10,
      y: floorY,
      isTroll: false,
    });
  } else {
    // Place checkpoint at start of classic section's first solid platform if safe
    const firstClassic = base.platforms[0];
    if (firstClassic && firstClassic.kind === 'solid') {
      prefixCheckpoints.push({
        id: `cp_mid_${base.id}`,
        x: firstClassic.x + shiftX + 55,
        y: firstClassic.y + shiftY,
        isTroll: false,
      });
    }
  }

  // Shift all handcrafted entities
  const shiftedPlatforms = base.platforms.map((p) => shiftPlatform(p, shiftX, shiftY, ''));
  const shiftedHazards = base.hazards.map((h) => shiftHazard(h, shiftX, shiftY, ''));
  const shiftedDoors = base.doors.map((d) => shiftDoor(d, shiftX, shiftY, ''));
  const shiftedCheckpoints = (base.checkpoints ?? []).map((c) => ({
    ...c,
    x: c.x + shiftX,
    y: c.y + shiftY,
  }));
  const shiftedGravity = (base.gravityZones ?? []).map((g) => ({
    ...g,
    x: g.x + shiftX,
    y: g.y + shiftY,
  }));
  const shiftedButtons = (base.buttons ?? []).map((b) => ({
    ...b,
    x: b.x + shiftX,
    y: b.y + shiftY,
  }));
  const shiftedTriggers = (base.triggers ?? []).map((t) => ({
    ...t,
    x: t.x + shiftX,
    y: t.y + shiftY,
  }));
  const shiftedPhysicsObjects = (base.physicsObjects ?? []).map((po) => ({
    ...po,
    x: po.x + shiftX,
    y: po.y + shiftY,
    patrolMinX: po.patrolMinX + shiftX,
    patrolMaxX: po.patrolMaxX + shiftX,
    surfaceY: po.surfaceY + shiftY,
  }));

  let shiftedPhase2 = base.phase2Override;
  if (base.phase2Override) {
    const p2sx = 820;
    const p2sy = 120;
    const p2Floor = 580;
    const p2Prefix: PlatformDef[] = [
      { id: 'p2_pre1', x: 20, y: p2Floor, w: 200, h: 140, kind: 'solid' },
      {
        id: 'p2_pre_rot',
        x: 280,
        y: p2Floor - 25,
        w: 95,
        h: 22,
        kind: 'rotating',
        pivotX: 330,
        pivotY: p2Floor - 45,
        orbitRadiusX: 55,
        orbitRadiusY: 32,
        speed: 1.7,
      },
      {
        id: 'p2_pre_ts',
        x: 470,
        y: p2Floor - 45,
        w: 100,
        h: 22,
        kind: 'temp_safe',
        activeDuration: 2.1,
        offDuration: 1.0,
      },
      {
        id: 'p2_pre_tp',
        x: 650,
        y: p2Floor - 20,
        w: 100,
        h: 22,
        kind: 'teleport',
        dx: 65,
        dy: -30,
        teleportInterval: 2.6,
      },
    ];
    shiftedPhase2 = {
      spawn: { x: 65, y: p2Floor - 44 },
      worldWidth: p2sx + 960,
      worldHeight: 720,
      platforms: [
        ...p2Prefix,
        ...base.phase2Override.platforms.map((p) => shiftPlatform(p, p2sx, p2sy, '')),
      ],
      hazards: base.phase2Override.hazards.map((h) => shiftHazard(h, p2sx, p2sy, '')),
      doors: base.phase2Override.doors.map((d) => shiftDoor(d, p2sx, p2sy, '')),
      gravityZones: base.phase2Override.gravityZones?.map((g) => ({
        ...g,
        x: g.x + p2sx,
        y: g.y + p2sy,
      })),
      triggers: base.phase2Override.triggers?.map((t) => ({
        ...t,
        x: t.x + p2sx,
        y: t.y + p2sy,
      })),
    };
  }

  const expanded: LevelDef = {
    ...base,
    themeId: base.themeId ?? theme.id,
    seed: seedForLevel(base.id + evoSalt),
    personality: personality.label,
    envEventsEnabled: base.id >= 7 || Boolean(directive?.forceEnvWind),
    worldWidth,
    worldHeight,
    spawn: { x: 65, y: floorY - 44 },
    platforms: [...prefixPlatforms, ...shiftedPlatforms],
    hazards: [...prefixHazards, ...shiftedHazards],
    doors: shiftedDoors,
    checkpoints: [...prefixCheckpoints, ...shiftedCheckpoints],
    gravityZones: shiftedGravity,
    physicsObjects: shiftedPhysicsObjects.length > 0 ? shiftedPhysicsObjects : undefined,
    buttons: shiftedButtons,
    triggers: [...prefixTriggers, ...shiftedTriggers],
    phase2Override: shiftedPhase2,
  };

  return applyEvolutionMutator(expanded, directive, profile);
}

/**
 * Generates deterministic, infinitely scalable levels for Level 21 .. Infinity!
 * Features multi-section maps (2400-5200px wide), 15+ themes, dynamic personalities,
 * 8 difficulty tiers, rotating/teleport/temp_safe platforms, secret routes, and reachability validation.
 */
export function generateInfiniteLevel(
  levelId: number,
  profile?: PlayerBehaviorProfile,
  directive?: EvolutionDirective
): LevelDef {
  // Incorporate roundsAnalyzed + evolutionVersion so EVERY elimination produces a genuinely distinct map
  const adaptSalt =
    (profile?.roundsAnalyzed ?? 0) * 17 +
    (directive?.evolutionVersion ?? 0) * 101 +
    (directive?.attemptCount ?? 0) * 19;
  const seed = seedForLevel(levelId + adaptSalt);
  const rand = mulberry32(seed);
  const theme = getWorldThemeForLevel(levelId, false);
  const tier = getDifficultyTier(levelId);
  const personality = pickPersonality(levelId + (directive?.evolutionVersion ?? 0));
  const diffScore = profile?.adaptiveDifficultyScore ?? 0.45;
  const habits = profile?.habitFlags;

  const sectionCount = clamp(
    5 + Math.floor(Math.log2(Math.max(2, levelId)) * 1.15) + (diffScore > 0.72 ? 1 : 0),
    5,
    12
  );
  const worldHeight = levelId >= 60 ? 840 : 760;
  const baseFloorY = worldHeight - 140;

  const platforms: PlatformDef[] = [];
  const hazards: HazardDef[] = [];
  const doors: DoorDef[] = [];
  const checkpoints: CheckpointDef[] = [];
  const gravityZones: GravityZoneDef[] = [];
  const buttons: TrollButtonDef[] = [];
  const triggers: TriggerZoneDef[] = [];

  // Module 1: Safe Start Pad
  platforms.push({
    id: `g_start_${levelId}`,
    x: 20,
    y: baseFloorY,
    w: 240,
    h: 150,
    kind: 'solid',
  });
  const spawn = { x: 65, y: baseFloorY - 44 };

  if ((levelId >= 31 || habits?.waitingHabit) && rand() < 0.55) {
    triggers.push({
      id: `tz_spawn_wait_${levelId}`,
      x: 30,
      y: baseFloorY - 70,
      w: 180,
      h: 75,
      triggerWhen: 'wait',
      waitSeconds: 2.0,
      effect: 'activate_traps',
      message: 'দাঁড়িয়ে ভাবার সময় নেই!',
    });
    hazards.push({
      id: `h_spawn_wait_${levelId}`,
      x: 135,
      y: baseFloorY - 20,
      w: 30,
      h: 20,
      dir: 'up',
      kind: 'pop_spike',
      hunterType: 'ambush_hunter',
      minX: 118,
      maxX: 215,
      activateOnTriggerId: `tz_spawn_wait_${levelId}`,
      aiPersonality: 'hunter',
      aiGroupId: `chain_${levelId}_0`,
    });
  }

  let cursorX = 260;
  let cursorY = baseFloorY;

  // Weighted AI module pool based on learned player habits!
  let lastModuleType = '';
  const weightedPool: string[] = [
    'gap_run',
    'vertical_climb',
    'kinetic',
    'temp_safe',
    'ambush',
    'gravity',
  ];
  if (levelId >= 35 || diffScore > 0.6) weightedPool.push('puzzle_switch');

  if (habits?.jumpHabit) {
    weightedPool.push('vertical_climb', 'temp_safe', 'kinetic');
  }
  if (habits?.runningHabit) {
    weightedPool.push('ambush', 'kinetic', 'puzzle_switch');
  }
  if (habits?.waitingHabit) {
    weightedPool.push('temp_safe', 'ambush');
  }
  if (habits?.predictablePattern) {
    weightedPool.push('gravity', 'kinetic', 'puzzle_switch');
  }
  if (directive?.selectedVariation.preferredModule) {
    weightedPool.push(directive.selectedVariation.preferredModule, directive.selectedVariation.preferredModule);
  }

  // Adaptive timing/width tuning within strict fairness limits
  const speedScale = clamp(1 + (levelId - 20) * 0.007 + (diffScore - 0.45) * 0.25, 0.9, 1.72);
  const crumbleTime = clamp(0.32 - Math.min(0.12, (levelId - 20) * 0.001) + (diffScore < 0.35 ? 0.05 : 0), 0.2, 0.36);
  const padBonus = diffScore < 0.35 || directive?.softenDifficulty ? 16 : 0;

  for (let s = 0; s < sectionCount; s++) {
    let mType =
      s === 1 && directive?.selectedVariation.preferredModule
        ? directive.selectedVariation.preferredModule
        : weightedPool[Math.floor(rand() * weightedPool.length)];
    if (mType === lastModuleType) {
      const idx = weightedPool.indexOf(mType);
      mType = weightedPool[(idx + 1) % weightedPool.length];
    }
    if (s % 2 === 1 && !habits?.predictablePattern && s !== 1) {
      if (personality.id === 'kinetic') mType = 'kinetic';
      else if (personality.id === 'gravity') mType = 'gravity';
      else if (personality.id === 'patience') mType = 'temp_safe';
    }
    lastModuleType = mType;

    const sectionChainId = `chain_${levelId}_${Math.floor(s / 2)}`;

    // Place a Real Checkpoint roughly halfway through the map
    if (s === Math.floor(sectionCount / 2)) {
      const cpX = cursorX + 100;
      platforms.push({
        id: `g_cp_pad_${levelId}`,
        x: cpX,
        y: cursorY,
        w: 170 + padBonus,
        h: 180,
        kind: 'solid',
      });
      checkpoints.push({
        id: `g_cp_real_${levelId}`,
        x: cpX + 85,
        y: cursorY,
        isTroll: false,
      });
      cursorX = cpX + 170 + padBonus;
    }

    if (mType === 'gap_run') {
      const stones = 3 + Math.floor(rand() * 2);
      for (let i = 0; i < stones; i++) {
        const gap = 90 + Math.round(rand() * 58); // <= 148px
        const nx = cursorX + gap;
        const dy = clamp(Math.round((rand() - 0.52) * 110), -72, 65);
        const ny = clamp(cursorY + dy, 240, baseFloorY + 20);
        const w = 95 + Math.round(rand() * 45) + padBonus;
        const isDisguisedCrumble = i === 1 && rand() < 0.65;

        platforms.push({
          id: `g_gap_${levelId}_${s}_${i}`,
          x: nx,
          y: ny,
          w,
          h: 22,
          kind: isDisguisedCrumble ? 'crumble' : 'solid',
          disguised: isDisguisedCrumble,
          crumbleDelay: crumbleTime,
          aiPersonality: isDisguisedCrumble ? 'deception' : undefined,
        });

        // Counter habitual jumping with an overhead bonk block above normal high arc
        if ((i === 0 || (habits?.jumpHabit && i === 2)) && rand() < (habits?.jumpHabit ? 0.8 : 0.55)) {
          platforms.push({
            id: `g_invb_${levelId}_${s}_${i}`,
            x: cursorX + Math.round(gap * 0.42),
            y: ny - 108,
            w: 44,
            h: 22,
            kind: 'invisible_block',
            aiPersonality: 'predictor',
            aiGroupId: sectionChainId,
          });
        }

        if (!isDisguisedCrumble && rand() < 0.55) {
          const hunterChoices: UndergroundHunterType[] = [
            'slow_hunter',
            'stalker',
            'fast_hunter',
            'adaptive_hunter',
          ];
          const chosenHunter = hunterChoices[(levelId + s + i) % hunterChoices.length];
          hazards.push({
            id: `g_pop_${levelId}_${s}_${i}`,
            x: nx + Math.round(w * 0.45),
            y: ny - 20,
            w: 28,
            h: 20,
            dir: 'up',
            kind: 'pop_spike',
            hunterType: chosenHunter,
            minX: nx + 6,
            maxX: nx + w - 6,
            triggerRadius: 78,
            aiPersonality: i === 0 ? 'hunter' : 'guardian',
            aiGroupId: sectionChainId,
          });
        }

        cursorX = nx + w;
        cursorY = ny;
      }
    } else if (mType === 'vertical_climb') {
      // Multi-elevation staircase + Secret Upper Bonus Room
      const steps = 3;
      const startClimbX = cursorX + 95;
      const startClimbY = cursorY;

      for (let k = 0; k < steps; k++) {
        const sx = startClimbX + k * 145;
        const sy = clamp(startClimbY - (k + 1) * 74, 210, baseFloorY);
        platforms.push({
          id: `g_climb_${levelId}_${s}_${k}`,
          x: sx,
          y: sy,
          w: 115,
          h: 22,
          kind: 'solid',
        });

        // Lower alternative route (with fake_solid bait + invisible_safe stepping stones)
        if (k === 1) {
          platforms.push({
            id: `g_sec_inv_${levelId}_${s}`,
            x: sx + 30,
            y: sy - 76,
            w: 88,
            h: 18,
            kind: 'invisible_safe',
            isSecret: true,
          });
          platforms.push({
            id: `g_sec_room_${levelId}_${s}`,
            x: sx + 150,
            y: sy - 110,
            w: 120,
            h: 20,
            kind: 'solid',
            isSecret: true,
            label: 'গোপন কক্ষ',
          });
          triggers.push({
            id: `tz_sec_${levelId}_${s}`,
            x: sx + 155,
            y: sy - 165,
            w: 110,
            h: 60,
            effect: 'secret_found',
            message: 'গোপন কক্ষ আবিষ্কার!',
          });
        }

        if (k === 2 && rand() < 0.7) {
          hazards.push({
            id: `g_climb_h_${levelId}_${s}`,
            x: sx + 45,
            y: sy - 20,
            w: 28,
            h: 20,
            dir: 'up',
            kind: 'pop_spike',
            triggerRadius: 76,
          });
        }

        cursorX = sx + 115;
        cursorY = sy;
      }

      // Drop-down bridge back toward mid elevation
      const landX = cursorX + 105;
      const landY = clamp(cursorY + 120, 320, baseFloorY);
      platforms.push({
        id: `g_climb_land_${levelId}_${s}`,
        x: landX,
        y: landY,
        w: 145,
        h: 24,
        kind: 'solid',
      });
      cursorX = landX + 145;
      cursorY = landY;
    } else if (mType === 'kinetic') {
      // Rotating, Teleport, or Reversing Moving Platform across a chasm
      const variant = (s + levelId) % 3;
      if (variant === 0) {
        // Rotating orbit platform
        const pivotX = cursorX + 155;
        const pivotY = clamp(cursorY - 25, 250, baseFloorY - 20);
        platforms.push({
          id: `g_rot_${levelId}_${s}`,
          x: pivotX - 48,
          y: pivotY,
          w: 96,
          h: 22,
          kind: 'rotating',
          pivotX,
          pivotY,
          orbitRadiusX: 62,
          orbitRadiusY: 42,
          speed: 1.35 * speedScale,
          phaseOffset: rand() * Math.PI * 2,
          aiPersonality: 'intelligent_platform',
          aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
        });
        const nextX = pivotX + 155;
        platforms.push({
          id: `g_rot_land_${levelId}_${s}`,
          x: nextX,
          y: cursorY,
          w: 130,
          h: 24,
          kind: 'solid',
        });
        cursorX = nextX + 130;
      } else if (variant === 1) {
        const tpX = cursorX + 95;
        const tpY = clamp(cursorY - 20, 260, baseFloorY);
        platforms.push({
          id: `g_tp_${levelId}_${s}`,
          x: tpX,
          y: tpY,
          w: 105,
          h: 22,
          kind: 'teleport',
          dx: 120,
          dy: -45,
          teleportInterval: clamp(2.6 - (levelId - 20) * 0.01, 1.55, 2.6),
          aiPersonality: 'chaos',
          aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
        });
        const nextX = tpX + 260;
        const nextY = clamp(tpY - 35, 250, baseFloorY);
        platforms.push({
          id: `g_tp_land_${levelId}_${s}`,
          x: nextX,
          y: nextY,
          w: 135,
          h: 24,
          kind: 'solid',
        });
        cursorX = nextX + 135;
        cursorY = nextY;
      } else {
        const mvX = cursorX + 90;
        platforms.push({
          id: `g_mv_${levelId}_${s}`,
          x: mvX,
          y: cursorY - 15,
          w: 105,
          h: 22,
          kind: 'moving',
          dx: 145,
          dy: -25,
          speed: 1.45 * speedScale,
          reverseOnMid: rand() < 0.65,
          aiPersonality: 'intelligent_platform',
          aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
        });
        const nextX = mvX + 285;
        const nextY = clamp(cursorY - 30, 260, baseFloorY);
        platforms.push({
          id: `g_mv_land_${levelId}_${s}`,
          x: nextX,
          y: nextY,
          w: 130,
          h: 24,
          kind: 'solid',
        });
        cursorX = nextX + 130;
        cursorY = nextY;
      }
    } else if (mType === 'temp_safe') {
      for (let i = 0; i < 2; i++) {
        const tx = cursorX + 95;
        const ty = clamp(cursorY - i * 42, 260, baseFloorY);
        platforms.push({
          id: `g_ts_${levelId}_${s}_${i}`,
          x: tx,
          y: ty,
          w: 105,
          h: 22,
          kind: 'temp_safe',
          activeDuration: clamp(2.3 - (levelId - 20) * 0.008, 1.35, 2.3),
          offDuration: 1.05,
          phaseOffset: i * 1.1,
          aiPersonality: 'intelligent_platform',
          aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
        });
        cursorX = tx + 105;
        cursorY = ty;
      }
      const landX = cursorX + 95;
      platforms.push({
        id: `g_ts_land_${levelId}_${s}`,
        x: landX,
        y: cursorY,
        w: 130,
        h: 24,
        kind: 'solid',
      });
      cursorX = landX + 130;
    } else if (mType === 'gravity') {
      const gx = cursorX + 75;
      const gw = 340;
      const ceilY = 120;
      platforms.push({
        id: `g_grav_ceil_${levelId}_${s}`,
        x: gx + 15,
        y: ceilY,
        w: gw - 30,
        h: 32,
        kind: 'solid',
      });
      gravityZones.push({
        id: `g_gz_${levelId}_${s}`,
        x: gx,
        y: ceilY - 15,
        w: gw,
        h: worldHeight - ceilY - 20,
        gravityScale: -1,
        label: 'উল্টো গ্রেভিটি',
      });
      hazards.push({
        id: `g_grav_h_${levelId}_${s}`,
        x: gx + Math.round(gw * 0.5),
        y: ceilY + 32,
        w: 36,
        h: 20,
        dir: 'down',
        kind: 'pop_spike',
        triggerRadius: 88,
        aiPersonality: 'predictor',
        aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
      });

      const landX = gx + gw + 45;
      const landY = clamp(baseFloorY - 40, 320, baseFloorY);
      platforms.push({
        id: `g_grav_land_${levelId}_${s}`,
        x: landX,
        y: landY,
        w: 155,
        h: 180,
        kind: 'solid',
      });
      cursorX = landX + 155;
      cursorY = landY;
    } else if (mType === 'puzzle_switch') {
      const pX = cursorX + 85;
      const pY = clamp(cursorY, 340, baseFloorY);
      platforms.push({
        id: `g_puz_base_${levelId}_${s}`,
        x: pX,
        y: pY,
        w: 320,
        h: 180,
        kind: 'solid',
      });
      platforms.push({
        id: `g_puz_top_${levelId}_${s}`,
        x: pX + 80,
        y: pY - 84,
        w: 140,
        h: 22,
        kind: 'solid',
      });
      platforms.push({
        id: `g_puz_ceiltrap_${levelId}_${s}`,
        x: pX + 95,
        y: pY - 210,
        w: 110,
        h: 24,
        kind: 'falling_trap',
        disguised: true,
        aiPersonality: 'deception',
      });
      buttons.push({
        id: `g_troll_btn_${levelId}_${s}`,
        x: pX + 135,
        y: pY - 16,
        w: 48,
        h: 16,
        label: 'ফ্রি শর্টকাট',
        action: 'drop_ceiling',
        targetId: `g_puz_ceiltrap_${levelId}_${s}`,
      });
      hazards.push({
        id: `g_puz_ms_${levelId}_${s}`,
        x: pX + 95,
        y: pY - 104,
        w: 28,
        h: 20,
        dir: 'up',
        kind: 'moving_spike',
        stealth: true,
        triggerRadius: 115,
        moveRangeX: 85,
        moveSpeed: 150 * speedScale,
        aiPersonality: 'guardian',
        aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
      });
      // Partitioned non-overlapping Left & Right Underground Hunter Zones on the 320px puzzle deck
      hazards.push({
        id: `g_puz_hunt_l_${levelId}_${s}`,
        x: pX + 46,
        y: pY - 20,
        w: 26,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        hunterType: 'slow_hunter',
        minX: pX + 8,
        maxX: pX + 124,
        triggerRadius: 72,
        aiPersonality: 'hunter',
        aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
      });
      hazards.push({
        id: `g_puz_hunt_r_${levelId}_${s}`,
        x: pX + 235,
        y: pY - 20,
        w: 26,
        h: 20,
        dir: 'up',
        kind: 'pop_spike',
        hunterType: levelId >= 28 ? 'adaptive_hunter' : 'fast_hunter',
        minX: pX + 195,
        maxX: pX + 312,
        triggerRadius: 76,
        aiPersonality: 'predictor',
        aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
      });
      cursorX = pX + 320;
      cursorY = pY;
    } else {
      const ax = cursorX + 85;
      const ay = clamp(cursorY, 340, baseFloorY);
      platforms.push({
        id: `g_amb_a_${levelId}_${s}`,
        x: ax,
        y: ay,
        w: 110,
        h: 180,
        kind: 'solid',
      });
      platforms.push({
        id: `g_amb_hole_${levelId}_${s}`,
        x: ax + 110,
        y: ay,
        w: 58,
        h: 180,
        kind: 'hidden_hole',
        crumbleDelay: 0.14,
        aiPersonality: 'deception',
      });
      platforms.push({
        id: `g_amb_b_${levelId}_${s}`,
        x: ax + 168,
        y: ay,
        w: 145,
        h: 180,
        kind: 'solid',
      });
      hazards.push({
        id: `g_amb_drop_${levelId}_${s}`,
        x: ax + 215,
        y: Math.max(80, ay - 260),
        w: 30,
        h: 24,
        dir: 'down',
        kind: 'falling_spike',
        stealth: true,
        triggerX: ax + 185,
        aiPersonality: 'predictor',
        aiGroupId: `chain_${levelId}_${Math.floor(s / 2)}`,
      });

      if (levelId >= 25 && rand() < 0.65) {
        const useWind = rand() > 0.4;
        triggers.push({
          id: `tz_env_${levelId}_${s}`,
          x: ax + 165,
          y: ay - 150,
          w: 120,
          h: 155,
          effect: useWind ? 'env_shift' : 'reverse_controls',
          duration: 3.0,
          envWindX: useWind ? (rand() > 0.5 ? 115 : -115) : undefined,
          message: useWind ? 'হঠাৎ দমকা হাওয়া! সামলে হাঁট!' : 'কন্ট্রোল উল্টে গেছে!',
        });
      }

      cursorX = ax + 313;
      cursorY = ay;
    }
  }

  // Final Exit Gauntlet Module (Adapts Fake/Evade/Guardian Finale based on route preference & evolution!)
  const exitPadX = cursorX + 95;
  const exitPadY = clamp(cursorY, 320, baseFloorY);
  const basePreferUpper = (profile?.upperRoutePreference ?? 0.5) > 0.62;
  const preferUpper = directive?.routeFlip ? !basePreferUpper : basePreferUpper;
  const hasFakeDoor =
    directive?.forceFakeDoorFlip || levelId % 3 === 0 || (habits?.routeHabit ?? false);
  const hasEvadingDoor =
    !hasFakeDoor && (directive?.selectedVariation.id === 'fex_2_runner_door' || levelId % 2 === 0);

  platforms.push({
    id: `g_exit_pad_${levelId}`,
    x: exitPadX,
    y: exitPadY,
    w: hasFakeDoor ? 360 : 250,
    h: 220,
    kind: 'solid',
  });

  if (hasFakeDoor) {
    const upperY = exitPadY - 82;
    platforms.push({
      id: `g_exit_up_${levelId}`,
      x: exitPadX + 95,
      y: upperY,
      w: 175,
      h: 22,
      kind: 'solid',
    });
    hazards.push({
      id: `g_exit_pop_${levelId}`,
      x: exitPadX + 185,
      y: (preferUpper ? upperY : exitPadY) - 20,
      w: 30,
      h: 20,
      dir: 'up',
      kind: 'pop_spike',
      hunterType: 'ambush_hunter',
      minX: exitPadX + 115,
      maxX: exitPadX + 225,
      activateOnTriggerId: `fake_exit_trap_${levelId}`,
      aiPersonality: 'guardian',
      aiGroupId: `exit_chain_${levelId}`,
    });
    // Flip fake vs real door height when player overly prefers upper routes!
    doors.push({
      id: `d_fake_${levelId}`,
      x: exitPadX + (preferUpper ? 215 : 285),
      y: (preferUpper ? upperY : exitPadY) - 52,
      w: 36,
      h: 52,
      isFake: true,
      label: 'সহজ পথ',
      triggersOnApproachId: `fake_exit_trap_${levelId}`,
    });
    doors.push({
      id: `d_real_${levelId}`,
      x: exitPadX + (preferUpper ? 285 : 215),
      y: (preferUpper ? exitPadY : upperY) - 52,
      w: 36,
      h: 52,
    });
  } else if (hasEvadingDoor) {
    hazards.push({
      id: `g_exit_sp_${levelId}`,
      x: exitPadX + 115,
      y: exitPadY - 20,
      w: 28,
      h: 20,
      dir: 'up',
      kind: 'pop_spike',
      hunterType: 'stalker',
      minX: exitPadX + 45,
      maxX: exitPadX + 168,
      triggerRadius: 72,
      aiPersonality: 'hunter',
      aiGroupId: `exit_chain_${levelId}`,
    });
    doors.push({
      id: `d_real_${levelId}`,
      x: exitPadX + 185,
      y: exitPadY - 52,
      w: 36,
      h: 52,
      evadesApproach: true,
      evadeOffsets: [{ x: exitPadX + 35, y: exitPadY - 52 }],
    });
  } else {
    hazards.push({
      id: `g_exit_amb_${levelId}`,
      x: exitPadX + 110,
      y: exitPadY - 20,
      w: 28,
      h: 20,
      dir: 'up',
      kind: 'pop_spike',
      hunterType: 'fast_hunter',
      minX: exitPadX + 35,
      maxX: exitPadX + 168,
      activateOnTriggerId: `exit_amb_${levelId}`,
      aiPersonality: 'chaos',
      aiGroupId: `exit_chain_${levelId}`,
    });
    doors.push({
      id: `d_real_${levelId}`,
      x: exitPadX + 185,
      y: exitPadY - 52,
      w: 36,
      h: 52,
      triggersOnApproachId: `exit_amb_${levelId}`,
    });
  }

  const worldWidth = exitPadX + (hasFakeDoor ? 420 : 310);

  const prefixName = BENGALI_PREFIXES[(levelId * 3 + Math.floor(rand() * 5)) % BENGALI_PREFIXES.length];
  const nounName = BENGALI_NOUNS[(levelId * 7 + Math.floor(rand() * 5)) % BENGALI_NOUNS.length];
  const subtitle = BENGALI_SUBTITLES[(levelId + (directive?.evolutionVersion ?? 0)) % BENGALI_SUBTITLES.length];

  const generated: LevelDef = {
    id: levelId,
    title: `${prefixName} ${nounName}`,
    subtitle,
    prankMechanic: `${tier.nameBn} · ${personality.preferredTrap}`,
    worldWidth,
    worldHeight,
    themeId: theme.id,
    seed,
    personality: personality.label,
    envEventsEnabled: levelId >= 21,
    idlePrankEnabled: levelId >= 24,
    cameraZoomOnApproach: levelId % 4 === 0 || directive?.selectedVariation.id === 'ctl_2_zoom_warp',
    spawn,
    platforms,
    hazards,
    doors,
    checkpoints,
    gravityZones,
    buttons,
    triggers,
  };

  return applyEvolutionMutator(generated, directive, profile);
}
