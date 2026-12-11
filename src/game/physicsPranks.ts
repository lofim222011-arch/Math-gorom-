import type {
  DoorDef,
  GravityZoneDef,
  PhysicsObjectDef,
  PhysicsObjectKind,
  PhysicsPrankFlavor,
  PlatformDef,
  PlatformPhysicsVariant,
} from './types';

export const FIXED_PHYSICS_DT = 1 / 120;
export const MAX_FRAME_DT = 0.05;

export const PHYSICS_CONSTANTS = {
  PLAYER_W: 24,
  PLAYER_H: 32,
  MOVE_SPEED: 270,
  JUMP_VEL: 560,
  BASE_GRAVITY: 1450,
  COYOTE_TIME: 0.1,
  JUMP_BUFFER: 0.12,
  GROUND_ACCEL: 2950,
  GROUND_DECEL: 2700,
  AIR_ACCEL: 2150,
  AIR_DECEL: 1050,
  SLIPPERY_ACCEL: 1080,
  SLIPPERY_DECEL: 310,
  APEX_HANG_VEL: 92,
  APEX_GRAVITY_MULT: 0.84,
  FALL_GRAVITY_MULT: 1.08,
  MAX_FALL_SPEED: 920,
} as const;

export interface PlatformPhysicsRuntime {
  physicsVariant: PlatformPhysicsVariant;
  tiltAngle: number; // radians, visual & gentle slide cue (-0.15 .. +0.15)
  tiltVel: number;
  bendOffset: number; // visual sag (px, 0..8)
  bendVel: number;
  steppedOn: boolean;
  stepTimer: number;
  moveDelayRemaining: number;
  timedShiftStarted: boolean;
  timedShiftTimer: number;
  bounceAnimTimer: number;
}

export interface RuntimePhysicsObject extends PhysicsObjectDef {
  origX: number;
  origY: number;
  origVx: number;
  origVy: number;
  rot: number;
  squashX: number;
  squashY: number;
  bumpCooldown: number;
  trailPulse: number;
}

export interface PlayerHorizontalStepInput {
  pvx: number;
  moveAxis: number;
  onGround: boolean;
  slippery: boolean;
  sticky?: boolean;
  speedMult?: number;
  airControlMode?: 'normal' | 'sluggish' | 'inverted_air';
  tiltAngle: number;
  envWindX: number;
  dt: number;
}

export function computePlayerHorizontalVelocity(input: PlayerHorizontalStepInput): number {
  const {
    pvx,
    moveAxis,
    onGround,
    slippery,
    sticky = false,
    speedMult = 1,
    airControlMode = 'normal',
    tiltAngle,
    envWindX,
    dt,
  } = input;

  const effectiveAxis = !onGround && airControlMode === 'inverted_air' ? -moveAxis : moveAxis;
  const moveDir = Math.abs(effectiveAxis) > 0.05 ? Math.sign(effectiveAxis) : 0;
  const stickyMult = onGround && sticky ? 0.48 : 1;
  const tiltDrift = onGround && Math.abs(tiltAngle) > 0.01 ? Math.sin(tiltAngle) * 260 : 0;
  const windForce = envWindX * (onGround ? (slippery ? 0.42 : sticky ? 0.1 : 0.24) : 0.72);
  const targetVx = effectiveAxis * PHYSICS_CONSTANTS.MOVE_SPEED * speedMult * stickyMult + windForce + tiltDrift;

  let accel: number;
  let decel: number;
  if (onGround) {
    accel = slippery
      ? PHYSICS_CONSTANTS.SLIPPERY_ACCEL
      : sticky
        ? 1450
        : PHYSICS_CONSTANTS.GROUND_ACCEL * Math.max(1, speedMult * 0.9);
    decel = slippery
      ? PHYSICS_CONSTANTS.SLIPPERY_DECEL
      : sticky
        ? 4400
        : PHYSICS_CONSTANTS.GROUND_DECEL;
  } else {
    accel =
      airControlMode === 'sluggish'
        ? PHYSICS_CONSTANTS.AIR_ACCEL * 0.34
        : PHYSICS_CONSTANTS.AIR_ACCEL * Math.max(1, speedMult * 0.85);
    decel = airControlMode === 'sluggish' ? 280 : PHYSICS_CONSTANTS.AIR_DECEL;
  }

  // Smooth exponential-feeling responsiveness when reversing direction on non-slippery ground
  const reversing = moveDir !== 0 && Math.abs(pvx) > 40 && Math.sign(pvx) !== moveDir;
  const effectiveAccel = reversing && !slippery && airControlMode !== 'sluggish' ? accel * 1.28 : accel;
  const rate = moveDir !== 0 ? effectiveAccel : decel;

  if (pvx < targetVx) {
    return Math.min(targetVx, pvx + rate * dt);
  }
  if (pvx > targetVx) {
    return Math.max(targetVx, pvx - rate * dt);
  }
  return pvx;
}

