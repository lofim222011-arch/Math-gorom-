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
  | 'troll_react';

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
  } = p;

  // 1. Funny Defeat Reaction (spin + dizzy stars + comic soul pop)
  if (animState === 'defeat') {
    const hopY = Math.sin(Math.min(1, deathTimer * 2.5) * Math.PI) * 34;
    const spin = deathTimer * 10;
    const alpha = Math.max(0, 1 - Math.max(0, deathTimer - 0.45) * 2.2);

    ctx.save();
    ctx.translate(x, y - 18 - hopY);
    ctx.globalAlpha = alpha;

    // Dizzy orbiting stars
    for (let s = 0; s < 3; s++) {
      const a = time * 8 + (s * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 18;
      const sy = -18 + Math.sin(a) * 5;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(spin);
    // Compact curled mascot shell
    ctx.fillStyle = '#181626';
    ctx.strokeStyle = '#ff2e4c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 7);
    ctx.fill();
    ctx.stroke();

    // X_X Visor eyes
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 2;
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
    ctx.restore();
    return;
  }

  // 2. Multi-segment Physics Scarf / Energy Cape (world coordinates)
  if (scarfPoints && scarfPoints.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scarfCol = controlsReversed
      ? '#a855f7'
      : animState === 'victory'
        ? '#22ff88'
        : '#ff2e4c';

    // Outer glow
    if (allowBloom) {
      ctx.strokeStyle = scarfCol;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y);
      for (let i = 1; i < scarfPoints.length; i++) {
        ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y);
      }
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.strokeStyle = scarfCol;
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(scarfPoints[0].x, scarfPoints[0].y);
    for (let i = 1; i < scarfPoints.length; i++) {
      ctx.lineTo(scarfPoints[i].x, scarfPoints[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Articulated Body Transform
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY * gravityScale);
  ctx.rotate(leanAngle);

  const primaryGlow = controlsReversed
    ? '#a855f7'
    : animState === 'victory'
      ? '#22ff88'
      : '#ff2e4c';

  // Soft Bloom Aura behind Mascot for clear separation
  if (allowBloom) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, -17, 2, 0, -17, 24);
    aura.addColorStop(
      0,
      controlsReversed
        ? 'rgba(168, 85, 247, 0.28)'
        : animState === 'victory'
          ? 'rgba(34, 255, 136, 0.25)'
          : 'rgba(255, 46, 76, 0.22)'
    );
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -17, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pose computation based on Animation State
  const breath = Math.sin(time * 3.6);
  let bobY = 0;
  let leftLegAngle = 0;
  let rightLegAngle = 0;
  let leftArmAngle = 0;
  let rightArmAngle = 0;
  let headPitch = headTilt;

  if (animState === 'idle') {
    bobY = breath * 1.3;
    leftArmAngle = 0.14 + breath * 0.05;
    rightArmAngle = -0.14 - breath * 0.05;
    headPitch += Math.sin(time * 1.4) * 0.05;
  } else if (animState === 'walk' || animState === 'run') {
    const speedFactor = animState === 'run' ? 16 : 10;
    const amp = animState === 'run' ? 0.65 : 0.38;
    const phase = runCycle * speedFactor;
    bobY = Math.abs(Math.sin(phase)) * -2.2;
    leftLegAngle = Math.sin(phase) * amp;
    rightLegAngle = -Math.sin(phase) * amp;
    leftArmAngle = -Math.sin(phase) * amp * 0.8;
    rightArmAngle = Math.sin(phase) * amp * 0.8;
  } else if (animState === 'jump') {
    bobY = -1.5;
    leftLegAngle = 0.35;
    rightLegAngle = -0.45;
    leftArmAngle = -0.9;
    rightArmAngle = 0.65;
  } else if (animState === 'fall') {
    bobY = Math.sin(time * 18) * 0.7;
    leftLegAngle = -0.25;
    rightLegAngle = 0.35;
    leftArmAngle = -1.15;
    rightArmAngle = 1.15;
    headPitch += 0.08;
  } else if (animState === 'land') {
    bobY = 2.5;
    leftLegAngle = -0.35;
    rightLegAngle = 0.35;
    leftArmAngle = 0.55;
    rightArmAngle = -0.55;
  } else if (animState === 'slide') {
    bobY = 1.8;
    leftLegAngle = 0.52;
    rightLegAngle = -0.2;
    leftArmAngle = -0.6;
    rightArmAngle = 0.45;
    headPitch -= 0.12 * facing;
  } else if (animState === 'trapped') {
    bobY = Math.sin(time * 32) * 1.4;
    leftArmAngle = -1.4;
    rightArmAngle = 1.4;
  } else if (animState === 'victory') {
    bobY = Math.abs(Math.sin(time * 7)) * -4;
    leftArmAngle = -2.1;
    rightArmAngle = 2.1;
  } else if (animState === 'troll_react') {
    const bounce = Math.sin(reactTimer * Math.PI * 2) * 3;
    bobY = -Math.abs(bounce);
    leftArmAngle = -0.7;
    rightArmAngle = 1.35;
    headPitch = Math.sin(reactTimer * 12) * 0.16;
  }

  // Back Arm
  drawLimb(ctx, -facing * 6, -18 + bobY, -facing * 0.3 + leftArmAngle, 8.5, '#1e1c2e', primaryGlow);

  // Articulated Legs & Glowing Armored Boots
  drawLeg(ctx, -4, -9 + bobY * 0.4, leftLegAngle, primaryGlow);
  drawLeg(ctx, 4, -9 + bobY * 0.4, rightLegAngle, primaryGlow);

  // Torso Armor / Cyber Hoodie Jacket
  const torsoGrad = ctx.createLinearGradient(-9, -22 + bobY, 9, -7 + bobY);
  torsoGrad.addColorStop(0, controlsReversed ? '#3b1764' : '#252438');
  torsoGrad.addColorStop(1, '#101018');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-8.5, -8 + bobY);
  ctx.lineTo(-9.5, -20 + bobY);
  ctx.lineTo(9.5, -20 + bobY);
  ctx.lineTo(8.5, -8 + bobY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing Reactor Core Emblem on Chest
  ctx.fillStyle = primaryGlow;
  ctx.beginPath();
  ctx.arc(facing * 2, -14 + bobY, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Utility Belt Accent
  ctx.fillStyle = '#0a0a10';
  ctx.fillRect(-8.5, -10.5 + bobY, 17, 2.5);
  ctx.fillStyle = primaryGlow;
  ctx.fillRect(facing * 2 - 2, -10.5 + bobY, 4, 2.5);

  // Front Arm
  drawLimb(ctx, facing * 6, -18 + bobY, facing * 0.3 + rightArmAngle, 8.5, '#2b2942', primaryGlow);

  // Head / Futuristic Hooded Mask with Antenna/Horn Crest
  ctx.save();
  ctx.translate(0, -24 + bobY);
  ctx.rotate(headPitch);

  // Mischievous hood horn / cyber-crest
  ctx.fillStyle = primaryGlow;
  ctx.beginPath();
  ctx.moveTo(-facing * 3, -9);
  ctx.lineTo(-facing * 9, -15);
  ctx.lineTo(-facing * 1, -11);
  ctx.closePath();
  ctx.fill();

  // Hood silhouette
  const headGrad = ctx.createLinearGradient(-10, -11, 10, 4);
  headGrad.addColorStop(0, controlsReversed ? '#4c1d95' : '#2c2b42');
  headGrad.addColorStop(1, '#13131d');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -11, 20, 16, [8, 8, 5, 5]);
  ctx.fill();

  // Crisp silhouette rim highlight
  ctx.strokeStyle = controlsReversed ? '#e879f9' : '#e4e4e7';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Dark Recessed Visor Slit
  ctx.fillStyle = '#07070c';
  ctx.beginPath();
  ctx.roundRect(-7 + facing * 2, -6.5, 13, 7, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Expressive Glowing LED Visor Eyes
  const ex = facing * 2.5;
  const ey = -3;
  const blink = animState === 'idle' && Math.sin(time * 1.9) > 0.96;

  ctx.fillStyle = animState === 'victory' ? '#22ff88' : controlsReversed ? '#e879f9' : '#ff3b5c';
  if (blink) {
    ctx.fillRect(ex - 4.5, ey, 3.5, 1.2);
    ctx.fillRect(ex + 1, ey, 3.5, 1.2);
  } else if (animState === 'trapped' || animState === 'fall') {
    // Wide startled eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.8, ey, 2.3, 0, Math.PI * 2);
    ctx.arc(ex + 2.8, ey, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (animState === 'victory') {
    // Happy curved visor arcs
    ctx.strokeStyle = '#22ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex - 2.8, ey + 0.8, 2.2, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex + 2.8, ey + 0.8, 2.2, Math.PI, 0);
    ctx.stroke();
  } else if (controlsReversed) {
    // Mismatched dizzy eyes
    ctx.beginPath();
    ctx.arc(ex - 2.8, ey - 0.5, 2.1, 0, Math.PI * 2);
    ctx.arc(ex + 2.8, ey + 0.8, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (animState === 'troll_react') {
    // Cheeky wink!
    ctx.fillRect(ex - 4.5, ey - 0.5, 3.4, 1.3);
    ctx.beginPath();
    ctx.arc(ex + 2.6, ey, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sharp mischievous slanted glowing eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ex - 4.8, ey - 1.5);
    ctx.lineTo(ex - 1.2, ey - 0.5);
    ctx.lineTo(ex - 1.4, ey + 1.8);
    ctx.lineTo(ex - 4.6, ey + 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ex + 1.2, ey - 0.5);
    ctx.lineTo(ex + 4.8, ey - 1.5);
    ctx.lineTo(ex + 4.6, ey + 1.5);
    ctx.lineTo(ex + 1.4, ey + 1.8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore(); // end head
  ctx.restore(); // end body
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  angle: number,
  glowColor: string
): void {
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(angle);
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 7.5);
  ctx.stroke();

  // Boot + glowing sole
  ctx.fillStyle = '#181824';
  ctx.fillRect(-2.5, 6, 5.5, 3.5);
  ctx.fillStyle = glowColor;
  ctx.fillRect(-2.5, 8.8, 5.5, 1.2);
  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  angle: number,
  len: number,
  color: string,
  gloveColor: string
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, len);
  ctx.stroke();

  ctx.fillStyle = gloveColor;
  ctx.beginPath();
  ctx.arc(0, len, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
