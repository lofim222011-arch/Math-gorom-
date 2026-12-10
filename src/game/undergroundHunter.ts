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
  turnRate: number;
  maxTerritorySpan: number;
  predictionWeight: number;
  postEmergeBoost: number;
  accentColor: string;
}

export const HUNTER_ATTACK_DURATION = 0.45;
export const HUNTER_STRIKE_RANGE_X = 34;
export const HUNTER_STRIKE_RANGE_Y = 52;

export const HUNTER_CONFIGS: Record<UndergroundHunterType, HunterPersonalityConfig> = {
  slow_hunter: {
    id: 'slow_hunter',
    baseSpeed: 56,
    accel: 135,
    decel: 175,
    turnRate: 5.2,
    maxTerritorySpan: 280,
    predictionWeight: 0.1,
    postEmergeBoost: 1.0,
    accentColor: '#fb923c',
  },
  fast_hunter: {
    id: 'fast_hunter',
    baseSpeed: 78,
    accel: 185,
    decel: 215,
    turnRate: 6.8,
    maxTerritorySpan: 175,
    predictionWeight: 0.15,
    postEmergeBoost: 1.0,
    accentColor: '#ff2e4c',
  },
  stalker: {
    id: 'stalker',
    baseSpeed: 66,
    accel: 155,
    decel: 190,
    turnRate: 6.0,
    maxTerritorySpan: 240,
    predictionWeight: 0.2,
    postEmergeBoost: 1.0,
    accentColor: '#c084fc',
  },
  ambush_hunter: {
    id: 'ambush_hunter',
    baseSpeed: 62,
    accel: 165,
    decel: 185,
    turnRate: 5.8,
    maxTerritorySpan: 195,
    predictionWeight: 0.12,
    postEmergeBoost: 1.0,
    accentColor: '#f43f5e',
  },
  adaptive_hunter: {
    id: 'adaptive_hunter',
    baseSpeed: 72,
    accel: 170,
    decel: 200,
    turnRate: 6.4,
    maxTerritorySpan: 255,
    predictionWeight: 0.35,
    postEmergeBoost: 1.0,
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

  let minX =
    h.minX !== undefined
      ? Math.max(groundLeft + 4, h.minX)
      : Math.max(groundLeft + 4, cx - halfSpan);
  let maxX =
    h.maxX !== undefined
      ? Math.min(groundRight - 4, h.maxX)
      : Math.min(groundRight - 4, cx + halfSpan);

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
  hunterState: UndergroundHunterState;
  attacked: boolean;
  attackTimer: number;
  attackDir: 1 | -1;
  facingDir: number;
  runCycle: number;
  hunterType: UndergroundHunterType;
  minX: number;
  maxX: number;
  trackSpeed?: number;
  enableTracking: boolean;
  aiSpeedMult: number;
  attackCooldown?: number;
}

export interface HunterStepResult {
  x: number;
  y: number;
  vx: number;
  hunterState: UndergroundHunterState;
  emergeTimer: number;
  attacked: boolean;
  attackTimer: number;
  attackCooldown: number;
  attackDir: 1 | -1;
  facingDir: number;
  runCycle: number;
  steppedGroundY: boolean;
  hitBoundary: boolean;
  emitDust: boolean;
  didStartAttack: boolean;
  didCompleteAttack: boolean;
}

function applyGroundedHorizontalStep(
  trap: HunterStepInput,
  proposedVx: number,
  dt: number,
  platforms: HunterGroundPlatform[]
): {
  nextX: number;
  nextY: number;
  nextVx: number;
  hitBoundary: boolean;
  steppedGroundY: boolean;
} {
  const minTrapX = trap.minX;
  const maxTrapX = Math.max(trap.minX, trap.maxX - trap.w);

  let nextVx = proposedVx;
  let nextX = trap.x + nextVx * dt;
  let nextY = trap.y;
  let hitBoundary = false;
  let steppedGroundY = false;

  // Hard territory boundary clamp (never leaves assigned territory)
  if (nextX <= minTrapX) {
    nextX = minTrapX;
    if (nextVx < 0) nextVx = 0;
    hitBoundary = true;
  } else if (nextX >= maxTrapX) {
    nextX = maxTrapX;
    if (nextVx > 0) nextVx = 0;
    hitBoundary = true;
  }

  // Solid wall check along surface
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

  // Continuous supporting ground check under both left and right feet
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
    nextX = trap.x;
    nextVx = 0;
    hitBoundary = true;
  } else {
    const targetGroundY = Math.min(leftSupport.y, rightSupport.y);
    const targetY = targetGroundY - trap.h;
    if (Math.abs(targetY - trap.y) > 0.25) {
      nextY = moveTowards(trap.y, targetY, 120 * dt);
      steppedGroundY = true;
    } else {
      nextY = targetY;
    }
  }

  return { nextX, nextY, nextVx, hitBoundary, steppedGroundY };
}