export function computeVariableGravityStep(
  pvy: number,
  gravityScale: number,
  jumpHeld: boolean,
  dt: number
): number {
  const gravSign = gravityScale >= 0 ? 1 : -1;
  const signedVy = pvy * gravSign; // positive = falling toward gravity floor
  let mult = 1;

  if (jumpHeld && Math.abs(signedVy) < PHYSICS_CONSTANTS.APEX_HANG_VEL) {
    mult = PHYSICS_CONSTANTS.APEX_GRAVITY_MULT;
  } else if (signedVy > 24) {
    mult = PHYSICS_CONSTANTS.FALL_GRAVITY_MULT;
  }

  const nextVy = pvy + PHYSICS_CONSTANTS.BASE_GRAVITY * gravityScale * mult * dt;
  return Math.max(-PHYSICS_CONSTANTS.MAX_FALL_SPEED, Math.min(PHYSICS_CONSTANTS.MAX_FALL_SPEED, nextVy));
}

export function createDefaultPlatformPhysics(def: PlatformDef): PlatformPhysicsRuntime {
  const variant: PlatformPhysicsVariant =
    def.physicsVariant ??
    (def.bounceFactor && def.bounceFactor > 1
      ? 'bouncy'
      : def.slippery
        ? 'slippery'
        : def.tiltOnStep
          ? 'tilting'
          : def.bendOnStep
            ? 'bending'
            : def.moveDelaySec && def.moveDelaySec > 0
              ? 'delayed_move'
              : 'normal');

  return {
    physicsVariant: variant,
    tiltAngle: 0,
    tiltVel: 0,
    bendOffset: 0,
    bendVel: 0,
    steppedOn: false,
    stepTimer: 0,
    moveDelayRemaining: def.moveDelaySec ?? (variant === 'delayed_move' ? 0.42 : 0),
    timedShiftStarted: false,
    timedShiftTimer: 0,
    bounceAnimTimer: 0,
  };
}

