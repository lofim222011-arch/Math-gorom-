import { devilBrain } from './devilBrain';
import type {
  DoorDef,
  HazardDef,
  PlatformDef,
  UndergroundHunterState,
  UndergroundHunterType,
} from './types';

export interface HunterPersonalityConfig {
  id: UndergroundHunterType;
  baseSpeed: number;
  accel: number;
  decel: number;
  maxTerritorySpan: number;
  predictionWeight: number;
  postEmergeBoost: number;
  accentColor: string;
}

export const HUNTER_CONFIGS: Record<UndergroundHunterType, HunterPersonalityConfig> = {
  slow_hunter: {
    id: 'slow_hunter',
    baseSpeed: 74,
    accel: 300,
    decel: 360,
    maxTerritorySpan: 280,
    predictionWeight: 0.15,
    postEmergeBoost: 1.0,
    accentColor: '#fb923c',
  },
  fast_hunter: {
    id: 'fast_hunter',
    baseSpeed: 152,
    accel: 680,
    decel: 580,
    maxTerritorySpan: 155,
    predictionWeight: 0.25,
    postEmergeBoost: 1.12,
    accentColor: '#ff2e4c',
  },
  stalker: {
    id: 'stalker',
    baseSpeed: 112,
    accel: 500,
    decel: 520,
    maxTerritorySpan: 240,
    predictionWeight: 0.3,
    postEmergeBoost: 1.05,
    accentColor: '#c084fc',
  },
  ambush_hunter: {
    id: 'ambush_hunter',
    baseSpeed: 98,
    accel: 620,
    decel: 460,
    maxTerritorySpan: 190,
    predictionWeight: 0.2,
    postEmergeBoost: 1.38,
    accentColor: '#f43f5e',
  },
  adaptive_hunter: {
    id: 'adaptive_hunter',
    baseSpeed: 118,
    accel: 540,
    decel: 500,
    maxTerritorySpan: 255,
    predictionWeight: 0.65,
    postEmergeBoost: 1.1,
    accentColor: '#22ff88',
  },
};

export interface HunterGroundPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformDef['kind'];
  broken?: boolean;
}