/**
 * DEVIL BRAIN X.3 Ground Hunter Trap AI:
 * 1. underground_idle: Completely hidden & stationary underground.
 * 2. emerging: Slow emergence animation with soil/dust; zero horizontal motion.
 * 3. hunting / boundary_hold: Slow grounded tracking within strict [minX, maxX] territory.
 * 4. attacking: Controlled melee strike when conditions are met.
 * 5. cooldown -> hunting: Brief re-arm pause after strike, then resumes pursuit and can attack again!
 */
export function stepUndergroundHunter(
  trap: HunterStepInput,
  dt: number,
  playerCx: number,
  playerVx: number,
  playerFootY: number,
  platforms: HunterGroundPlatform[],
  levelId: number
): HunterStepResult {
  const cfg = HUNTER_CONFIGS[trap.hunterType];
  const trapCx = trap.x + trap.w / 2;
  const trapFootY = trap.y + trap.h;
  const lookSign: 1 | -1 = playerCx >= trapCx ? 1 : -1;
  let nextCooldown = Math.max(0, (trap.attackCooldown ?? 0) - dt);

  // 1. UNDERGROUND IDLE STATE: Completely hidden, stationary, zero tracking or attacking
  if (!trap.popped) {
    return {
      x: trap.origX,
      y: trap.origY,
      vx: 0,
      hunterState: 'underground_idle',
      emergeTimer: 0,
      attacked: false,
      attackTimer: 0,
      attackCooldown: 0,
      attackDir: lookSign,
      facingDir: lookSign,
      runCycle: 0,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: false,
      didStartAttack: false,
      didCompleteAttack: false,
    };
  }

  const nextEmergeTimer = trap.emergeTimer + dt;

  // 2. EMERGENCE TRANSITION: Must complete 100% before starting movement or attacking
  if (trap.popProgress < 1) {
    const nextFacing = moveTowards(trap.facingDir, lookSign, cfg.turnRate * dt);
    return {
      x: trap.origX,
      y: trap.origY,
      vx: 0,
      hunterState: 'emerging',
      emergeTimer: nextEmergeTimer,
      attacked: false,
      attackTimer: 0,
      attackCooldown: 0,
      attackDir: lookSign,
      facingDir: nextFacing,
      runCycle: 0,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: Math.random() < dt * 15,
      didStartAttack: false,
      didCompleteAttack: false,
    };
  }

  const profile = devilBrain.getProfile();
  const prediction = devilBrain.getPrediction();

  // Gentle controlled difficulty curve; always capped slow compared to player speed (270 px/s)
  const levelScale = clamp(0.88 + levelId * 0.008, 0.88, 1.12);
  const brainScale = clamp(0.94 + profile.adaptiveDifficultyScore * 0.14, 0.92, 1.1);
  const maxSpeed = clamp(
    (trap.trackSpeed ?? cfg.baseSpeed) * levelScale * brainScale * clamp(trap.aiSpeedMult, 0.88, 1.16),
    45,
    98
  );

  // 4. ACTIVE CONTROLLED ATTACK EXECUTION (Re-arms via brief cooldown instead of permanent disable)
  if (trap.hunterState === 'attacking') {
    const nextAttackTimer = trap.attackTimer + dt;
    if (nextAttackTimer >= HUNTER_ATTACK_DURATION) {
      const rearmDelay = clamp(1.25 - profile.adaptiveDifficultyScore * 0.38, 0.72, 1.35);
      return {
        x: trap.x,
        y: trap.y,
        vx: 0,
        hunterState: 'cooldown',
        emergeTimer: nextEmergeTimer,
        attacked: false,
        attackTimer: 0,
        attackCooldown: rearmDelay,
        attackDir: trap.attackDir,
        facingDir: trap.attackDir,
        runCycle: trap.runCycle,
        steppedGroundY: false,
        hitBoundary: false,
        emitDust: false,
        didStartAttack: false,
        didCompleteAttack: true,
      };
    }

    let lungeDesiredVx = 0;
    if (trap.enableTracking) {
      if (nextAttackTimer < 0.12) {
        lungeDesiredVx = 0;
      } else if (nextAttackTimer < 0.28) {
        lungeDesiredVx = trap.attackDir * Math.min(108, maxSpeed * 1.42);
      } else {
        lungeDesiredVx = 0;
      }
    }

    const smoothedVx = moveTowards(trap.vx, lungeDesiredVx, cfg.decel * 1.35 * dt);
    const step = trap.enableTracking
      ? applyGroundedHorizontalStep(trap, smoothedVx, dt, platforms)
      : {
          nextX: trap.x,
          nextY: trap.y,
          nextVx: 0,
          hitBoundary: false,
          steppedGroundY: false,
        };

    const nextFacing = moveTowards(trap.facingDir, trap.attackDir, cfg.turnRate * 1.6 * dt);
    const nextRunCycle = trap.runCycle + Math.abs(step.nextVx) * dt * 0.26;

    return {
      x: step.nextX,
      y: step.nextY,
      vx: step.nextVx,
      hunterState: 'attacking',
      emergeTimer: nextEmergeTimer,
      attacked: true,
      attackTimer: nextAttackTimer,
      attackCooldown: nextCooldown,
      attackDir: trap.attackDir,
      facingDir: nextFacing,
      runCycle: nextRunCycle,
      steppedGroundY: step.steppedGroundY,
      hitBoundary: step.hitBoundary,
      emitDust: Math.abs(step.nextVx) > 20 && Math.random() < dt * 14,
      didStartAttack: false,
      didCompleteAttack: false,
    };
  }

  // Trigger attack once emerged, off cooldown, & within melee strike range (repeatable!)
  const pursuitReady = trap.enableTracking ? nextEmergeTimer >= 0.72 : nextEmergeTimer >= 0.65;
  const strikeReachX = trap.enableTracking ? HUNTER_STRIKE_RANGE_X : trap.w / 2 + 18;
  const inStrikeX = Math.abs(playerCx - trapCx) <= strikeReachX;
  const inStrikeY = Math.abs(playerFootY - trapFootY) <= HUNTER_STRIKE_RANGE_Y;

  if (nextCooldown <= 0 && !trap.attacked && pursuitReady && inStrikeX && inStrikeY) {
    return {
      x: trap.x,
      y: trap.y,
      vx: trap.vx * 0.4,
      hunterState: 'attacking',
      emergeTimer: nextEmergeTimer,
      attacked: true,
      attackTimer: 0,
      attackCooldown: 0,
      attackDir: lookSign,
      facingDir: moveTowards(trap.facingDir, lookSign, cfg.turnRate * dt),
      runCycle: trap.runCycle,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: true,
      didStartAttack: true,
      didCompleteAttack: false,
    };
  }

  // Stationary upward pop_spike on narrow ledge (remains armed and active, turns toward player)
  if (!trap.enableTracking) {
    return {
      x: trap.x,
      y: trap.y,
      vx: 0,
      hunterState: nextCooldown > 0 ? 'cooldown' : 'hunting',
      emergeTimer: nextEmergeTimer,
      attacked: false,
      attackTimer: 0,
      attackCooldown: nextCooldown,
      attackDir: lookSign,
      facingDir: moveTowards(trap.facingDir, lookSign, cfg.turnRate * dt),
      runCycle: trap.runCycle,
      steppedGroundY: false,
      hitBoundary: false,
      emitDust: false,
      didStartAttack: false,
      didCompleteAttack: false,
    };
  }

  // 3. SLOW GROUNDED PLAYER TRACKING WITHIN INDIVIDUAL TERRITORY
  // Brief recovery pause at start of cooldown (0.3s) then smoothly resumes pursuit
  const recoveringStance = nextCooldown > 0.72;
  let desiredTargetX = playerCx;
  if (trap.hunterType === 'adaptive_hunter') {
    if (profile.directionChangeRate > 0.6) {
      const zoneCenter = (trap.minX + trap.maxX) / 2;
      desiredTargetX = playerCx * 0.72 + zoneCenter * 0.28;
    } else if (prediction.confidence >= 0.55) {
      const predTarget = prediction.jumpPhase !== 'grounded' && prediction.predictedLandingX !== undefined
        ? prediction.predictedLandingX
        : prediction.predictedX;
      desiredTargetX =
        playerCx * (1 - cfg.predictionWeight) + predTarget * cfg.predictionWeight;
    }
  } else if (cfg.predictionWeight > 0 && Math.abs(playerVx) > 90) {
    const lead = clamp(playerVx * 0.14 * cfg.predictionWeight, -22, 22);
    desiredTargetX = playerCx + lead;
  }

  const minTrapX = trap.minX;
  const maxTrapX = Math.max(trap.minX, trap.maxX - trap.w);
  const clampedTargetCx = clamp(desiredTargetX, minTrapX + trap.w / 2, maxTrapX + trap.w / 2);
  const deltaX = clampedTargetCx - trapCx;
  const targetOutsideZone = Math.abs(clampedTargetCx - desiredTargetX) > 0.5;
  const deadband = targetOutsideZone ? 0.5 : 8;

  let desiredVx = 0;
  if (!recoveringStance && Math.abs(deltaX) > deadband) {
    const slowFactor = Math.min(1, Math.abs(deltaX) / 36);
    desiredVx = Math.sign(deltaX) * maxSpeed * Math.max(0.32, slowFactor);
  }

  const isReversing =
    trap.vx !== 0 && desiredVx !== 0 && Math.sign(desiredVx) !== Math.sign(trap.vx);
  const accelRate = desiredVx === 0 || isReversing ? cfg.decel : cfg.accel;
  const smoothedVx = moveTowards(trap.vx, desiredVx, accelRate * dt);

  const step = applyGroundedHorizontalStep(trap, smoothedVx, dt, platforms);
  const boundaryReached =
    step.hitBoundary ||
    (targetOutsideZone &&
      ((playerCx < minTrapX + trap.w / 2 && step.nextX <= minTrapX + 1) ||
        (playerCx > maxTrapX + trap.w / 2 && step.nextX >= maxTrapX - 1)));

  const turnTarget =
    Math.abs(step.nextVx) > 8 ? Math.sign(step.nextVx) : lookSign;
  const nextFacing = moveTowards(trap.facingDir, turnTarget, cfg.turnRate * dt);
  const nextRunCycle = trap.runCycle + Math.abs(step.nextVx) * dt * 0.24;

  const hunterState: UndergroundHunterState =
    nextCooldown > 0
      ? 'cooldown'
      : boundaryReached && Math.abs(step.nextVx) < 4
        ? 'boundary_hold'
        : 'hunting';

  const emitDust = Math.abs(step.nextVx) > 14 && Math.random() < dt * 8.5;

  return {
    x: step.nextX,
    y: step.nextY,
    vx: step.nextVx,
    hunterState,
    emergeTimer: nextEmergeTimer,
    attacked: false,
    attackTimer: 0,
    attackCooldown: nextCooldown,
    attackDir: lookSign,
    facingDir: nextFacing,
    runCycle: nextRunCycle,
    steppedGroundY: step.steppedGroundY,
    hitBoundary: boundaryReached,
    emitDust,
    didStartAttack: false,
    didCompleteAttack: false,
  };
}