export function stepPlatformPhysics(
  phys: PlatformPhysicsRuntime,
  playerStanding: boolean,
  playerCenterOffsetNorm: number, // -1 (left edge) .. +1 (right edge)
  dt: number
): { didTriggerMove: boolean; didTimedShift: boolean } {
  let didTriggerMove = false;
  let didTimedShift = false;

  if (phys.bounceAnimTimer > 0) {
    phys.bounceAnimTimer = Math.max(0, phys.bounceAnimTimer - dt);
  }

  // Spring bend sag recovery
  const springK = 210;
  const springDamp = 16;
  const targetBend = playerStanding && phys.physicsVariant === 'bending' ? 5.5 : 0;
  const bendForce = (targetBend - phys.bendOffset) * springK - phys.bendVel * springDamp;
  phys.bendVel += bendForce * dt;
  phys.bendOffset = Math.max(-4, Math.min(9, phys.bendOffset + phys.bendVel * dt));

  // Tilt spring dynamics
  const targetTilt =
    playerStanding && phys.physicsVariant === 'tilting'
      ? Math.max(-0.14, Math.min(0.14, playerCenterOffsetNorm * 0.14))
      : 0;
  const tiltForce = (targetTilt - phys.tiltAngle) * 75 - phys.tiltVel * 11;
  phys.tiltVel += tiltForce * dt;
  phys.tiltAngle = Math.max(-0.16, Math.min(0.16, phys.tiltAngle + phys.tiltVel * dt));

  if (playerStanding) {
    if (!phys.steppedOn) {
      phys.steppedOn = true;
    }
    phys.stepTimer += dt;

    if (phys.physicsVariant === 'delayed_move' && phys.moveDelayRemaining > 0) {
      phys.moveDelayRemaining -= dt;
      if (phys.moveDelayRemaining <= 0) {
        phys.moveDelayRemaining = 0;
        didTriggerMove = true;
      }
    }

    if (phys.physicsVariant === 'timed_shift' && !phys.timedShiftStarted) {
      phys.timedShiftTimer += dt;
      if (phys.timedShiftTimer >= 0.65) {
        phys.timedShiftStarted = true;
        didTimedShift = true;
      }
    }
  } else if (phys.physicsVariant === 'tilting') {
    phys.stepTimer = Math.max(0, phys.stepTimer - dt * 0.5);
  }

  return { didTriggerMove, didTimedShift };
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

export interface EnvironmentalPrankInjectionResult {
  addedGravityZones: GravityZoneDef[];
  physicsObjects: RuntimePhysicsObject[];
  modifiedPlatformIds: string[];
}

/**
 * Safely assigns Devil-Brain-chosen environmental physics pranks onto non-critical mid-level
 * platforms and spawns bounded dynamic Physics Objects without breaking any spawn, door, or gap.
 */
export function assignEnvironmentalPhysicsPranks(params: {
  levelId: number;
  attemptIndex: number;
  platforms: Array<
    PlatformDef & {
      essential?: boolean;
      physics: PlatformPhysicsRuntime;
    }
  >;
  existingGravityZones: GravityZoneDef[];
  existingPhysicsObjects?: PhysicsObjectDef[];
  doors: DoorDef[];
  spawn: { x: number; y: number };
  activeFlavors: PhysicsPrankFlavor[];
}): EnvironmentalPrankInjectionResult {
  const {
    levelId,
    attemptIndex,
    platforms,
    existingGravityZones,
    existingPhysicsObjects,
    doors,
    spawn,
    activeFlavors,
  } = params;

  const rand = seededRand(hashSeed(levelId * 71 + attemptIndex * 37 + 19));
  const modifiedPlatformIds: string[] = [];
  const addedGravityZones: GravityZoneDef[] = [];
  const physicsObjects: RuntimePhysicsObject[] = [];

  // Preserve any explicitly authored level physicsObjects first
  if (existingPhysicsObjects && existingPhysicsObjects.length > 0) {
    for (const obj of existingPhysicsObjects) {
      physicsObjects.push(buildRuntimePhysicsObject(obj));
    }
  }

  // Filter safe mid-map solid platforms away from spawn and doors
  const candidateSolids = platforms.filter((p) => {
    if (p.kind !== 'solid' || p.disguised || p.activateOnTriggerId || p.appearOnTriggerId) {
      return false;
    }
    if (p.w < 92) return false;
    if (p.x < spawn.x + 220) return false;
    const nearDoor = doors.some((d) => p.x <= d.x + d.w + 90 && p.x + p.w >= d.x - 90);
    if (nearDoor) return false;
    return true;
  });

  // 1. Platform Physics Prank Assignment
  const platformFlavors = activeFlavors.filter(
    (f) =>
      f === 'tilting_platform' ||
      f === 'bending_platform' ||
      f === 'slippery_surface' ||
      f === 'bouncy_surface' ||
      f === 'timed_shift'
  );

  if (candidateSolids.length > 0 && platformFlavors.length > 0) {
    const maxMods = levelId <= 2 ? 1 : Math.min(3, Math.max(1, Math.floor(candidateSolids.length / 2)));
    let assigned = 0;
    for (let i = 0; i < candidateSolids.length && assigned < maxMods; i++) {
      const idx = Math.floor(rand() * candidateSolids.length);
      const plat = candidateSolids[idx];
      if (!plat || plat.physics.physicsVariant !== 'normal') continue;

      const flavor = platformFlavors[assigned % platformFlavors.length];
      if (flavor === 'tilting_platform') {
        plat.physics.physicsVariant = 'tilting';
        plat.tiltOnStep = true;
      } else if (flavor === 'bending_platform') {
        plat.physics.physicsVariant = 'bending';
        plat.bendOnStep = true;
      } else if (flavor === 'slippery_surface') {
        plat.physics.physicsVariant = 'slippery';
        plat.slippery = true;
      } else if (flavor === 'bouncy_surface') {
        // Only apply bouncy surface if there isn't a low ceiling directly above
        const hasLowCeiling = platforms.some(
          (other) =>
            other !== plat &&
            other.x < plat.x + plat.w &&
            other.x + other.w > plat.x &&
            other.y < plat.y &&
            plat.y - (other.y + other.h) < 165
        );
        if (hasLowCeiling) {
          plat.physics.physicsVariant = 'bending';
          plat.bendOnStep = true;
        } else {
          plat.physics.physicsVariant = 'bouncy';
          plat.bounceFactor = 1.24;
        }
      } else if (flavor === 'timed_shift') {
        plat.physics.physicsVariant = 'timed_shift';
        plat.timedShiftDelaySec = 0.65;
      }
      modifiedPlatformIds.push(plat.id);
      assigned += 1;
    }
  }

  // Delayed-start moving platform modifier
  if (activeFlavors.includes('delayed_move')) {
    const movingPlat = platforms.find(
      (p) => p.kind === 'moving' && p.x > spawn.x + 200 && p.physics.physicsVariant === 'normal'
    );
    if (movingPlat) {
      movingPlat.physics.physicsVariant = 'delayed_move';
      movingPlat.physics.moveDelayRemaining = 0.42;
      movingPlat.moveDelaySec = 0.42;
      modifiedPlatformIds.push(movingPlat.id);
    }
  }

  // 2. Environmental Gravity Pranks (non-overlapping with existing gravity zones)
  const gravFlavor = activeFlavors.find(
    (f) => f === 'low_gravity' || f === 'high_gravity' || f === 'gravity_illusion'
  );
  if (gravFlavor && candidateSolids.length > 0 && levelId >= 2) {
    const anchor = candidateSolids[Math.floor(candidateSolids.length * 0.45)];
    if (anchor) {
      const gx = anchor.x - 10;
      const gw = Math.max(150, Math.min(280, anchor.w + 40));
      const overlapsExisting = existingGravityZones.some(
        (z) => z.x < gx + gw && z.x + z.w > gx
      );
      if (!overlapsExisting) {
        if (gravFlavor === 'low_gravity') {
          addedGravityZones.push({
            id: `x4_lowg_${levelId}_${attemptIndex}`,
            x: gx,
            y: Math.max(40, anchor.y - 230),
            w: gw,
            h: 245,
            gravityScale: 0.56,
            variant: 'low_gravity',
            label: 'হালকা গ্রেভিটি!',
          });
        } else if (gravFlavor === 'high_gravity') {
          addedGravityZones.push({
            id: `x4_highg_${levelId}_${attemptIndex}`,
            x: gx,
            y: Math.max(40, anchor.y - 210),
            w: gw,
            h: 225,
            gravityScale: 1.48,
            variant: 'high_gravity',
            label: 'ভারী গ্রেভিটি!',
          });
        } else {
          addedGravityZones.push({
            id: `x4_illg_${levelId}_${attemptIndex}`,
            x: gx,
            y: Math.max(40, anchor.y - 220),
            w: gw,
            h: 235,
            gravityScale: 1.0,
            variant: 'gravity_illusion',
            label: 'গ্রেভিটি বিভ্রম!',
          });
        }
      }
    }
  }

  // 3. Dynamic Physics Objects (Rolling Boulders, Bouncy Orbs, Ricochet Crates)
  const objFlavors = activeFlavors.filter(
    (f) => f === 'rolling_boulder' || f === 'bouncy_orb' || f === 'ricochet_crate'
  );
  const wideDecks = candidateSolids.filter((p) => p.w >= 130);
  if (objFlavors.length > 0 && wideDecks.length > 0 && levelId >= 2) {
    const maxObjs = Math.min(3, wideDecks.length);
    for (let i = 0; i < maxObjs && physicsObjects.length < 5; i++) {
      const deck = wideDecks[(i * 2 + Math.floor(rand() * wideDecks.length)) % wideDecks.length];
      if (!deck) continue;
      if (physicsObjects.some((o) => Math.abs(o.origX - (deck.x + deck.w / 2)) < 90)) continue;

      const flavor = objFlavors[i % objFlavors.length];
      const kind: PhysicsObjectKind =
        flavor === 'rolling_boulder'
          ? 'rolling_boulder'
          : flavor === 'bouncy_orb'
            ? 'bouncy_orb'
            : 'ricochet_crate';

      const radius = kind === 'rolling_boulder' ? 13 : kind === 'bouncy_orb' ? 11 : 12;
      const startX = deck.x + deck.w * 0.55;
      const startY = kind === 'bouncy_orb' ? deck.y - radius - 42 : deck.y - radius;
      const speed = kind === 'rolling_boulder' ? 92 : kind === 'bouncy_orb' ? 84 : 112;

      physicsObjects.push(
        buildRuntimePhysicsObject({
          id: `x4_obj_${levelId}_${attemptIndex}_${i}`,
          kind,
          x: startX,
          y: startY,
          radius,
          vx: i % 2 === 0 ? speed : -speed,
          vy: 0,
          bounciness: kind === 'bouncy_orb' ? 0.92 : kind === 'rolling_boulder' ? 0.35 : 0.75,
          patrolMinX: deck.x + radius + 4,
          patrolMaxX: deck.x + deck.w - radius - 4,
          surfaceY: deck.y,
          canReboundPlayer: true,
        })
      );
    }
  }

  return {
    addedGravityZones,
    physicsObjects,
    modifiedPlatformIds,
  };
}

export function buildRuntimePhysicsObject(def: PhysicsObjectDef): RuntimePhysicsObject {
  return {
    ...def,
    origX: def.x,
    origY: def.y,
    origVx: def.vx,
    origVy: def.vy,
    rot: 0,
    squashX: 1,
    squashY: 1,
    bumpCooldown: 0,
    trailPulse: 0,
  };
}

export function resetPhysicsObjects(objects: RuntimePhysicsObject[]): void {
  for (const o of objects) {
    o.x = o.origX;
    o.y = o.origY;
    o.vx = o.origVx;
    o.vy = o.origVy;
    o.rot = 0;
    o.squashX = 1;
    o.squashY = 1;
    o.bumpCooldown = 0;
    o.trailPulse = 0;
  }
}

export function stepPhysicsObjects(
  objects: RuntimePhysicsObject[],
  dt: number
): void {
  for (const o of objects) {
    if (o.bumpCooldown > 0) {
      o.bumpCooldown = Math.max(0, o.bumpCooldown - dt);
    }
    o.squashX += (1 - o.squashX) * Math.min(1, dt * 12);
    o.squashY += (1 - o.squashY) * Math.min(1, dt * 12);

    const grav = o.kind === 'bouncy_orb' ? 820 : 1200;
    o.vy += grav * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;

    // Deck patrol boundaries with realistic bounce/ricochet
    if (o.x <= o.patrolMinX) {
      o.x = o.patrolMinX;
      o.vx = Math.abs(o.vx);
      o.squashX = 0.78;
      o.squashY = 1.24;
      o.trailPulse = 0.3;
    } else if (o.x >= o.patrolMaxX) {
      o.x = o.patrolMaxX;
      o.vx = -Math.abs(o.vx);
      o.squashX = 0.78;
      o.squashY = 1.24;
      o.trailPulse = 0.3;
    }

    // Surface bounce
    if (o.y + o.radius >= o.surfaceY) {
      o.y = o.surfaceY - o.radius;
      if (o.kind === 'bouncy_orb') {
        const minBounceVy = -335;
        o.vy = Math.min(minBounceVy, -Math.abs(o.vy) * o.bounciness);
        o.squashX = 1.28;
        o.squashY = 0.74;
        o.trailPulse = 0.25;
      } else {
        o.vy = 0;
      }
    }

    if (o.trailPulse > 0) {
      o.trailPulse = Math.max(0, o.trailPulse - dt);
    }

    // Angular rotation proportional to linear speed
    const angularScale = o.kind === 'ricochet_crate' ? 0.03 : 1 / Math.max(6, o.radius);
    o.rot += o.vx * angularScale * dt;
  }
}

export interface PlayerObjectCollisionFeedback {
  bumped: boolean;
  reboundVx: number;
  reboundVy: number;
  hitX: number;
  hitY: number;
  tagText: string;
}

export function resolvePlayerPhysicsObjectCollision(
  px: number,
  py: number,
  pw: number,
  ph: number,
  pvx: number,
  pvy: number,
  gravityScale: number,
  obj: RuntimePhysicsObject
): PlayerObjectCollisionFeedback | null {
  if (obj.bumpCooldown > 0) return null;

  const pcx = px + pw / 2;
  const pcy = py + ph / 2;
  const dx = pcx - obj.x;
  const dy = pcy - obj.y;
  const minDist = obj.radius + 12;
  const distSq = dx * dx + dy * dy;
  if (distSq > minDist * minDist) return null;

  obj.bumpCooldown = 0.28;
  obj.squashX = 1.32;
  obj.squashY = 0.72;
  obj.trailPulse = 0.4;

  // Player stomping onto top of bouncy orb/crate launches them skyward cleanly!
  const stompingFromAbove = gravityScale > 0 && pvy > 40 && pcy < obj.y - 2;
  if (stompingFromAbove) {
    obj.vy = Math.max(obj.vy, 140);
    return {
      bumped: true,
      reboundVx: pvx * 0.9 + obj.vx * 0.35,
      reboundVy: -PHYSICS_CONSTANTS.JUMP_VEL * (obj.kind === 'bouncy_orb' ? 1.2 : 0.95),
      hitX: obj.x,
      hitY: obj.y - obj.radius,
      tagText: obj.kind === 'bouncy_orb' ? 'বাউন্স!' : 'ধাক্কা!',
    };
  }

  // Horizontal/side elastic push + reverse object direction cleanly
  const pushDir = dx >= 0 ? 1 : -1;
  obj.vx = -pushDir * Math.max(75, Math.abs(obj.vx));
  const reboundVx = pushDir * (obj.kind === 'rolling_boulder' ? 285 : 245);
  const reboundVy = gravityScale > 0 ? -215 : 215;

  return {
    bumped: true,
    reboundVx,
    reboundVy,
    hitX: obj.x,
    hitY: obj.y,
    tagText:
      obj.kind === 'rolling_boulder'
        ? 'পাথরের ধাক্কা!'
        : obj.kind === 'ricochet_crate'
          ? 'বাম্পার!'
          : 'ধাক্কা!',
  };
}