export interface HunterTerritoryBounds {
  enabled: boolean;
  hunterType: UndergroundHunterType;
  minX: number;
  maxX: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function pickHunterTypeForHazard(
  h: HazardDef,
  levelId: number
): UndergroundHunterType {
  if (h.hunterType) return h.hunterType;
  if (h.activateOnTriggerId) return 'ambush_hunter';
  if (h.aiPersonality === 'predictor') return 'adaptive_hunter';
  if (h.aiPersonality === 'chaos') return 'fast_hunter';
  if (h.aiPersonality === 'guardian') return 'stalker';
  if (levelId <= 3) return 'slow_hunter';
  const types: UndergroundHunterType[] = [
    'slow_hunter',
    'stalker',
    'ambush_hunter',
    'fast_hunter',
    'adaptive_hunter',
  ];
  const hash = Math.abs(Math.round(h.x) + levelId * 17) % types.length;
  return types[hash];
}

function isWalkableGround(p: HunterGroundPlatform): boolean {
  return (
    !p.broken &&
    (p.kind === 'solid' || p.kind === 'crumble' || p.kind === 'hidden_hole')
  );
}

/**
 * Computes safe, non-overlapping ground territory [minX, maxX] for an underground pop_spike.
 * Never allows floating off platforms, never clips spawn or exit doors, and clamps within
 * explicit minX/maxX if provided.
 */
export function computeHunterTerritory(
  h: HazardDef,
  platforms: HunterGroundPlatform[],
  spawn: { x: number; y: number },
  doors: DoorDef[],
  levelId: number
): HunterTerritoryBounds {
  const hunterType = pickHunterTypeForHazard(h, levelId);

  // Only ground-based upward pop_spikes hunt horizontally across ground surfaces
  if (h.kind !== 'pop_spike' || h.dir !== 'up' || h.enableTracking === false) {
    return {
      enabled: false,
      hunterType,
      minX: h.x,
      maxX: h.x + h.w,
    };
  }

  const cx = h.x + h.w / 2;
  const footY = h.y + h.h;

  // Find supporting ground platform directly under trap
  const host = platforms.find(
    (p) =>
      isWalkableGround(p) &&
      cx >= p.x - 4 &&
      cx <= p.x + p.w + 4 &&
      Math.abs(p.y - footY) <= 10
  );

  if (!host) {
    return {
      enabled: false,
      hunterType,
      minX: h.x,
      maxX: h.x + h.w,
    };
  }

  // Merge adjacent aligned ground platforms seamlessly (steps <= 16px)
  let groundLeft = host.x;
  let groundRight = host.x + host.w;
  const solidGrounds = platforms
    .filter((p) => isWalkableGround(p) && Math.abs(p.y - host.y) <= 16)
    .sort((a, b) => a.x - b.x);

  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const p of solidGrounds) {
      if (p.x <= groundLeft && p.x + p.w >= groundLeft - 4 && p.x < groundLeft) {
        groundLeft = p.x;
        expanded = true;
      }
      if (p.x <= groundRight + 4 && p.x + p.w >= groundRight && p.x + p.w > groundRight) {
        groundRight = p.x + p.w;
        expanded = true;
      }
    }
  }

  // Avoid solid wall blocks standing directly on top of the surface
  for (const p of platforms) {
    if (!isWalkableGround(p) || p.id === host.id) continue;
    const isWallAbove = p.y < footY - 4 && p.y + p.h > h.y - 6;
    if (!isWallAbove) continue;
    if (p.x + p.w <= h.x && p.x + p.w > groundLeft) {
      groundLeft = p.x + p.w + 4;
    } else if (p.x >= h.x + h.w && p.x < groundRight) {
      groundRight = p.x - 4;
    }
  }

  // Protect player spawn safe zone & exit doors from camping
  if (Math.abs(spawn.y + 30 - footY) < 90) {
    const spawnRight = spawn.x + 68;
    const spawnLeft = spawn.x - 42;
    if (h.x >= spawnRight && spawnRight > groundLeft) {
      groundLeft = spawnRight;
    } else if (h.x + h.w <= spawnLeft && spawnLeft < groundRight) {
      groundRight = spawnLeft;
    }
  }

  for (const d of doors) {
    if (Math.abs(d.y + d.h - footY) < 65) {
      if (h.x + h.w <= d.x - 14 && d.x - 14 < groundRight) {
        groundRight = d.x - 14;
      } else if (h.x >= d.x + d.w + 14 && d.x + d.w + 14 > groundLeft) {
        groundLeft = d.x + d.w + 14;
      }
    }
  }

  const cfg = HUNTER_CONFIGS[hunterType];
  const halfSpan = cfg.maxTerritorySpan / 2;

  let minX = h.minX !== undefined ? Math.max(groundLeft + 4, h.minX) : Math.max(groundLeft + 4, cx - halfSpan);
  let maxX = h.maxX !== undefined ? Math.min(groundRight - 4, h.maxX) : Math.min(groundRight - 4, cx + halfSpan);

  // Ensure initial hazard lies inside its own territory bounds
  minX = Math.min(minX, h.x);
  maxX = Math.max(maxX, h.x + h.w);

  // Must have at least 26px of horizontal pursuit room to enable ground tracking
  if (maxX - minX < h.w + 26) {
    return {
      enabled: false,
      hunterType,
      minX: h.x,
      maxX: h.x + h.w,
    };
  }

  return {
    enabled: true,
    hunterType,
    minX: Math.round(minX),
    maxX: Math.round(maxX),
  };
}

export interface HunterStepInput {
  x: number;
  y: number;
  w: number;
  h: number;
  origX: number;
  origY: number;
  vx: number;
  popped: boolean;
  popProgress: number;
  emergeTimer: number;
  hunterType: UndergroundHunterType;
  minX: number;
  maxX: number;
  trackSpeed?: number;
  enableTracking: boolean;
  aiSpeedMult: number;
}

