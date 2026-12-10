import type { VictoryAnimationStyle } from './types';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'slide'
  | 'trapped'
  | 'defeat'
  | 'victory'
  | 'troll_react'
  | 'run_camera'
  | 'slide_stop'
  | 'point_logo';

export type EyeMood =
  | 'calm'
  | 'curious'
  | 'excited'
  | 'surprised'
  | 'mischievous'
  | 'victory'
  | 'defeat'
  | 'dizzy';

export type IdlePersonalityPose =
  | 'breathe'
  | 'look_around'
  | 'head_tilt'
  | 'arms_crossed'
  | 'playful_wave'
  | 'salute';

export interface MascotRenderParams {
  x: number; // center bottom X in canvas space
  y: number; // bottom Y (feet contact) in canvas space
  time: number;
  facing: 1 | -1;
  animState: CharacterAnimState;
  runCycle: number;
  scaleX: number;
  scaleY: number;
  gravityScale: number;
  leanAngle: number;
  controlsReversed: boolean;
  allowBloom: boolean;
  scarfPoints?: Array<{ x: number; y: number }>;
  deathTimer?: number;
  reactTimer?: number;
  headTilt?: number;
  lookX?: number;
  lookY?: number;
  eyeMood?: EyeMood;
  idlePersonality?: IdlePersonalityPose;
  personalityBlend?: number; // 0..1 smooth transition blend
  energyPulse?: number; // 0..1 synchronized rim/visor/core flare
  isSurprised?: boolean;
  landingImpact?: number; // 0..1 landing squash factor
  mouthOpen?: number; // 0..1 Home Screen speech lip-sync factor
  isListening?: boolean; // Ear double-tap microphone active state
  victoryStyle?: VictoryAnimationStyle;
  victoryTime?: number;
  pointDirection?: 1 | -1;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothStep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function drawMascotCharacter(
  ctx: CanvasRenderingContext2D,
  p: MascotRenderParams
): void {
  const {
    x,
    y,
    time,
    facing,
    animState,
    runCycle,
    scaleX,
    scaleY,
    gravityScale,
    leanAngle,
    controlsReversed,
    allowBloom,
    scarfPoints,
    deathTimer = 0,
    reactTimer = 0,
    headTilt = 0,
    lookX = 0,
    lookY = 0,
    eyeMood,
    idlePersonality = 'breathe',
    personalityBlend = 1,
    energyPulse = 0,
    isSurprised = false,
    landingImpact = 0,
    mouthOpen = 0,
    isListening = false,
    victoryStyle,
    victoryTime = 0,
    pointDirection = -1,
  } = p;

  const pulse = clamp(energyPulse, 0, 1);

  // 1. Funny Defeat Reaction (brief surprise hop -> spin + dizzy stars + comic shell)
  if (animState === 'defeat') {
    const hopY = Math.sin(Math.min(1, deathTimer * 2.5) * Math.PI) * 34;
    const isInitialShock = deathTimer < 0.14;
    const spin = isInitialShock ? 0 : (deathTimer - 0.14) * 11;
    const alpha = Math.max(0, 1 - Math.max(0, deathTimer - 0.48) * 2.3);

    ctx.save();
    ctx.translate(x, y - 18 - hopY);
    ctx.globalAlpha = alpha;

    // Dizzy orbiting stars
    for (let s = 0; s < 3; s++) {
      const a = time * 8.5 + (s * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 18;
      const sy = -19 + Math.sin(a) * 5;
      ctx.fillStyle = s % 2 === 0 ? '#facc15' : '#ff4d6d';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(spin);
    // Compact armored shell with metallic rim
    const shellGrad = ctx.createLinearGradient(-11, -13, 11, 13);
    shellGrad.addColorStop(0, '#2a2640');
    shellGrad.addColorStop(1, '#12101d');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#ff2e4c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 7);
    ctx.fill();
    ctx.stroke();

    // Inner metallic highlight
    ctx.strokeStyle = 'rgba(228,228,231,0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(-9.5, -11.5, 19, 23, 6);
    ctx.stroke();

    if (isInitialShock) {
      // Brief surprised O_O eyes before X_X
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.5, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Comic X_X Visor eyes
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-2, 0);
      ctx.moveTo(-2, -4);
      ctx.lineTo(-6, 0);
      ctx.moveTo(2, -4);
      ctx.lineTo(6, 0);
      ctx.moveTo(6, -4);
      ctx.lineTo(2, 0);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const isCelebratingState = animState === 'victory' || animState === 'troll_react';
  const isGoldenVictory =
    isCelebratingState &&
    (victoryStyle === 'golden_celebration' || victoryStyle === 'legendary_victory');
  const isCrimsonVictory =
    isCelebratingState &&
    (victoryStyle === 'royal_crimson' || victoryStyle === 'funny_troll');
  const primaryGlow = controlsReversed
    ? '#a855f7'
    : isCelebratingState
      ? isGoldenVictory
        ? '#facc15'
        : isCrimsonVictory
          ? '#ff2e4c'
          : '#22ff88'
      : '#ff2e4c';

  const rimColor = controlsReversed
    ? '#e879f9'
    : animState === 'victory' || animState === 'troll_react'
      ? isGoldenVictory
        ? '#fef08a'
        : isCrimsonVictory
          ? '#fda4af'
          : '#a7f3d0'
      : pulse > 0.2
        ? '#fca5a5'
        : '#e4e4e7';

  // 2. Multi-layered Physics Scarf / Energy Cape (world coordinates)
  if (scarfPoints && scarfPoints.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scarfCol = primaryGlow;

    if (allowBloom) {
      ctx.strokeStyle = scarfCol;
      ctx.globalAlpha = 0.24 + pulse * 0.24;
      ctx.lineWidth = 9.5 + pulse * 2;
      ctx.beginPath();
      ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y);
      for (let i = 1; i < scarfPoints.length; i++) {
        ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y);
      }
      ctx.stroke();
    }

    // Dark armored cape base
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2d0d1a';
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y);
    for (let i = 1; i < scarfPoints.length; i++) {
      ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y);
    }
    ctx.stroke();

    // Glowing crimson/emerald energy stripe
    ctx.strokeStyle = scarfCol;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y);
    for (let i = 1; i < scarfPoints.length; i++) {
      ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y);
    }
    ctx.stroke();

    // Fine metallic energy thread
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y - 0.8);
    for (let i = 1; i < scarfPoints.length; i++) {
      ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y - 0.8);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Articulated Body Transform
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY * gravityScale);
  ctx.rotate(leanAngle);

  // Soft Bloom Aura behind Mascot
  if (allowBloom) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraRadius = 24 + pulse * 10;
    const aura = ctx.createRadialGradient(0, -17, 2, 0, -17, auraRadius);
    const auraAlpha =
      (controlsReversed ? 0.26 : animState === 'victory' ? 0.28 : 0.21) + pulse * 0.22;
    aura.addColorStop(
      0,
      controlsReversed
        ? `rgba(168, 85, 247, ${auraAlpha})`
        : isGoldenVictory
          ? `rgba(250, 204, 21, ${auraAlpha})`
          : isCrimsonVictory
            ? `rgba(255, 46, 76, ${auraAlpha})`
            : animState === 'victory'
              ? `rgba(34, 255, 136, ${auraAlpha})`
              : `rgba(255, 46, 76, ${auraAlpha})`
    );
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -17, auraRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Pose Computation + Personality Idle Blending
  const breath = Math.sin(time * 3.4);
  const blend = smoothStep(personalityBlend);
  let bobY = 0;
  let torsoSquashX = 1;
  let torsoSquashY = 1;
  let torsoPitch = 0;
  let leftLegAngle = 0;
  let rightLegAngle = 0;
  let leftKneeBend = 0;
  let rightKneeBend = 0;
  let leftArmAngle = 0;
  let rightArmAngle = 0;
  let leftElbowBend = 0.15;
  let rightElbowBend = 0.15;
  let headPitch = headTilt;
  let headOffsetY = 0;

  if (animState === 'idle') {
    bobY = breath * 1.25;
    leftArmAngle = 0.14 + breath * 0.045;
    rightArmAngle = -0.14 - breath * 0.045;
    headPitch += Math.sin(time * 1.35) * 0.038;

    // Personality idle variations (smoothly blended)
    if (idlePersonality === 'look_around') {
      const scan = Math.sin(time * 2.2);
      headPitch = lerp(headPitch, scan * 0.12 + headTilt, blend);
      torsoPitch = lerp(0, scan * 0.04, blend);
    } else if (idlePersonality === 'head_tilt') {
      headPitch = lerp(headPitch, -facing * 0.2 + headTilt, blend);
      rightArmAngle = lerp(rightArmAngle, -facing * 0.72, blend);
      rightElbowBend = lerp(0.15, facing * 0.95, blend);
    } else if (idlePersonality === 'arms_crossed') {
      leftArmAngle = lerp(leftArmAngle, facing * 0.62, blend);
      rightArmAngle = lerp(rightArmAngle, -facing * 0.62, blend);
      leftElbowBend = lerp(0.15, -facing * 1.15, blend);
      rightElbowBend = lerp(0.15, facing * 1.15, blend);
      torsoPitch = lerp(0, -facing * 0.05, blend);
    } else if (idlePersonality === 'playful_wave') {
      const hop = Math.abs(Math.sin(time * 5.2)) * -2.2;
      bobY = lerp(bobY, hop, blend);
      rightArmAngle = lerp(rightArmAngle, -facing * (1.85 + Math.sin(time * 9) * 0.3), blend);
      rightElbowBend = lerp(0.15, facing * 0.45, blend);
      headPitch = lerp(headPitch, facing * 0.09, blend);
    } else if (idlePersonality === 'salute') {
      bobY = lerp(bobY, -1.8, blend);
      rightArmAngle = lerp(rightArmAngle, -facing * 1.95, blend);
      rightElbowBend = lerp(0.15, -facing * 1.3, blend);
      torsoPitch = lerp(0, facing * 0.04, blend);
    }
  } else if (animState === 'walk' || animState === 'run') {
    const speedFactor = animState === 'run' ? 16 : 10;
    const amp = animState === 'run' ? 0.68 : 0.4;
    const phase = runCycle * speedFactor;
    bobY = Math.abs(Math.sin(phase)) * (animState === 'run' ? -2.6 : -1.6);
    torsoPitch = facing * (animState === 'run' ? 0.1 : 0.05);
    leftLegAngle = Math.sin(phase) * amp;
    rightLegAngle = -Math.sin(phase) * amp;
    leftKneeBend = Math.max(0, -Math.cos(phase)) * (animState === 'run' ? 0.55 : 0.3);
    rightKneeBend = Math.max(0, Math.cos(phase)) * (animState === 'run' ? 0.55 : 0.3);
    leftArmAngle = -Math.sin(phase) * amp * 0.85;
    rightArmAngle = Math.sin(phase) * amp * 0.85;
    leftElbowBend = -facing * 0.45;
    rightElbowBend = -facing * 0.45;
  } else if (animState === 'jump') {
    bobY = -1.6;
    torsoSquashX = 0.94;
    torsoSquashY = 1.06;
    leftLegAngle = 0.38;
    rightLegAngle = -0.46;
    leftKneeBend = 0.35;
    rightKneeBend = 0.55;
    leftArmAngle = -0.95;
    rightArmAngle = 0.72;
    leftElbowBend = -0.4;
    rightElbowBend = 0.4;
    headPitch -= facing * 0.06;
  } else if (animState === 'fall') {
    bobY = Math.sin(time * 18) * 0.7;
    torsoSquashX = 0.97;
    torsoSquashY = 1.03;
    leftLegAngle = -0.24;
    rightLegAngle = 0.36;
    leftKneeBend = 0.25;
    rightKneeBend = 0.25;
    leftArmAngle = -1.25 + Math.sin(time * 20) * 0.12;
    rightArmAngle = 1.25 - Math.sin(time * 20) * 0.12;
    headPitch += 0.08;
  } else if (animState === 'land') {
    const impact = landingImpact > 0 ? landingImpact : 1;
    bobY = 2.8 * impact;
    torsoSquashX = 1 + 0.12 * impact;
    torsoSquashY = 1 - 0.1 * impact;
    leftLegAngle = -0.36 * impact;
    rightLegAngle = 0.36 * impact;
    leftKneeBend = 0.45 * impact;
    rightKneeBend = 0.45 * impact;
    leftArmAngle = 0.65 * impact;
    rightArmAngle = -0.65 * impact;
    headOffsetY = 0.9 * impact;
  } else if (animState === 'slide') {
    bobY = 1.8;
    torsoPitch = -facing * 0.14;
    leftLegAngle = 0.55;
    rightLegAngle = -0.22;
    leftArmAngle = -0.65;
    rightArmAngle = 0.48;
    headPitch -= 0.12 * facing;
  } else if (animState === 'trapped') {
    bobY = Math.sin(time * 32) * 1.4;
    leftArmAngle = -1.45;
    rightArmAngle = 1.45;
    torsoSquashX = 1.06;
    torsoSquashY = 0.94;
  } else if (animState === 'victory') {
    const vStyle = victoryStyle ?? 'golden_celebration';
    const vt = victoryTime > 0 ? victoryTime : time;
    if (vStyle === 'character_dance') {
      // Rhythmic funny victory dance + alternating shoulder, knee & hip groove
      const beat = vt * 8.2;
      const bounce = Math.abs(Math.sin(beat));
      bobY = -bounce * 5.6;
      torsoPitch = Math.sin(beat * 0.5) * 0.16;
      torsoSquashX = 1 - bounce * 0.06;
      torsoSquashY = 1 + bounce * 0.07;
      leftLegAngle = Math.sin(beat) * 0.38;
      rightLegAngle = -Math.sin(beat) * 0.38;
      leftKneeBend = Math.max(0, -Math.cos(beat)) * 0.44;
      rightKneeBend = Math.max(0, Math.cos(beat)) * 0.44;
      leftArmAngle = -1.65 + Math.sin(beat) * 0.72;
      rightArmAngle = 1.65 + Math.sin(beat) * 0.72;
      leftElbowBend = -0.35 + Math.cos(beat) * 0.28;
      rightElbowBend = 0.35 - Math.cos(beat) * 0.28;
      headPitch = Math.sin(beat) * 0.16;
    } else if (vStyle === 'surprise_victory' && vt < 0.65) {
      // Startled surprise double-take hop before playful cheer
      const pop = Math.sin(Math.min(1, vt / 0.55) * Math.PI);
      bobY = -pop * 7.8;
      torsoSquashX = 0.91;
      torsoSquashY = 1.1;
      leftArmAngle = -1.58;
      rightArmAngle = 1.58;
      headPitch = -facing * 0.14;
    } else if (vStyle === 'funny_troll') {
      // Playful laughing & teasing hip-cocked celebratory chuckle
      const chuckle = Math.sin(vt * 13.5);
      bobY = Math.abs(Math.sin(vt * 5.5)) * -3.6 + chuckle * 0.65;
      torsoPitch = -facing * (0.08 + chuckle * 0.03);
      leftArmAngle = facing * 0.6;
      leftElbowBend = -facing * 1.1;
      rightArmAngle = -facing * (1.88 + Math.sin(vt * 8.5) * 0.34);
      rightElbowBend = facing * 0.42;
      headPitch = -facing * 0.12 + chuckle * 0.09;
    } else if (vStyle === 'royal_crimson') {
      // Confident Royal Crimson power pose + commanding hero salute
      const poise = Math.sin(vt * 4.2);
      bobY = -3.4 + poise * 1.4;
      torsoPitch = facing * 0.05;
      torsoSquashX = 1.03;
      torsoSquashY = 0.98;
      leftLegAngle = 0.16;
      rightLegAngle = -0.2;
      leftArmAngle = -facing * 0.5;
      leftElbowBend = facing * 0.85;
      rightArmAngle = -facing * (2.2 + Math.sin(vt * 6) * 0.12);
      rightElbowBend = -facing * 0.32;
      headPitch = -facing * 0.05;
    } else if (vStyle === 'perfect_celebration') {
      // High-energy excited jumping celebration for Zero-Death perfection
      const hopPhase = vt * 7.8;
      const airJump = Math.pow(Math.max(0, Math.sin(hopPhase)), 0.75);
      bobY = -airJump * 8.4;
      torsoSquashX = 1 - airJump * 0.08;
      torsoSquashY = 1 + airJump * 0.09;
      leftLegAngle = airJump * 0.34;
      rightLegAngle = -airJump * 0.38;
      leftKneeBend = airJump * 0.42;
      rightKneeBend = airJump * 0.42;
      leftArmAngle = -2.35 - Math.sin(vt * 11) * 0.22;
      rightArmAngle = 2.35 + Math.sin(vt * 11) * 0.22;
      leftElbowBend = -0.2;
      rightElbowBend = 0.2;
      headPitch = -facing * 0.08;
    } else if (vStyle === 'legendary_victory') {
      // Royal levitating golden triumph + heroic double fist pump
      const floatWave = Math.sin(vt * 4.8);
      bobY = -6.0 + floatWave * 2.4;
      torsoSquashX = 0.96;
      torsoSquashY = 1.04;
      leftLegAngle = 0.15;
      rightLegAngle = -0.19;
      leftArmAngle = -2.3 - Math.sin(vt * 7) * 0.16;
      rightArmAngle = 2.3 + Math.sin(vt * 7) * 0.16;
      leftElbowBend = -0.22;
      rightElbowBend = 0.22;
      headPitch = -facing * 0.06;
    } else {
      // Confident Golden Celebration / Cinematic Light jump cheer
      const jumpWave = Math.abs(Math.sin(vt * 6.8));
      bobY = jumpWave * -5.8;
      torsoSquashX = 1 - jumpWave * 0.05;
      torsoSquashY = 1 + jumpWave * 0.06;
      leftLegAngle = jumpWave * 0.26;
      rightLegAngle = -jumpWave * 0.26;
      leftArmAngle = -2.15 - Math.sin(vt * 10) * 0.2;
      rightArmAngle = 2.15 + Math.sin(vt * 10) * 0.2;
      leftElbowBend = -0.26;
      rightElbowBend = 0.26;
    }
  } else if (animState === 'troll_react') {
    const tNorm = clamp(reactTimer / 0.95, 0, 1);
    if (eyeMood === 'surprised') {
      // Surprised double-take hop + raised palms
      const shockHop = Math.sin(clamp(reactTimer / 0.5, 0, 1) * Math.PI) * 5.2;
      bobY = -shockHop;
      torsoSquashX = 0.92;
      torsoSquashY = 1.09;
      leftArmAngle = -1.55;
      rightArmAngle = 1.55;
      headPitch = -facing * 0.1 + Math.sin(reactTimer * 12) * 0.12;
    } else if (eyeMood === 'excited') {
      // High-energy jumping celebration + synchronized pump
      const hopWave = Math.abs(Math.sin(time * 8.4));
      bobY = -hopWave * 6.2;
      torsoSquashX = 1 - hopWave * 0.06;
      torsoSquashY = 1 + hopWave * 0.07;
      leftLegAngle = hopWave * 0.25;
      rightLegAngle = -hopWave * 0.25;
      leftArmAngle = -2.2 - Math.sin(time * 11) * 0.2;
      rightArmAngle = 2.2 + Math.sin(time * 11) * 0.2;
      headPitch = Math.sin(time * 7) * 0.11;
    } else {
      // Mischievous / teasing chuckle + expressive pointing gesture
      const laughJitter = Math.sin(time * 15.5) * 0.9;
      const bounce = Math.sin(tNorm * Math.PI * 2) * 3.0;
      bobY = -Math.abs(bounce) + laughJitter * 0.55;
      torsoPitch = -facing * 0.06 + Math.sin(tNorm * Math.PI * 2) * 0.07;
      leftArmAngle = facing * 0.52;
      leftElbowBend = -facing * 0.95;
      rightArmAngle = -facing * (1.76 + Math.sin(reactTimer * 18) * 0.36);
      rightElbowBend = facing * 0.42;
      headPitch = -facing * 0.1 + Math.sin(time * 13.5) * 0.09;
    }
  } else if (animState === 'run_camera') {
    // Full-body 3/4 frontal sprint toward the viewer with crisp knee lift & arm drive
    const phase = runCycle * 13.8;
    const stride = Math.sin(phase);
    const lift = Math.abs(stride);
    bobY = -lift * 3.6;
    torsoPitch = Math.cos(phase) * 0.085;
    torsoSquashX = 1 + (1 - lift) * 0.04;
    torsoSquashY = 1 - (1 - lift) * 0.04;
    leftLegAngle = stride * 0.56;
    rightLegAngle = -stride * 0.56;
    leftKneeBend = Math.max(0, -Math.cos(phase)) * 0.68;
    rightKneeBend = Math.max(0, Math.cos(phase)) * 0.68;
    leftArmAngle = -stride * 0.9;
    rightArmAngle = stride * 0.9;
    leftElbowBend = -facing * 0.72;
    rightElbowBend = -facing * 0.72;
    headPitch = Math.sin(phase) * 0.055;
  } else if (animState === 'slide_stop') {
    // Dramatic foreground arrival skid stop with flared balance arms
    const skidVib = Math.sin(time * 28) * 0.45;
    bobY = 3.1 + skidVib * 0.4;
    torsoPitch = -facing * 0.24;
    torsoSquashX = 1.11;
    torsoSquashY = 0.89;
    leftLegAngle = facing * 0.68;
    rightLegAngle = -facing * 0.42;
    leftKneeBend = 0.26;
    rightKneeBend = 0.65;
    leftArmAngle = -facing * 1.18;
    rightArmAngle = facing * 1.24;
    leftElbowBend = -facing * 0.35;
    rightElbowBend = facing * 0.35;
    headPitch = facing * 0.11;
  } else if (animState === 'point_logo') {
    // Confident pose pointing one gloved hand toward the revealed logo beside the character
    const pointDir = pointDirection ?? -1;
    const wave = Math.sin(time * 5.2);
    bobY = Math.sin(time * 3.6) * 1.15 - 0.6;
    torsoPitch = pointDir * 0.05;
    torsoSquashX = 1.02;
    torsoSquashY = 0.99;
    leftLegAngle = -0.14;
    rightLegAngle = 0.18;
    // Back arm rests playfully on hip; front arm points cleanly toward pointDir
    leftArmAngle = facing * 0.88;
    leftElbowBend = -facing * 1.28;
    rightArmAngle = pointDir * 1.56 - facing * 0.28 + wave * 0.065;
    rightElbowBend = -pointDir * 0.08;
    headPitch = -pointDir * 0.1 + Math.sin(time * 2.6) * 0.035;
  }

  // Energy pulse boosts chest & rim luminance
  if (pulse > 0.15) {
    bobY -= pulse * 1.2;
  }

  // Apply torso subtle squash & pitch wrapper
  ctx.save();
  ctx.scale(torsoSquashX, torsoSquashY);

  // Back Arm
  drawArticulatedArm(
    ctx,
    -facing * 6.4,
    -18.2 + bobY,
    -facing * 0.28 + leftArmAngle,
    leftElbowBend,
    '#1c1a2c',
    '#2e2c44',
    primaryGlow,
    pulse
  );

  // Articulated Legs with Armored Knee Guards & Glowing Cyber Boots
  drawArticulatedLeg(ctx, -4.1, -9.2 + bobY * 0.35, leftLegAngle, leftKneeBend, primaryGlow, facing);
  drawArticulatedLeg(ctx, 4.1, -9.2 + bobY * 0.35, rightLegAngle, rightKneeBend, primaryGlow, facing);

  // Torso Armor / Cyber Hoodie Jacket
  ctx.save();
  ctx.translate(0, -14 + bobY);
  ctx.rotate(torsoPitch);
  ctx.translate(0, 14 - bobY);

  const torsoGrad = ctx.createLinearGradient(-10, -22 + bobY, 10, -7 + bobY);
  torsoGrad.addColorStop(0, controlsReversed ? '#4c1d95' : '#2e2c45');
  torsoGrad.addColorStop(0.55, controlsReversed ? '#2e1065' : '#1b1a2b');
  torsoGrad.addColorStop(1, '#0d0d16');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-8.8, -8 + bobY);
  ctx.lineTo(-10.2, -20.2 + bobY);
  ctx.lineTo(10.2, -20.2 + bobY);
  ctx.lineTo(8.8, -8 + bobY);
  ctx.closePath();
  ctx.fill();

  // Crisp armor outline + metallic edge
  ctx.strokeStyle = pulse > 0.25 ? primaryGlow : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Subtle hoodie/armor fold lines
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5, -18.5 + bobY);
  ctx.lineTo(-3.5, -12 + bobY);
  ctx.moveTo(5, -18.5 + bobY);
  ctx.lineTo(3.5, -12 + bobY);
  ctx.stroke();

  // Metallic Shoulder Pauldrons
  for (const side of [-1, 1] as const) {
    const px = side * 8.4;
    const py = -19.5 + bobY;
    const pGrad = ctx.createLinearGradient(px - 3, py - 2, px + 3, py + 4);
    pGrad.addColorStop(0, '#a1a1aa');
    pGrad.addColorStop(0.5, '#3f3f4e');
    pGrad.addColorStop(1, '#181824');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(px - 3.2, py - 1.5, 6.4, 4.4, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Tiny crimson accent pip on pauldron
    ctx.fillStyle = primaryGlow;
    ctx.fillRect(px - 1.2, py + 0.5, 2.4, 1);
  }

  // Collar / Neck Guard
  ctx.fillStyle = '#141320';
  ctx.beginPath();
  ctx.roundRect(-6.5, -21.2 + bobY, 13, 3.2, 1.5);
  ctx.fill();
  ctx.fillStyle = primaryGlow;
  ctx.fillRect(-3.5, -20.2 + bobY, 7, 1.1);

  // Glowing Reactor Core Emblem on Chest (hex-framed)
  const coreX = facing * 2;
  const coreY = -14.2 + bobY;
  ctx.fillStyle = '#090910';
  ctx.beginPath();
  ctx.arc(coreX, coreY, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = primaryGlow;
  ctx.beginPath();
  ctx.arc(coreX, coreY, 2.1 + pulse * 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.65 + pulse * 0.35;
  ctx.beginPath();
  ctx.arc(coreX - 0.5, coreY - 0.5, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Metallic Utility Belt & Energy Buckle
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(-8.8, -10.6 + bobY, 17.6, 2.7);
  ctx.fillStyle = '#71717a';
  ctx.fillRect(-7.5, -10.3 + bobY, 2.5, 2);
  ctx.fillRect(5, -10.3 + bobY, 2.5, 2);
  ctx.fillStyle = primaryGlow;
  ctx.fillRect(facing * 1.8 - 2.2, -10.6 + bobY, 4.4, 2.7);

  ctx.restore(); // end torso pitch

  // Front Arm
  drawArticulatedArm(
    ctx,
    facing * 6.4,
    -18.2 + bobY,
    facing * 0.28 + rightArmAngle,
    rightElbowBend,
    '#2b2944',
    '#434066',
    primaryGlow,
    pulse
  );

  // 5. Futuristic Helmet / Hooded Mask + Visor + Eye Intelligence
  ctx.save();
  ctx.translate(0, -24.2 + bobY + headOffsetY);
  ctx.rotate(headPitch + torsoPitch * 0.5);

  // Mischievous cyber-crest / devil horn fin (layered metallic + glowing vein)
  ctx.fillStyle = '#1d1020';
  ctx.beginPath();
  ctx.moveTo(-facing * 2.5, -9.2);
  ctx.lineTo(-facing * 10, -16);
  ctx.lineTo(-facing * 0.5, -11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = primaryGlow;
  ctx.beginPath();
  ctx.moveTo(-facing * 3, -9.4);
  ctx.lineTo(-facing * 9.2, -15.1);
  ctx.lineTo(-facing * 1.4, -10.8);
  ctx.closePath();
  ctx.fill();

  // Secondary silver micro-fin on opposite side
  ctx.fillStyle = '#a1a1aa';
  ctx.beginPath();
  ctx.moveTo(facing * 4, -10);
  ctx.lineTo(facing * 7.2, -13.2);
  ctx.lineTo(facing * 5.8, -9.4);
  ctx.closePath();
  ctx.fill();

  // Hood / Helmet Shell with Metallic Gradient
  const headGrad = ctx.createLinearGradient(-10.5, -12, 10.5, 5);
  headGrad.addColorStop(0, controlsReversed ? '#5b21b6' : '#3a3856');
  headGrad.addColorStop(0.45, controlsReversed ? '#3b0764' : '#242338');
  headGrad.addColorStop(1, '#10101a');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.roundRect(-10.5, -11.4, 21, 16.4, [8.5, 8.5, 5.2, 5.2]);
  ctx.fill();

  // Crisp metallic silhouette rim highlight
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.45;
  ctx.stroke();

  // Top Helmet Specular Ridge
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6, -10.2);
  ctx.lineTo(6, -10.2);
  ctx.stroke();

  // Side Metallic Ear Pods + Glowing Vents (+ live listening wave when mic active)
  const earX = -facing * 11.2 - (facing > 0 ? 0 : 2.6);
  const earCenterX = earX + 1.4;
  const earCenterY = -3.4;
  ctx.fillStyle = '#27273a';
  ctx.strokeStyle = isListening ? '#22ff88' : '#a1a1aa';
  ctx.lineWidth = isListening ? 1.15 : 0.8;
  ctx.beginPath();
  ctx.roundRect(earX, -6.5, 2.8, 6.2, 1.2);
  ctx.fill();
  ctx.stroke();

  const listenPulse = isListening ? 0.55 + 0.45 * Math.sin(time * 8.2) : 0;
  ctx.fillStyle = isListening ? '#22ff88' : primaryGlow;
  ctx.fillRect(-facing * 10.5 - (facing > 0 ? 0 : 1.3), -4.5, 1.3, 2.4);

  if (isListening) {
    ctx.save();
    for (let w = 0; w < 2; w++) {
      const wavePhase = ((time * 1.9 + w * 0.5) % 1);
      const waveRadius = 3.2 + wavePhase * 5.2;
      const startAng = facing > 0 ? Math.PI * 0.68 : -Math.PI * 0.32;
      const endAng = facing > 0 ? Math.PI * 1.32 : Math.PI * 0.32;
      ctx.strokeStyle = '#22ff88';
      ctx.globalAlpha = (1 - wavePhase) * (0.45 + listenPulse * 0.45);
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(earCenterX, earCenterY, waveRadius, startAng, endAng);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dark Recessed Visor Slit + Bevel Frame
  ctx.fillStyle = '#06060b';
  ctx.beginPath();
  ctx.roundRect(-7.2 + facing * 2, -6.8, 13.6, 7.6, 3.2);
  ctx.fill();
  ctx.strokeStyle = pulse > 0.2 ? primaryGlow : 'rgba(228,228,231,0.34)';
  ctx.lineWidth = 0.95;
  ctx.stroke();

  // Subtle visor glass reflection diagonal
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4 + facing * 2, -6);
  ctx.lineTo(-1 + facing * 2, 0);
  ctx.stroke();

  // 6. Expressive Eye Intelligence
  const resolvedMood = resolveEyeMood({
    animState,
    eyeMood,
    controlsReversed,
    isSurprised,
    time,
    idlePersonality,
  });

  drawVisorEyes(ctx, {
    ex: facing * 2.5 + clamp(lookX, -1.25, 1.25),
    ey: -3 + clamp(lookY, -0.75, 0.75),
    mood: resolvedMood,
    time,
    primaryGlow,
    pulse,
    facing,
  });

  if (mouthOpen > 0.04) {
    drawSpeechMouth(ctx, {
      mx: facing * 2.2 + clamp(lookX * 0.4, -0.8, 0.8),
      my: 2.35,
      mouthOpen: clamp(mouthOpen, 0, 1),
      mood: resolvedMood,
      primaryGlow,
      facing,
    });
  }

  ctx.restore(); // end head
  ctx.restore(); // end squash wrapper
  ctx.restore(); // end body transform
}

function resolveEyeMood(opts: {
  animState: CharacterAnimState;
  eyeMood?: EyeMood;
  controlsReversed: boolean;
  isSurprised: boolean;
  time: number;
  idlePersonality: IdlePersonalityPose;
}): EyeMood {
  if (opts.eyeMood) return opts.eyeMood;
  if (opts.animState === 'defeat') return 'defeat';
  if (opts.animState === 'victory') return 'victory';
  if (opts.controlsReversed) return 'dizzy';
  if (opts.isSurprised || opts.animState === 'trapped' || opts.animState === 'fall') {
    return 'surprised';
  }
  if (opts.animState === 'troll_react' || opts.animState === 'point_logo') return 'mischievous';
  if (opts.animState === 'run_camera' || opts.animState === 'slide_stop') return 'excited';
  if (opts.animState === 'idle') {
    if (opts.idlePersonality === 'arms_crossed') return 'mischievous';
    if (opts.idlePersonality === 'look_around' || opts.idlePersonality === 'head_tilt') {
      return 'curious';
    }
    if (opts.idlePersonality === 'playful_wave' || opts.idlePersonality === 'salute') {
      return 'excited';
    }
    const cycle = opts.time % 8.5;
    if (cycle > 6.9 && cycle < 7.8) return 'mischievous';
  }
  return 'calm';
}

function drawVisorEyes(
  ctx: CanvasRenderingContext2D,
  opts: {
    ex: number;
    ey: number;
    mood: EyeMood;
    time: number;
    primaryGlow: string;
    pulse: number;
    facing: 1 | -1;
  }
): void {
  const { ex, ey, mood, time, primaryGlow, pulse, facing } = opts;

  // Natural periodic blink across lively idle/expressive moods
  const canBlink =
    mood === 'calm' ||
    mood === 'curious' ||
    mood === 'mischievous' ||
    mood === 'excited' ||
    mood === 'victory';
  const blinkCycle = time % 3.7;
  const blink =
    canBlink &&
    ((blinkCycle > 3.44 && blinkCycle < 3.56) || (Math.sin(time * 1.15) > 0.986));

  if (blink) {
    ctx.fillStyle = mood === 'victory' ? '#22ff88' : primaryGlow;
    ctx.fillRect(ex - 4.7, ey - 0.2, 3.6, 1.2);
    ctx.fillRect(ex + 1.1, ey - 0.2, 3.6, 1.2);
    return;
  }

  if (mood === 'surprised') {
    // Wide startled glowing visor orbs + inner core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.9, ey, 2.35, 0, Math.PI * 2);
    ctx.arc(ex + 2.9, ey, 2.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2e4c';
    ctx.beginPath();
    ctx.arc(ex - 2.9, ey, 0.95, 0, Math.PI * 2);
    ctx.arc(ex + 2.9, ey, 0.95, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (mood === 'victory') {
    // Happy curved visor arcs + subtle glint
    ctx.strokeStyle = '#22ff88';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex - 2.9, ey + 0.9, 2.2, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex + 2.9, ey + 0.9, 2.2, Math.PI, 0);
    ctx.stroke();
    return;
  }

  if (mood === 'dizzy') {
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(ex - 2.8, ey - 0.5, 2.15, 0, Math.PI * 2);
    ctx.arc(ex + 2.8, ey + 0.8, 1.55, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (mood === 'mischievous') {
    // Playful wink / cheeky smirk squint
    ctx.fillStyle = '#22ff88';
    ctx.fillRect(ex - 4.7, ey - 0.3, 3.6, 1.35);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.7, ey, 2.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff2e4c';
    ctx.beginPath();
    ctx.arc(ex + 2.7 + facing * 0.35, ey, 0.85, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (mood === 'excited') {
    // Energized glowing eyes with bright crimson/emerald surge
    ctx.fillStyle = pulse > 0.2 ? '#ff6b81' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ex - 5, ey - 1.9);
    ctx.lineTo(ex - 1.1, ey - 0.6);
    ctx.lineTo(ex - 1.4, ey + 2.1);
    ctx.lineTo(ex - 4.8, ey + 1.7);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ex + 1.1, ey - 0.6);
    ctx.lineTo(ex + 5, ey - 1.9);
    ctx.lineTo(ex + 4.8, ey + 1.7);
    ctx.lineTo(ex + 1.4, ey + 2.1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex - 3.8, ey - 0.5, 1.5, 1.5);
    ctx.fillRect(ex + 2.3, ey - 0.5, 1.5, 1.5);
    return;
  }

  if (mood === 'curious') {
    // Rounded expressive visor eyes with shifting scan pupil
    ctx.fillStyle = '#f4f4f5';
    ctx.beginPath();
    ctx.roundRect(ex - 4.9, ey - 1.6, 3.7, 3.3, 1.2);
    ctx.roundRect(ex + 1.2, ey - 1.6, 3.7, 3.3, 1.2);
    ctx.fill();

    ctx.fillStyle = '#ff2e4c';
    ctx.beginPath();
    ctx.arc(ex - 3 + facing * 0.45, ey, 0.95, 0, Math.PI * 2);
    ctx.arc(ex + 3 + facing * 0.45, ey, 0.95, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Default 'calm': Sharp mischievous slanted glowing eyes + subtle core tint
  ctx.fillStyle = pulse > 0.25 ? '#ffe4e6' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(ex - 4.9, ey - 1.55);
  ctx.lineTo(ex - 1.1, ey - 0.5);
  ctx.lineTo(ex - 1.35, ey + 1.85);
  ctx.lineTo(ex - 4.65, ey + 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(ex + 1.1, ey - 0.5);
  ctx.lineTo(ex + 4.9, ey - 1.55);
  ctx.lineTo(ex + 4.65, ey + 1.5);
  ctx.lineTo(ex + 1.35, ey + 1.85);
  ctx.closePath();
  ctx.fill();

  // Subtle crimson/purple LED sheen dot inside each eye
  ctx.fillStyle = primaryGlow;
  ctx.globalAlpha = 0.55 + pulse * 0.45;
  ctx.fillRect(ex - 3.3, ey - 0.1, 1.1, 1.1);
  ctx.fillRect(ex + 2.2, ey - 0.1, 1.1, 1.1);
  ctx.globalAlpha = 1;
}

function drawSpeechMouth(
  ctx: CanvasRenderingContext2D,
  opts: {
    mx: number;
    my: number;
    mouthOpen: number;
    mood: EyeMood;
    primaryGlow: string;
    facing: 1 | -1;
  }
): void {
  const { mx, my, mouthOpen, mood, primaryGlow, facing } = opts;
  const openH = 0.7 + mouthOpen * 2.45;
  const mouthW =
    mood === 'surprised'
      ? 2.8 + mouthOpen * 1.1
      : mood === 'excited' || mood === 'victory'
        ? 4.8 + mouthOpen * 1.6
        : 4.1 + mouthOpen * 1.3;

  ctx.save();
  // Dark recessed mouth cavity on lower faceplate
  ctx.fillStyle = '#07070c';
  ctx.strokeStyle = primaryGlow;
  ctx.lineWidth = 0.7;

  if (mood === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(mx, my + 0.2, mouthW * 0.52, openH * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const smirkSkew = mood === 'mischievous' ? facing * 0.45 : 0;
    ctx.beginPath();
    ctx.moveTo(mx - mouthW / 2, my - smirkSkew * 0.4);
    ctx.quadraticCurveTo(mx, my + openH * 1.4, mx + mouthW / 2, my + smirkSkew * 0.4);
    ctx.quadraticCurveTo(mx, my - openH * 0.35, mx - mouthW / 2, my - smirkSkew * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing inner vocalizer pulse line
    ctx.fillStyle = mood === 'victory' ? '#22ff88' : '#fda4af';
    ctx.globalAlpha = 0.45 + mouthOpen * 0.5;
    ctx.fillRect(mx - mouthW * 0.28, my + openH * 0.12, mouthW * 0.56, Math.max(0.65, openH * 0.35));
  }
  ctx.restore();
}

function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  angle: number,
  kneeBend: number,
  glowColor: string,
  facing: 1 | -1
): void {
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(angle);

  // Upper thigh
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 4.2);
  ctx.stroke();

  // Knee joint + bend
  ctx.translate(0, 4.2);
  ctx.rotate(facing * kneeBend);

  // Metallic knee pad
  ctx.fillStyle = '#3f3f4e';
  ctx.beginPath();
  ctx.roundRect(-2, -1.2, 4, 2.4, 0.8);
  ctx.fill();

  // Lower shin
  ctx.strokeStyle = '#a1a1aa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 3.4);
  ctx.stroke();

  // Armored cyber boot + silver toe trim + glowing sole
  ctx.fillStyle = '#181824';
  ctx.beginPath();
  ctx.roundRect(-2.6, 2.2, 5.8, 3.6, [1, 1.5, 1, 1]);
  ctx.fill();
  ctx.fillStyle = '#a1a1aa';
  ctx.fillRect(-2.4, 2.3, 5.2, 0.9);
  ctx.fillStyle = glowColor;
  ctx.fillRect(-2.6, 5.0, 5.8, 1.25);
  ctx.restore();
}

function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  shoulderAngle: number,
  elbowBend: number,
  upperColor: string,
  forearmColor: string,
  gloveColor: string,
  pulse: number
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(shoulderAngle);

  // Upper arm
  ctx.strokeStyle = upperColor;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 4.4);
  ctx.stroke();

  // Forearm + elbow bend
  ctx.translate(0, 4.4);
  ctx.rotate(elbowBend);
  ctx.strokeStyle = forearmColor;
  ctx.lineWidth = 2.9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 4.2);
  ctx.stroke();

  // Armored Cyber Glove + Pulse Trim
  ctx.fillStyle = '#181826';
  ctx.beginPath();
  ctx.arc(0, 4.4, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = gloveColor;
  ctx.beginPath();
  ctx.arc(0, 4.4, 1.55 + pulse * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