export interface HunterStepResult {
  x: number;
  y: number;
  vx: number;
  hunterState: UndergroundHunterState;
  emergeTimer: number;
  steppedGroundY: boolean;
  hitBoundary: boolean;
  emitDust: boolean;
}

/**
 * Updates a single Underground Hunter trap's autonomous state, target tracking,
 * Devil Brain X.2 tactical anticipation, ground collision adherence, and strict area clamping.
 */
export function stepUndergroundHunter(
  trap: HunterStepInput,
  dt: number,
  playerCx: number,
  playerVx: number,
  platforms: HunterGroundPlatform[],
  levelId: number
): HunterStepResult {
  // 1. UNDERGROUND IDLE STATE: Completely hidden, completely stationary, zero tracking
  if (!trap.popped) {
    return {
      x: trap.origX,
      y: trap.origY,
      vx: 0,
      hunterState: 'underground_idle',
      emergeTimer: 0,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: false,
    };
  }

  const nextEmergeTimer = trap.emergeTimer + dt;

  // 2. EMERGENCE TRANSITION: Finish emerging cleanly before horizontal pursuit begins
  if (!trap.enableTracking || trap.popProgress < 0.72) {
    return {
      x: trap.x,
      y: trap.y,
      vx: 0,
      hunterState: 'emerging',
      emergeTimer: nextEmergeTimer,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: false,
    };
  }

  const cfg = HUNTER_CONFIGS[trap.hunterType];
  const profile = devilBrain.getProfile();
  const prediction = devilBrain.getPrediction();

  // Difficulty scaling (gentle fairness curve on early levels, brisker on higher levels)
  const levelScale = clamp(0.82 + levelId * 0.015, 0.84, 1.24);
  const brainScale = clamp(0.92 + profile.adaptiveDifficultyScore * 0.2, 0.9, 1.18);
  const emergeBurst = nextEmergeTimer < 1.15 ? cfg.postEmergeBoost : 1.0;

  const maxSpeed = clamp(
    (trap.trackSpeed ?? cfg.baseSpeed) * levelScale * brainScale * trap.aiSpeedMult * emergeBurst,
    50,
    210
  );

  // 3. INTELLIGENT TARGET COMPUTATION (Devil Brain X.2 connected, non-omniscient)
  const trapCx = trap.x + trap.w / 2;
  let desiredTargetX = playerCx;

  if (trap.hunterType === 'adaptive_hunter') {
    // Analyze escapes & direction changes: anticipate smoothly if steady, guard center if juking
    if (profile.directionChangeRate > 0.55) {
      const zoneCenter = (trap.minX + trap.maxX) / 2;
      desiredTargetX = playerCx * 0.65 + zoneCenter * 0.35;
    } else if (prediction.confidence >= 0.52) {
      desiredTargetX = playerCx * (1 - cfg.predictionWeight) + prediction.predictedX * cfg.predictionWeight;
    }
  } else if (trap.hunterType === 'stalker') {
    // Follows smooth lead in player's direction without erratic jitter
    const lead = clamp(playerVx * 0.14, -26, 26);
    desiredTargetX = playerCx + lead;
  } else if (cfg.predictionWeight > 0 && Math.abs(playerVx) > 80) {
    const lead = clamp(playerVx * 0.18 * cfg.predictionWeight, -28, 28);
    desiredTargetX = playerCx + lead;
  }

  // Clamp target strictly inside own territory [minX, maxX]
  const minTrapX = trap.minX;
  const maxTrapX = Math.max(trap.minX, trap.maxX - trap.w);
  const clampedTargetCx = clamp(desiredTargetX, minTrapX + trap.w / 2, maxTrapX + trap.w / 2);
  const deltaX = clampedTargetCx - trapCx;
  const targetOutsideZone = Math.abs(clampedTargetCx - desiredTargetX) > 0.5;
  const deadband = targetOutsideZone ? 0.5 : 6;

  // Deadband (6px under player, 0.5px at boundary) prevents micro-jitter while letting trap reach edges
  let desiredVx = 0;
  if (Math.abs(deltaX) > deadband) {
    // Smooth proportional deceleration as hunter nears target or boundary
    const slowFactor = Math.min(1, Math.abs(deltaX) / 28);
    desiredVx = Math.sign(deltaX) * maxSpeed * Math.max(0.35, slowFactor);
  }

  const isReversing = trap.vx !== 0 && desiredVx !== 0 && Math.sign(desiredVx) !== Math.sign(trap.vx);
  const accelRate = desiredVx === 0 || isReversing ? cfg.decel : cfg.accel;
  let nextVx = moveTowards(trap.vx, desiredVx, accelRate * dt);
  let nextX = trap.x + nextVx * dt;
  let nextY = trap.y;
  let hitBoundary = false;
  let steppedGroundY = false;

  // 4. HARD TERRITORY BOUNDARY CLAMP (Never crosses minX or maxX)
  if (nextX <= minTrapX) {
    nextX = minTrapX;
    if (nextVx < 0) nextVx = 0;
    if (playerCx < minTrapX + trap.w / 2) hitBoundary = true;
  } else if (nextX >= maxTrapX) {
    nextX = maxTrapX;
    if (nextVx > 0) nextVx = 0;
    if (playerCx > maxTrapX + trap.w / 2) hitBoundary = true;
  }

  // 5. GROUND & SOLID WALL COLLISION PHYSICS
  // 5a. Check solid wall collision at proposed X
  const wallHit = platforms.find(
    (p) =>
      isWalkableGround(p) &&
      p.y < trap.y + trap.h - 6 &&
      p.y + p.h > trap.y + 4 &&
      nextX < p.x + p.w &&
      nextX + trap.w > p.x
  );
  if (wallHit) {
    if (nextVx > 0) {
      nextX = Math.max(minTrapX, wallHit.x - trap.w - 1);
    } else if (nextVx < 0) {
      nextX = Math.min(maxTrapX, wallHit.x + wallHit.w + 1);
    }
    nextVx = 0;
    hitBoundary = true;
  }

  // 5b. Check continuous supporting ground directly underneath left & right edges of trap
  const footY = trap.y + trap.h;
  const checkLeftX = nextX + 4;
  const checkRightX = nextX + trap.w - 4;
  const leftSupport = platforms.find(
    (p) =>
      isWalkableGround(p) &&
      checkLeftX >= p.x &&
      checkLeftX <= p.x + p.w &&
      Math.abs(p.y - footY) <= 18
  );
  const rightSupport = platforms.find(
    (p) =>
      isWalkableGround(p) &&
      checkRightX >= p.x &&
      checkRightX <= p.x + p.w &&
      Math.abs(p.y - footY) <= 18
  );

  if (!leftSupport || !rightSupport) {
    // Do not float over pits or drop off unsupported ledges
    nextX = trap.x;
    nextVx = 0;
    hitBoundary = true;
  } else {
    const targetGroundY = Math.min(leftSupport.y, rightSupport.y);
    const targetY = targetGroundY - trap.h;
    if (Math.abs(targetY - trap.y) > 0.25) {
      nextY = moveTowards(trap.y, targetY, 140 * dt);
      steppedGroundY = true;
    } else {
      nextY = targetY;
    }
  }

  const hunterState: UndergroundHunterState =
    hitBoundary && Math.abs(nextVx) < 4 ? 'boundary_hold' : 'hunting';

  const emitDust = Math.abs(nextVx) > 32 && Math.random() < dt * 9.5;

  return {
    x: nextX,
    y: nextY,
    vx: nextVx,
    hunterState,
    emergeTimer: nextEmergeTimer,
    steppedGroundY,
    hitBoundary,
    emitDust,
  };
}
