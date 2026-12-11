import { drawMascotCharacter, type CharacterAnimState } from './character';
import type { WorldTheme } from './themes';
import { HUNTER_CONFIGS } from './undergroundHunter';
import type {
  OpticalIllusionFrameSnapshot,
  PlatformVisualTransform,
} from './opticalIllusions';
import type {
  PlatformPhysicsRuntime,
  RuntimePhysicsObject,
} from './physicsPranks';
import type {
  EvolvedPlatformState,
  TrapEvolutionSnapshot,
} from './trapEvolution';
import type {
  CheckpointDef,
  DoorDef,
  GraphicsSettings,
  GravityZoneDef,
  HazardDef,
  PlatformDef,
  SpikeDirection,
  TrapBrainState,
  TrollButtonDef,
  UndergroundHunterState,
  VictoryAnimationStyle,
} from './types';
import { VICTORY_STYLE_META } from './victorySystem';

export const VIEWPORT_WIDTH = 960;
export const VIEWPORT_HEIGHT = 540;

export interface RenderPlatform extends PlatformDef {
  origX: number;
  origY: number;
  vx: number;
  vy: number;
  crumbling: boolean;
  broken: boolean;
  revealed: boolean;
  falling: boolean;
  active: boolean;
  revealFlash: number;
  shimmerAlpha: number;
  isPhasedOut?: boolean;
  phaseFraction?: number;
  teleportFlash?: number;
  aiState?: TrapBrainState;
  physics?: PlatformPhysicsRuntime;
  evo?: EvolvedPlatformState;
}

export interface RenderHazard extends HazardDef {
  popped: boolean;
  popProgress: number;
  activated: boolean;
  revealFlash: number;
  vx?: number;
  enableTracking?: boolean;
  hunterState?: UndergroundHunterState;
  attacked?: boolean;
  attackTimer?: number;
  facingDir?: number;
  runCycle?: number;
  aiState?: TrapBrainState;
}

export interface RenderDoor extends DoorDef {
  isOpen: boolean;
}

export interface RenderCheckpoint extends CheckpointDef {
  triggered: boolean;
}

export interface RenderButton extends TrollButtonDef {
  pressed: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: 'spark' | 'smoke' | 'debris' | 'ember' | 'confetti' | 'star';
  rot?: number;
  vrot?: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingTag {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderPlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  scaleX: number;
  scaleY: number;
  gravityScale: number;
  controlsReversed: boolean;
  runCycle: number;
  frozenForDeath: boolean;
  deathAnimTimer: number;
  scarfPoints: Array<{ x: number; y: number }>;
  trail: Array<{ x: number; y: number }>;
  isSurprised: boolean;
  animState: CharacterAnimState;
  victoryStyle?: VictoryAnimationStyle;
  victoryTime?: number;
  worldScale?: number;
  morphTelegraph?: boolean;
  morphPulsePhase?: number;
}

export interface RenderVictoryFx {
  active: boolean;
  style: VictoryAnimationStyle;
  timer: number;
  flashAlpha: number;
  focusX: number;
  focusY: number;
}

export interface RenderFrameState {
  time: number;
  theme: WorldTheme;
  graphics: GraphicsSettings;
  worldWidth: number;
  worldHeight: number;
  camX: number;
  camY: number;
  cameraZoom: number;
  shakeX: number;
  shakeY: number;
  chromaticTimer: number;
  levelTransitionAlpha: number;
  envWindX?: number;
  envEventTint?: string;
  victoryFx?: RenderVictoryFx;
  player: RenderPlayerState;
  platforms: RenderPlatform[];
  hazards: RenderHazard[];
  doors: RenderDoor[];
  checkpoints: RenderCheckpoint[];
  gravityZones: GravityZoneDef[];
  buttons: RenderButton[];
  idleAnvil: { x: number; y: number; active: boolean } | null;
  physicsObjects?: RuntimePhysicsObject[];
  illusions?: OpticalIllusionFrameSnapshot;
  trapEvolution?: TrapEvolutionSnapshot;
  particles: Particle[];
  shockwaves: Shockwave[];
  floatingTags: FloatingTag[];
  bgMotes: Array<{ x: number; y: number; r: number; a: number }>;
}

interface CachedThemeGradients {
  themeId: string;
  skyGrad: CanvasGradient;
  abyssGrad: CanvasGradient;
  vignetteGrad: CanvasGradient;
}

const themeGradientCache = new WeakMap<CanvasRenderingContext2D, CachedThemeGradients>();

function getThemeGradients(ctx: CanvasRenderingContext2D, theme: WorldTheme): CachedThemeGradients {
  const existing = themeGradientCache.get(ctx);
  if (existing && existing.themeId === theme.id) {
    return existing;
  }

  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.55, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyBottom);

  const abyssGrad = ctx.createLinearGradient(0, VIEWPORT_HEIGHT - 120, 0, VIEWPORT_HEIGHT);
  abyssGrad.addColorStop(0, 'rgba(0,0,0,0)');
  abyssGrad.addColorStop(1, theme.abyssGlow);

  const vignetteGrad = ctx.createRadialGradient(
    VIEWPORT_WIDTH / 2,
    VIEWPORT_HEIGHT / 2,
    VIEWPORT_HEIGHT * 0.35,
    VIEWPORT_WIDTH / 2,
    VIEWPORT_HEIGHT / 2,
    VIEWPORT_WIDTH * 0.68
  );
  vignetteGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vignetteGrad.addColorStop(1, 'rgba(3,3,7,0.46)');

  const cached: CachedThemeGradients = {
    themeId: theme.id,
    skyGrad,
    abyssGrad,
    vignetteGrad,
  };
  themeGradientCache.set(ctx, cached);
  return cached;
}

function isInView(
  x: number,
  y: number,
  w: number,
  h: number,
  camX: number,
  camY: number,
  pad = 180
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    !Number.isFinite(camX) ||
    !Number.isFinite(camY)
  ) {
    return false;
  }
  return (
    x + w >= camX - pad &&
    x <= camX + VIEWPORT_WIDTH + pad &&
    y + h >= camY - pad &&
    y <= camY + VIEWPORT_HEIGHT + pad
  );
}

export function renderGameFrame(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
  const { theme, graphics, time } = state;
  const camX = Number.isFinite(state.camX) ? state.camX : 0;
  const camY = Number.isFinite(state.camY) ? state.camY : 0;
  const cameraZoom =
    Number.isFinite(state.cameraZoom) && state.cameraZoom > 0.35 && state.cameraZoom < 2.5
      ? state.cameraZoom
      : 1;
  const shakeX = Number.isFinite(state.shakeX) ? state.shakeX : 0;
  const shakeY = Number.isFinite(state.shakeY) ? state.shakeY : 0;
  const zoomPadScale = 1 / Math.max(0.5, cameraZoom);

  const allowBloom = graphics.bloom && !graphics.performanceMode;
  const highDetail = graphics.backgroundDetail !== 'low' && !graphics.performanceMode;
  const cachedGrads = getThemeGradients(ctx, theme);

  ctx.save();
  try {
    // 1. Deep Atmospheric Sky Gradient (cached per theme to eliminate per-frame GC churn)
    ctx.fillStyle = cachedGrads.skyGrad;
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    // 2. Far Parallax Architecture (15 World Styles)
    if (graphics.backgroundDetail !== 'low') {
      drawFarParallax(ctx, state, camX * 0.16, camY * 0.08);
    }

    // 3. Volumetric Light Shafts (diagonal god-rays)
    if (highDetail || graphics.preset === 'medium') {
      drawVolumetricBeams(ctx, state, camX * 0.22);
    }

    // 4. Mid Parallax Machinery & World Props
    if (highDetail) {
      drawMidParallaxMachinery(ctx, state, camX * 0.36, camY * 0.16);
    }

    // 5. Weather & Ambient Dust / Embers / Snow / Rain / Glitch Bits
    drawWeatherLayer(ctx, state);

    // 5.5 Background Vection Motion Illusion Stripes (moving_background)
    if (state.illusions && Math.abs(state.illusions.bgVectionVx) > 1 && graphics.motionEffects) {
      drawMovingBackgroundVection(ctx, time, state.illusions.bgVectionVx, theme);
    }

    // 6. World Camera Transform (Scrolling + Zoom + Perspective Rotation + Shake)
    ctx.save();
    try {
      const worldRot = state.illusions?.worldRotationRad ?? 0;
      if (Math.abs(worldRot) > 0.0005) {
        ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
        ctx.rotate(worldRot);
        ctx.translate(-VIEWPORT_WIDTH / 2, -VIEWPORT_HEIGHT / 2);
      }

      if (Math.abs(cameraZoom - 1) > 0.002) {
        const safePx = Number.isFinite(state.player.x) ? state.player.x : camX + VIEWPORT_WIDTH * 0.4;
        const safePy = Number.isFinite(state.player.y) ? state.player.y : camY + VIEWPORT_HEIGHT * 0.5;
        const focusScreenX = Math.max(
          180,
          Math.min(VIEWPORT_WIDTH - 180, safePx + state.player.w / 2 - camX)
        );
        const focusScreenY = Math.max(
          120,
          Math.min(VIEWPORT_HEIGHT - 120, safePy + state.player.h / 2 - camY)
        );
        ctx.translate(focusScreenX + shakeX, focusScreenY + shakeY);
        ctx.scale(cameraZoom, cameraZoom);
        ctx.translate(-focusScreenX - camX, -focusScreenY - camY);
      } else {
        ctx.translate(-camX + shakeX, -camY + shakeY);
      }

      // 7. Gravity Zones (culled, supporting low/high/illusion/invert variants)
      for (const gz of state.gravityZones) {
        if (!isInView(gz.x, gz.y, gz.w, gz.h, camX, camY, 120 * zoomPadScale)) continue;
        drawGravityZone(ctx, gz, time, graphics.motionEffects);
      }

      // 7.5 Perspective Illusion Connecting Beams (visual-only optical bridges)
      if (state.illusions && state.illusions.perspectiveBridges.length > 0) {
        for (const br of state.illusions.perspectiveBridges) {
          const minX = Math.min(br.x1, br.x2);
          const maxX = Math.max(br.x1, br.x2);
          if (!isInView(minX, Math.min(br.y1, br.y2) - 20, maxX - minX, 60, camX, camY, 140)) continue;
          ctx.save();
          ctx.strokeStyle = br.color;
          ctx.lineWidth = 6;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(br.x1, br.y1);
          ctx.lineTo(br.x2, br.y2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

  // 8. Moving Rails & Rotating Orbit Hubs
  for (const plat of state.platforms) {
    if (plat.broken) continue;
    if (plat.kind === 'moving' && plat.active) {
      const minX = Math.min(plat.origX, plat.origX + (plat.dx ?? 0));
      const minY = Math.min(plat.origY, plat.origY + (plat.dy ?? 0));
      const spanW = Math.abs(plat.dx ?? 0) + plat.w;
      const spanH = Math.abs(plat.dy ?? 0) + plat.h;
      if (!isInView(minX, minY, spanW, spanH, camX, camY, 80)) continue;

      const endX = plat.origX + (plat.dx ?? 0) + plat.w / 2;
      const endY = plat.origY + (plat.dy ?? 0) + plat.h / 2;
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(plat.origX + plat.w / 2, plat.origY + plat.h / 2);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (plat.kind === 'rotating' && plat.active) {
      const px = plat.pivotX ?? plat.origX;
      const py = plat.pivotY ?? plat.origY;
      const rx = plat.orbitRadiusX ?? 75;
      const ry = plat.orbitRadiusY ?? 55;
      if (!isInView(px - rx, py - ry, rx * 2, ry * 2, camX, camY, 100)) continue;

      // Orbit ring & spoke arm
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(plat.x + plat.w / 2, plat.y + plat.h / 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.primaryAccent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

      // 9. Soft Platform Cast Shadows (2.5D depth + false_shadow / shadow_movement illusion offsets)
      if (graphics.shadowQuality !== 'off') {
        const globalSweep = state.illusions?.shadowSweepGlobalX ?? 0;
        for (const plat of state.platforms) {
          if (plat.broken || plat.isPhasedOut) continue;
          if (plat.kind === 'invisible_block' && !plat.revealed) continue;
          if (plat.kind === 'invisible_safe' && !plat.revealed) continue;
          if (!isInView(plat.x, plat.y, plat.w, plat.h, camX, camY, 160 * zoomPadScale)) continue;
          const tr = state.illusions?.platformTransforms.get(plat.id);
          const shOffX = (tr?.shadowOffsetX ?? 6) + globalSweep * 0.45;
          const shOffY = tr?.shadowOffsetY ?? 0;
          const shadowDepth = graphics.shadowQuality === 'full' ? 28 : 16;
          const sy = plat.y + plat.h + shOffY;
          const sGrad = ctx.createLinearGradient(0, sy, 0, sy + shadowDepth);
          sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
          sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = sGrad;
          ctx.fillRect(plat.x + shOffX, sy, plat.w - 4, shadowDepth);
        }
      }

      // 9.5 Duplicate Ghost Platforms (visual-only optical decoys, zero collision)
      if (state.illusions && state.illusions.duplicateGhosts.length > 0) {
        for (const g of state.illusions.duplicateGhosts) {
          if (!isInView(g.x, g.y, g.w, g.h, camX, camY, 140)) continue;
          drawDuplicateGhostPlatform(ctx, g.x, g.y, g.w, g.h, theme, time + g.phaseOffset);
        }
      }

      // 10. 2.5D Platforms with Bevels, Cracks, Phasing, Physics Deform & Optical Illusion Visuals
      for (const plat of state.platforms) {
        if (plat.broken) continue;
        if (!isInView(plat.x, plat.y, plat.w, plat.h, camX, camY, 200 * zoomPadScale)) continue;
        const tr = state.illusions?.platformTransforms.get(plat.id);
        draw25DPlatform(ctx, plat, theme, time, tr);
      }

      // 11. Checkpoints (culled)
      for (const cp of state.checkpoints) {
        if (!isInView(cp.x - 20, cp.y - 60, 40, 60, camX, camY, 120 * zoomPadScale)) continue;
        drawCheckpoint(ctx, cp, time, allowBloom);
      }

      // 12. Troll Buttons & Switches (culled)
      for (const btn of state.buttons) {
        if (!isInView(btn.x, btn.y, btn.w, btn.h, camX, camY, 120 * zoomPadScale)) continue;
        drawButton(ctx, btn, allowBloom);
      }

      // 12.5 False Decorative Exit Decoy (false_exit_visual — strictly non-lethal visual illusion)
      if (state.illusions && state.illusions.falseExits.length > 0) {
        for (const fe of state.illusions.falseExits) {
          if (fe.dissolveAlpha <= 0.02) continue;
          if (!isInView(fe.x, fe.y, fe.w, fe.h, camX, camY, 120)) continue;
          drawFalseVisualExit(ctx, fe, time);
        }
      }

      // 13. 2.5D Portal Exit Doors (culled)
      for (const door of state.doors) {
        if (!isInView(door.x, door.y, door.w, door.h, camX, camY, 160 * zoomPadScale)) continue;
        drawPortalDoor(ctx, door, state.player, time, allowBloom);
      }

      // 14. 2.5D Faceted Spikes & Boss Sweeper (culled)
      for (const h of state.hazards) {
        if (!isInView(h.x, h.y, h.w, h.h, camX, camY, 160 * zoomPadScale)) continue;
        drawHazard(ctx, h, time, allowBloom);
      }

      // 14.5 Dynamic Environmental Physics Objects (Rolling Boulders, Bouncy Orbs, Ricochet Crates)
      if (state.physicsObjects && state.physicsObjects.length > 0) {
        for (const obj of state.physicsObjects) {
          if (!isInView(obj.x - obj.radius, obj.y - obj.radius, obj.radius * 2, obj.radius * 2, camX, camY, 120)) {
            continue;
          }
          drawPhysicsObject(ctx, obj, allowBloom);
        }
      }

      // 14.8 Extreme Trap Evolution World Nodes (Clone Decoys, Teleport Pads, Gravity Switch, Fake Exits, Shadow Trap)
      if (state.trapEvolution) {
        drawTrapEvolutionLayer(ctx, state.trapEvolution, camX, camY, zoomPadScale, time, allowBloom);
      }

  // 15. Idle Anvil Trap
  if (state.idleAnvil?.active) {
    drawIdleAnvil(ctx, state.idleAnvil.x, state.idleAnvil.y);
  }

  // 16. Motion Trail
  if (graphics.motionEffects && !state.player.frozenForDeath) {
    for (let i = 0; i < state.player.trail.length; i++) {
      const pt = state.player.trail[i];
      const frac = (i + 1) / state.player.trail.length;
      ctx.fillStyle = state.player.controlsReversed
        ? `rgba(168, 85, 247, ${frac * 0.25})`
        : `rgba(255, 46, 76, ${frac * 0.22})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, frac * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 17.5 Dynamic Victory Aura, Golden Light Burst, Floating Dust & Volumetric Rays
  if (state.victoryFx?.active) {
    const vMeta = VICTORY_STYLE_META[state.victoryFx.style];
    const vt = state.victoryFx.timer;
    const fx = state.victoryFx.focusX;
    const fy = state.victoryFx.focusY;
    ctx.save();
    if (allowBloom) ctx.globalCompositeOperation = 'lighter';
    const burstR = 112 + Math.sin(vt * 5.2) * 14;
    const aura = ctx.createRadialGradient(fx, fy - 12, 4, fx, fy - 12, burstR);
    aura.addColorStop(0, vMeta.glowRgba);
    aura.addColorStop(0.5, vMeta.beamColor);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(fx, fy - 12, burstR, 0, Math.PI * 2);
    ctx.fill();

    if (graphics.preset !== 'low' && !graphics.performanceMode) {
      const rayCount = vMeta.isRare ? 10 : 7;
      ctx.save();
      ctx.translate(fx, fy - 12);
      ctx.rotate(vt * 0.55);
      ctx.fillStyle = vMeta.beamColor;
      for (let r = 0; r < rayCount; r++) {
        ctx.save();
        ctx.rotate((r * Math.PI * 2) / rayCount);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-11, -burstR * 1.35);
        ctx.lineTo(11, -burstR * 1.35);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Floating golden glowing dust motes rising around hero
      const dustCount = vMeta.isRare ? 14 : 9;
      for (let d = 0; d < dustCount; d++) {
        const ang = vt * 1.6 + d * ((Math.PI * 2) / dustCount);
        const rad = 26 + ((d * 17) % 58);
        const dx = fx + Math.cos(ang) * rad;
        const dy = fy - 10 + Math.sin(ang * 0.8) * 28 - ((vt * 26 + d * 9) % 46);
        ctx.fillStyle = d % 3 === 0 ? vMeta.crimsonAccent : vMeta.primaryGold;
        ctx.globalAlpha = 0.55 + Math.sin(vt * 6 + d) * 0.3;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.5 + (d % 2) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 17. Articulated 2.5D Ninja-Rogue Player Character
  drawPlayerCharacter(ctx, state.player, time, allowBloom);

  // 18. Particles (culled)
  for (const p of state.particles) {
    if (!isInView(p.x - 10, p.y - 10, 20, 20, camX, camY, 60)) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.65, -p.size * 0.32, p.size * 1.3, p.size * 0.64);
    } else if (p.kind === 'star') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.6, -1, p.size * 1.2, 2);
      ctx.fillRect(-1, -p.size * 0.6, 2, p.size * 1.2);
    } else if (p.kind === 'debris') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
    } else if (p.kind === 'spark' && allowBloom) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size * 1.4, p.size * 0.6);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 19. Expanding Shockwaves
  for (const sw of state.shockwaves) {
    if (!isInView(sw.x - sw.maxRadius, sw.y - sw.maxRadius, sw.maxRadius * 2, sw.maxRadius * 2, camX, camY, 60)) continue;
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    if (allowBloom) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.5 * alpha + 0.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 20. Floating Bengali Reaction Tags
  for (const tag of state.floatingTags) {
    if (!isInView(tag.x - 100, tag.y - 30, 200, 60, camX, camY, 60)) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, tag.life / 0.45);
    ctx.font = '700 13px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(tag.text, tag.x + 1.5, tag.y + 1.5);
    ctx.fillStyle = tag.color;
    ctx.fillText(tag.text, tag.x, tag.y);
    ctx.restore();
  }

    } finally {
      ctx.restore(); // end world camera transform safely
    }

    // 21. Active Wind Streaks / Environmental Shift Overlay
    if (state.envWindX && Math.abs(state.envWindX) > 10 && graphics.motionEffects) {
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.lineWidth = 1.5;
      const dir = Math.sign(state.envWindX);
      for (let i = 0; i < 12; i++) {
        const sy = (i * 47 + time * 30) % VIEWPORT_HEIGHT;
        const sx = (((time * 520 * dir + i * 193) % VIEWPORT_WIDTH) + VIEWPORT_WIDTH) % VIEWPORT_WIDTH;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + dir * 48, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (state.envEventTint) {
      ctx.fillStyle = state.envEventTint;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }

    // 22. Screen-Space Atmospheric Fog, Abyss Glow & Vignette (cached per theme)
    ctx.fillStyle = cachedGrads.abyssGrad;
    ctx.fillRect(0, VIEWPORT_HEIGHT - 120, VIEWPORT_WIDTH, 120);

    if (graphics.preset !== 'low') {
      ctx.fillStyle = cachedGrads.vignetteGrad;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }

    // 23. Chromatic Aberration / Glitch Bars
    if (state.chromaticTimer > 0 && graphics.motionEffects) {
      const intensity = Math.min(1, state.chromaticTimer * 3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 46, 76, ${0.14 * intensity})`;
      ctx.fillRect(-6, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
      ctx.fillStyle = `rgba(34, 211, 238, ${0.12 * intensity})`;
      ctx.fillRect(6, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
      const tearY = (Math.sin(time * 90) * 0.5 + 0.5) * VIEWPORT_HEIGHT;
      ctx.fillStyle = `rgba(255,255,255,${0.18 * intensity})`;
      ctx.fillRect(0, tearY, VIEWPORT_WIDTH, 3);
      ctx.restore();
    }

    // 23.5 Subtle Victory Screen Flash, Radial Motion Blur Streaks & 3D VICTORY! Intro Banner
    if (state.victoryFx?.active) {
      const vMeta = VICTORY_STYLE_META[state.victoryFx.style];
      const vt = state.victoryFx.timer;

      if (state.victoryFx.flashAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.36, state.victoryFx.flashAlpha);
        const screenGlow = ctx.createRadialGradient(
          VIEWPORT_WIDTH / 2,
          VIEWPORT_HEIGHT / 2,
          20,
          VIEWPORT_WIDTH / 2,
          VIEWPORT_HEIGHT / 2,
          VIEWPORT_WIDTH * 0.65
        );
        screenGlow.addColorStop(0, '#fffbeb');
        screenGlow.addColorStop(0.48, vMeta.primaryGold);
        screenGlow.addColorStop(1, vMeta.crimsonAccent);
        ctx.fillStyle = screenGlow;
        ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        ctx.restore();
      }

      // Subtle cinematic radial zoom motion streaks during slow-motion entry
      if (graphics.motionEffects && !graphics.performanceMode && vt < 0.75) {
        const streakAlpha = Math.max(0, 1 - vt / 0.75) * 0.24;
        ctx.save();
        ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
        ctx.strokeStyle = vMeta.primaryGold;
        ctx.globalAlpha = streakAlpha;
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI * 2) / 12 + vt * 0.4;
          const r1 = 220 + (i % 3) * 30;
          const r2 = 440 + (i % 2) * 50;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sophisticated 3D Metallic "VICTORY!" Title Intro Reveal on Canvas
      if (vt > 0.16) {
        const t = Math.min(1, (vt - 0.16) / 0.34);
        const easeOutBack = 1 - Math.pow(1 - t, 3) * 0.9;
        const scale = 1.24 - 0.24 * easeOutBack;
        ctx.save();
        ctx.translate(VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT * 0.28);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.min(1, t * 1.4);
        ctx.font = '900 54px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 3D depth extrusion shadow layers
        ctx.fillStyle = 'rgba(20, 6, 14, 0.92)';
        ctx.fillText('VICTORY!', 0, 6);
        ctx.fillStyle = vMeta.crimsonAccent;
        ctx.fillText('VICTORY!', 0, 3);

        // Metallic gold gradient top face
        const titleGrad = ctx.createLinearGradient(0, -26, 0, 26);
        titleGrad.addColorStop(0, '#fffbeb');
        titleGrad.addColorStop(0.38, vMeta.primaryGold);
        titleGrad.addColorStop(0.75, '#f59e0b');
        titleGrad.addColorStop(1, vMeta.crimsonAccent);
        ctx.fillStyle = titleGrad;
        ctx.fillText('VICTORY!', 0, 0);

        ctx.font = '700 15px "Hind Siliguri", system-ui, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(vMeta.titleBn, 0, 38);
        ctx.restore();
      }
    }

    // 24. Level Transition Fade Veil
    if (state.levelTransitionAlpha > 0.01) {
      ctx.fillStyle = `rgba(6, 6, 10, ${Math.min(0.95, state.levelTransitionAlpha)})`;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    }
  } finally {
    ctx.restore();
  }
}

function drawWeatherLayer(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
  const { theme, time, bgMotes, camX, camY } = state;
  const w = theme.weather;

  for (let i = 0; i < bgMotes.length; i++) {
    const m = bgMotes[i];
    const px = (((m.x - camX * 0.25) % VIEWPORT_WIDTH) + VIEWPORT_WIDTH) % VIEWPORT_WIDTH;
    const py = (((m.y - camY * 0.2) % VIEWPORT_HEIGHT) + VIEWPORT_HEIGHT) % VIEWPORT_HEIGHT;
    ctx.fillStyle = theme.particleColor;
    ctx.globalAlpha = m.a;

    if (w === 'rain') {
      ctx.fillRect(px, py, 1.5, 10 + m.r * 2);
    } else if (w === 'glitch_bits') {
      ctx.fillRect(px, py, m.r * 3, m.r * 1.4);
    } else if (w === 'shards') {
      ctx.beginPath();
      ctx.moveTo(px, py - m.r * 2);
      ctx.lineTo(px + m.r * 1.6, py);
      ctx.lineTo(px, py + m.r * 2);
      ctx.lineTo(px - m.r * 1.6, py);
      ctx.closePath();
      ctx.fill();
    } else if (w === 'fireflies') {
      ctx.globalAlpha = m.a * (0.55 + Math.sin(time * 4 + i) * 0.45);
      ctx.beginPath();
      ctx.arc(px + Math.sin(time * 2 + i) * 8, py, m.r * 1.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFarParallax(
  ctx: CanvasRenderingContext2D,
  state: RenderFrameState,
  offsetX: number,
  offsetY: number
): void {
  const { theme, time } = state;
  ctx.save();
  ctx.fillStyle = theme.silhouetteFar;
  const yShift = -(offsetY % 60) * 0.35;

  switch (theme.style) {
    case 'castle':
    case 'haunted': {
      for (let i = -1; i < 7; i++) {
        const x = i * 200 - (((offsetX % 200) + 200) % 200);
        ctx.fillRect(x, 115 + yShift, 92, 460);
        ctx.fillRect(x + 110, 185 + yShift, 74, 390);
        ctx.fillRect(x, 96 + yShift, 22, 19);
        ctx.fillRect(x + 35, 96 + yShift, 22, 19);
        ctx.fillRect(x + 70, 96 + yShift, 22, 19);
        if (theme.style === 'haunted') {
          ctx.beginPath();
          ctx.moveTo(x + 110, 185 + yShift);
          ctx.lineTo(x + 147, 125 + yShift);
          ctx.lineTo(x + 184, 185 + yShift);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = theme.style === 'haunted' ? 'rgba(192,132,252,0.16)' : 'rgba(245,158,11,0.14)';
        ctx.beginPath();
        ctx.arc(x + 46, 185 + yShift, 13, Math.PI, 0);
        ctx.lineTo(x + 59, 225 + yShift);
        ctx.lineTo(x + 33, 225 + yShift);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = theme.silhouetteFar;
      }
      break;
    }
    case 'forest': {
      for (let i = -1; i < 8; i++) {
        const x = i * 155 - (((offsetX % 155) + 155) % 155);
        ctx.fillRect(x + 25, 110 + yShift, 26, 440);
        ctx.beginPath();
        ctx.moveTo(x - 15, 240 + yShift);
        ctx.lineTo(x + 38, 65 + yShift);
        ctx.lineTo(x + 92, 240 + yShift);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'cyber':
    case 'lab': {
      for (let i = -1; i < 8; i++) {
        const x = i * 165 - (((offsetX % 165) + 165) % 165);
        ctx.fillRect(x, 65 + yShift, 102, 500);
        ctx.fillStyle = theme.style === 'cyber' ? 'rgba(34,211,238,0.16)' : 'rgba(96,165,250,0.16)';
        for (let row = 0; row < 8; row++) {
          if ((row + i) % 2 === 0) {
            ctx.fillRect(x + 16, 98 + row * 40 + yShift, 68, 4);
          }
        }
        ctx.fillStyle = theme.silhouetteFar;
      }
      break;
    }
    case 'sky': {
      for (let i = -1; i < 7; i++) {
        const x = i * 210 - (((offsetX % 210) + 210) % 210);
        const bob = Math.sin(time * 0.8 + i) * 10;
        ctx.beginPath();
        ctx.moveTo(x + 10, 210 + bob + yShift);
        ctx.lineTo(x + 150, 210 + bob + yShift);
        ctx.lineTo(x + 115, 310 + bob + yShift);
        ctx.lineTo(x + 55, 340 + bob + yShift);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'desert':
    case 'temple': {
      for (let i = -1; i < 7; i++) {
        const x = i * 210 - (((offsetX % 210) + 210) % 210);
        ctx.beginPath();
        ctx.moveTo(x, VIEWPORT_HEIGHT);
        ctx.lineTo(x + 95, theme.style === 'temple' ? 160 + yShift : 210 + yShift);
        ctx.lineTo(x + 190, VIEWPORT_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'glitch': {
      for (let i = -1; i < 8; i++) {
        const x = i * 165 - (((offsetX % 165) + 165) % 165);
        const bob = Math.sin(time * 1.1 + i) * 12;
        ctx.fillRect(x + 20, 90 + bob + yShift, 48, 220);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(232, 121, 249, 0.25)' : 'rgba(34, 211, 238, 0.22)';
        ctx.strokeRect(x + 20, 90 + bob + yShift, 48, 220);
      }
      break;
    }
    default: {
      // lava, ice, toxic, factory, crystal, devil
      for (let i = -1; i < 8; i++) {
        const x = i * 175 - (((offsetX % 175) + 175) % 175);
        ctx.beginPath();
        ctx.moveTo(x, VIEWPORT_HEIGHT);
        ctx.lineTo(x + 35, 125 + ((i + 4) % 2) * 45 + yShift);
        ctx.lineTo(x + 95, 165 + ((i + 4) % 3) * 28 + yShift);
        ctx.lineTo(x + 150, VIEWPORT_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

function drawVolumetricBeams(
  ctx: CanvasRenderingContext2D,
  state: RenderFrameState,
  offsetX: number
): void {
  const { theme, time } = state;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const shift = ((offsetX % 310) + 310) % 310;
  for (let i = -1; i < 4; i++) {
    const bx = 140 + i * 310 - shift + Math.sin(time * 0.35 + i) * 20;
    const grad = ctx.createLinearGradient(bx, 0, bx + 110, VIEWPORT_HEIGHT);
    grad.addColorStop(0, theme.lightBeamColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 75, 0);
    ctx.lineTo(bx + 210, VIEWPORT_HEIGHT);
    ctx.lineTo(bx + 70, VIEWPORT_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMidParallaxMachinery(
  ctx: CanvasRenderingContext2D,
  state: RenderFrameState,
  offsetX: number,
  offsetY: number
): void {
  const { theme, time } = state;
  ctx.save();
  ctx.strokeStyle = theme.silhouetteMid;
  ctx.fillStyle = theme.silhouetteMid;

  if (
    theme.style === 'cyber' ||
    theme.style === 'factory' ||
    theme.style === 'lab' ||
    theme.style === 'devil'
  ) {
    const gearPositions = [
      { x: 180, y: 180, r: 74, dir: 1 },
      { x: 520, y: 120, r: 58, dir: -1 },
      { x: 820, y: 210, r: 84, dir: 1 },
    ];
    const loopW = 960;
    for (const g of gearPositions) {
      const gx = (((g.x - offsetX * 0.4) % loopW) + loopW) % loopW;
      const gy = g.y - (offsetY % 40) * 0.4;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(time * 0.25 * g.dir);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, g.r, 0, Math.PI * 2);
      ctx.stroke();
      for (let t = 0; t < 10; t++) {
        const a = (t / 10) * Math.PI * 2;
        ctx.fillRect(Math.cos(a) * (g.r + 4) - 6, Math.sin(a) * (g.r + 4) - 6, 12, 12);
      }
      ctx.restore();
    }
  } else {
    const shift = ((offsetX % 200) + 200) % 200;
    for (let i = -1; i < 6; i++) {
      const cx = 110 + i * 200 - shift;
      const sway = Math.sin(time * 1.4 + i) * 6;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx + sway, 165 + ((i + 4) % 2) * 55);
      ctx.stroke();

      ctx.fillStyle = theme.primaryAccent;
      ctx.globalAlpha = 0.22 + Math.sin(time * 2.5 + i) * 0.1;
      ctx.beginPath();
      ctx.arc(cx + sway, 170 + ((i + 4) % 2) * 55, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.silhouetteMid;
    }
  }

  if (theme.style === 'toxic' || theme.style === 'lava') {
    const bubbleCol = theme.style === 'toxic' ? 'rgba(34, 255, 136, 0.25)' : 'rgba(255, 107, 53, 0.28)';
    for (let i = 0; i < 6; i++) {
      const bx = 90 + i * 165;
      const by = VIEWPORT_HEIGHT - 12 - ((time * 28 + i * 35) % 42);
      ctx.fillStyle = bubbleCol;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function draw25DPlatform(
  ctx: CanvasRenderingContext2D,
  plat: RenderPlatform,
  theme: WorldTheme,
  time: number,
  illusionTransform?: PlatformVisualTransform
): void {
  if (
    !Number.isFinite(plat.x) ||
    !Number.isFinite(plat.y) ||
    !Number.isFinite(plat.w) ||
    !Number.isFinite(plat.h) ||
    plat.w <= 0 ||
    plat.h <= 0
  ) {
    return;
  }
  if (plat.kind === 'invisible_block' && !plat.revealed) return;

  if (plat.kind === 'invisible_safe' && !plat.revealed) {
    if (plat.shimmerAlpha <= 0.02) return;
    ctx.save();
    ctx.fillStyle = `rgba(34, 255, 136, ${plat.shimmerAlpha * 0.28})`;
    ctx.strokeStyle = `rgba(34, 255, 136, ${plat.shimmerAlpha})`;
    ctx.lineWidth = 1.5;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    ctx.restore();
    return;
  }

  // Phased-out temp_safe, phantom_floor, mimic_platform, or vanishing_bridge renders as ghost outline
  if (
    (plat.kind === 'temp_safe' ||
      plat.kind === 'phantom_floor' ||
      plat.kind === 'mimic_platform' ||
      plat.kind === 'vanishing_bridge') &&
    plat.isPhasedOut
  ) {
    const isPhantom = plat.kind === 'phantom_floor' || plat.kind === 'mimic_platform';
    ctx.save();
    ctx.strokeStyle = isPhantom ? 'rgba(192, 132, 252, 0.45)' : 'rgba(56, 189, 248, 0.4)';
    ctx.fillStyle = isPhantom ? 'rgba(168, 85, 247, 0.08)' : 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    ctx.restore();
    return;
  }

  const isDisguisedIdle =
    (plat.disguised || plat.kind === 'hidden_hole' || plat.kind === 'falling_trap') &&
    !plat.crumbling &&
    !plat.falling &&
    !plat.revealed;

  const jitterX = plat.crumbling ? (Math.random() - 0.5) * 4.5 : 0;
  const jitterY = plat.crumbling ? (Math.random() - 0.5) * 3.0 : 0;
  const illX = illusionTransform?.offsetX ?? 0;
  const illY = illusionTransform?.offsetY ?? 0;
  const physBendY = plat.physics?.bendOffset ?? 0;
  const x = plat.x + jitterX + illX;
  const y = plat.y + jitterY + illY + physBendY;
  const { w, h } = plat;
  const bevel = 6;

  // Fake moving rail ghost indicator (fake_moving_platform visual-only illusion)
  if (illusionTransform && illusionTransform.fakeMovingRailSpan > 0) {
    const span = illusionTransform.fakeMovingRailSpan;
    ctx.save();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.36)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(plat.x - span + w / 2, plat.y + h / 2);
    ctx.lineTo(plat.x + span + w / 2, plat.y + h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();

  // Visual-only optical illusion scaling, fading, and physical tilting
  const tiltRad = plat.physics?.tiltAngle ?? 0;
  const visScaleX = illusionTransform?.scaleX ?? 1;
  const visScaleY = illusionTransform?.scaleY ?? 1;
  if (Math.abs(tiltRad) > 0.002 || Math.abs(visScaleX - 1) > 0.002 || Math.abs(visScaleY - 1) > 0.002) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.translate(cx, cy);
    if (Math.abs(tiltRad) > 0.002) ctx.rotate(tiltRad);
    if (Math.abs(visScaleX - 1) > 0.002 || Math.abs(visScaleY - 1) > 0.002) {
      ctx.scale(visScaleX, visScaleY);
    }
    ctx.translate(-cx, -cy);
  }

  if (illusionTransform && illusionTransform.alpha < 0.99) {
    ctx.globalAlpha *= illusionTransform.alpha;
  }

  if (plat.kind === 'temp_safe' && plat.phaseFraction !== undefined && plat.phaseFraction > 0.72) {
    ctx.globalAlpha *= 0.45 + Math.sin(time * 36) * 0.4;
  }

  let topCol = theme.platTop;
  let frontCol = theme.platFront;
  let trimCol = theme.platTrim;

  if (plat.physics?.physicsVariant === 'slippery') {
    topCol = '#38bdf8';
    frontCol = '#0c4a6e';
    trimCol = '#bae6fd';
  } else if (plat.physics?.physicsVariant === 'bouncy') {
    topCol = '#10b981';
    frontCol = '#064e3b';
    trimCol = '#facc15';
  }

  if (!isDisguisedIdle) {
    if (plat.kind === 'crumble' || plat.kind === 'hidden_hole' || plat.kind === 'delayed_collapse') {
      topCol = plat.kind === 'delayed_collapse' && !plat.evo?.delayedArmed ? theme.platTop : '#5c3322';
      frontCol = plat.kind === 'delayed_collapse' && !plat.evo?.delayedArmed ? theme.platFront : '#2a1612';
      trimCol = plat.kind === 'hidden_hole' ? '#ff2e4c' : plat.kind === 'delayed_collapse' ? '#f59e0b' : '#f97316';
    } else if (plat.kind === 'moving') {
      topCol = '#3b285c';
      frontCol = '#1c1230';
      trimCol = '#a855f7';
    } else if (plat.kind === 'rotating') {
      topCol = '#1e3a5f';
      frontCol = '#0f1e33';
      trimCol = '#38bdf8';
    } else if (plat.kind === 'teleport') {
      topCol = '#3e1f5e';
      frontCol = '#1f0e33';
      trimCol = '#e879f9';
    } else if (plat.kind === 'temp_safe' || plat.kind === 'vanishing_bridge') {
      topCol = plat.kind === 'vanishing_bridge' ? '#134e4a' : '#1b4752';
      frontCol = plat.kind === 'vanishing_bridge' ? '#042f2e' : '#0d262c';
      trimCol = plat.kind === 'vanishing_bridge' ? '#2dd4bf' : '#22d3ee';
    } else if (plat.kind === 'phantom_floor' && plat.revealed) {
      topCol = '#4c1d95';
      frontCol = '#2e1065';
      trimCol = '#c084fc';
    } else if (plat.kind === 'mimic_platform' && plat.evo?.mimicTriggered) {
      topCol = '#881337';
      frontCol = '#4c0519';
      trimCol = '#fb7185';
    } else if (plat.kind === 'elastic_floor') {
      topCol = '#065f46';
      frontCol = '#022c22';
      trimCol = '#facc15';
    } else if (plat.kind === 'morphing_wall') {
      topCol = '#7c2d12';
      frontCol = '#431407';
      trimCol = '#fb923c';
    } else if (plat.kind === 'invisible_block') {
      topCol = '#4f1b2a';
      frontCol = '#280d15';
      trimCol = '#ff2e4c';
    } else if (plat.kind === 'invisible_safe') {
      topCol = '#1a4734';
      frontCol = '#0d261b';
      trimCol = '#22ff88';
    } else if (plat.kind === 'falling_trap') {
      topCol = '#471e24';
      frontCol = '#240e12';
      trimCol = '#ff2e4c';
    }
  }

  // 2.5D Top Bevel Face
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + bevel, y - bevel);
  ctx.lineTo(x + w + bevel, y - bevel);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  // 2.5D Right Side Face
  ctx.fillStyle = theme.platSide;
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + bevel, y - bevel);
  ctx.lineTo(x + w + bevel, y + h - bevel);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  // Main Front Face
  const faceGrad = ctx.createLinearGradient(x, y, x, y + h);
  faceGrad.addColorStop(0, frontCol);
  faceGrad.addColorStop(1, '#09090f');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(x, y, w, h);

  // Masonry lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  const step = 40;
  for (let sx = x + step; sx < x + w - 8; sx += step) {
    ctx.beginPath();
    ctx.moveTo(sx, y + 4);
    ctx.lineTo(sx, y + Math.min(h - 4, 28));
    ctx.stroke();
  }

  // Cracks (real or deceptive_anim visual-only warning)
  const fakeCrackWarn = Boolean(illusionTransform?.deceptiveCrumbleWarning);
  const showCracks =
    (!isDisguisedIdle &&
      ((plat.kind === 'crumble' && !plat.disguised) || plat.crumbling || (plat.kind === 'solid' && w > 120))) ||
    fakeCrackWarn;
  if (showCracks) {
    ctx.strokeStyle =
      plat.crumbling || fakeCrackWarn
        ? `rgba(255, 90, 50, ${0.72 + Math.sin(time * 32) * 0.28})`
        : theme.platCrack;
    ctx.lineWidth = plat.crumbling || fakeCrackWarn ? 2.1 : 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.32, y);
    ctx.lineTo(x + w * 0.38, y + Math.min(h, 14));
    ctx.lineTo(x + w * 0.29, y + Math.min(h, 22));
    if (plat.crumbling || fakeCrackWarn) {
      ctx.moveTo(x + w * 0.66, y);
      ctx.lineTo(x + w * 0.61, y + Math.min(h, 13));
      ctx.lineTo(x + w * 0.69, y + Math.min(h, 20));
    }
    ctx.stroke();
  }

  // Emissive Top Edge Strip
  ctx.fillStyle = trimCol;
  ctx.fillRect(x, y, w, 2.5);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(x + 2, y, w - 4, 1);

  // Teleport platform destination preview or warp flash
  if (plat.kind === 'teleport') {
    const destX = plat.origX + (plat.dx ?? 0);
    const destY = plat.origY + (plat.dy ?? 0);
    const onOrig = Math.abs(plat.x - plat.origX) < 4 && Math.abs(plat.y - plat.origY) < 4;
    const ghostX = onOrig ? destX : plat.origX;
    const ghostY = onOrig ? destY : plat.origY;
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(ghostX, ghostY, w, h);
    ctx.setLineDash([]);
    if (plat.teleportFlash && plat.teleportFlash > 0) {
      ctx.fillStyle = `rgba(232, 121, 249, ${Math.min(0.8, plat.teleportFlash * 2)})`;
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    }
  }

  // Temp safe & Vanishing Bridge progress bar along bottom edge
  if ((plat.kind === 'temp_safe' || plat.kind === 'vanishing_bridge') && plat.phaseFraction !== undefined) {
    const rem = Math.max(0, 1 - plat.phaseFraction);
    ctx.fillStyle = plat.kind === 'vanishing_bridge' ? '#2dd4bf' : '#22d3ee';
    ctx.fillRect(x + 4, y + h - 4, (w - 8) * rem, 2.5);
  }

  // Evolved trap accents: Mimic eyes/fangs, Morphing Wall hazard stripes, Elastic spring coils
  if (plat.kind === 'mimic_platform' && plat.evo?.mimicTriggered) {
    const eyeY = y + Math.min(8, h * 0.45);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + w * 0.34 - 3, eyeY, 5, 3);
    ctx.fillRect(x + w * 0.66 - 2, eyeY, 5, 3);
    ctx.fillStyle = '#fff1f2';
    for (let tx = x + 6; tx < x + w - 8; tx += 10) {
      ctx.beginPath();
      ctx.moveTo(tx, y + h);
      ctx.lineTo(tx + 4, y + h - 5);
      ctx.lineTo(tx + 8, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (plat.kind === 'morphing_wall') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.38)';
    for (let sy = y + 6; sy < y + h - 8; sy += 14) {
      ctx.fillRect(x + 3, sy, Math.max(4, w - 6), 4);
    }
  }

  // Secret gold glint
  if (plat.isSecret) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.fillRect(x + w * 0.25, y + 4, w * 0.5, 2);
  }

  // Intelligent Platform AI neural core strip (only on non-disguised visible kinetic/phasing platforms)
  if (!isDisguisedIdle && plat.aiPersonality === 'intelligent_platform') {
    const isExecuting = plat.aiState === 'executing';
    const pulse = 0.35 + Math.sin(time * (isExecuting ? 9 : 4)) * 0.25;
    ctx.fillStyle = isExecuting ? `rgba(56, 189, 248, ${pulse + 0.25})` : `rgba(168, 85, 247, ${pulse})`;
    const coreW = Math.max(12, Math.min(34, w * 0.28));
    ctx.fillRect(x + w / 2 - coreW / 2, y + Math.min(h - 4, 6), coreW, 2.5);
  }

  // Dramatic reveal flash & X.4 fake_safe_visual calm shimmer
  if (illusionTransform && illusionTransform.preWarningGlow > 0.02) {
    ctx.fillStyle = `rgba(34, 255, 136, ${illusionTransform.preWarningGlow * 0.28})`;
    ctx.fillRect(x, y, w, 4);
  }
  if (plat.physics?.physicsVariant === 'slippery') {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.fillRect(x + 4, y + 1, Math.max(4, w - 8), 2);
  } else if (plat.physics?.physicsVariant === 'bouncy' || plat.kind === 'elastic_floor') {
    const bounceLift = plat.physics && plat.physics.bounceAnimTimer > 0 ? Math.sin(plat.physics.bounceAnimTimer * 28) * 4 : 0;
    ctx.fillStyle = '#facc15';
    const mid = x + w / 2;
    ctx.fillRect(mid - 18, y - 2 - bounceLift, 36, 3);
  }

  if (plat.revealFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, plat.revealFlash * 1.8)})`;
    ctx.fillRect(x, y, w, h);
  }

  if (plat.label && !isDisguisedIdle) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.font = '600 11px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(plat.label, x + w / 2, y + h / 2 + 4);
  }

  ctx.restore();
}

function drawCheckpoint(
  ctx: CanvasRenderingContext2D,
  cp: RenderCheckpoint,
  time: number,
  allowBloom: boolean
): void {
  if (!Number.isFinite(cp.x) || !Number.isFinite(cp.y)) return;
  const glowColor = cp.triggered ? (cp.isTroll ? '#ff2e4c' : '#22ff88') : '#22ff88';
  ctx.save();

  ctx.fillStyle = '#262638';
  ctx.fillRect(cp.x - 10, cp.y - 6, 20, 6);
  ctx.fillStyle = '#52526e';
  ctx.fillRect(cp.x - 2, cp.y - 46, 4, 40);

  const bob = Math.sin(time * 4) * 2.5;
  if (allowBloom) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glowColor;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y - 48 + bob, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.moveTo(cp.x + 2, cp.y - 44);
  ctx.lineTo(cp.x + 24, cp.y - 35 + bob * 0.4);
  ctx.lineTo(cp.x + 2, cp.y - 26);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawButton(ctx: CanvasRenderingContext2D, btn: RenderButton, allowBloom: boolean): void {
  if (
    !Number.isFinite(btn.x) ||
    !Number.isFinite(btn.y) ||
    !Number.isFinite(btn.w) ||
    !Number.isFinite(btn.h) ||
    btn.w <= 0 ||
    btn.h <= 0
  ) {
    return;
  }
  const color = btn.action === 'open_door' ? '#22ff88' : '#ff2e4c';
  ctx.save();

  ctx.fillStyle = '#252536';
  ctx.fillRect(btn.x - 4, btn.y + btn.h - 5, btn.w + 8, 5);

  const pressH = btn.pressed ? 5 : Math.max(2, btn.h - 4);
  const py = btn.y + (btn.h - 4 - pressH);

  if (allowBloom && !btn.pressed) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(btn.x - 4, py - 4, btn.w + 8, pressH + 8);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.fillStyle = btn.pressed ? '#474759' : color;
  ctx.fillRect(btn.x, py, btn.w, pressH);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(btn.x + 2, py + 1, Math.max(0, btn.w - 4), 2);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 11px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y - 7);

  ctx.restore();
}

function drawPortalDoor(
  ctx: CanvasRenderingContext2D,
  door: RenderDoor,
  player: RenderPlayerState,
  time: number,
  allowBloom: boolean
): void {
  if (
    !Number.isFinite(door.x) ||
    !Number.isFinite(door.y) ||
    !Number.isFinite(door.w) ||
    !Number.isFinite(door.h) ||
    door.w <= 0 ||
    door.h <= 0
  ) {
    return;
  }
  const dist = Math.hypot(
    player.x + player.w / 2 - (door.x + door.w / 2),
    player.y + player.h / 2 - (door.y + door.h / 2)
  );
  const fakeGlitch = door.isFake && dist < 130;
  const portalColor = !door.isOpen ? '#f59e0b' : fakeGlitch ? '#ff2e4c' : '#22ff88';

  ctx.save();
  const cx = door.x + door.w / 2;
  const cy = door.y + door.h / 2;

  if (allowBloom) {
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    aura.addColorStop(0, door.isOpen ? 'rgba(34, 255, 136, 0.35)' : 'rgba(245, 158, 11, 0.25)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.fillStyle = '#1b1b29';
  ctx.fillRect(door.x - 5, door.y - 5, door.w + 10, door.h + 5);
  ctx.strokeStyle = portalColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(door.x - 1, door.y - 1, door.w + 2, door.h + 1);

  const innerGrad = ctx.createLinearGradient(door.x, door.y, door.x, door.y + door.h);
  innerGrad.addColorStop(0, '#071712');
  innerGrad.addColorStop(1, door.isOpen ? '#11382a' : '#2e200d');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(door.x + 2, door.y + 2, Math.max(1, door.w - 4), Math.max(1, door.h - 2));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 2.4);
  ctx.strokeStyle = portalColor;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();

  if (fakeGlitch) {
    ctx.fillStyle = 'rgba(255, 46, 76, 0.75)';
    ctx.fillRect(door.x - 4 + Math.sin(time * 50) * 4, cy - 8, door.w + 8, 3);
  }

  if (door.label) {
    ctx.fillStyle = 'rgba(34, 255, 136, 0.9)';
    ctx.font = '600 11px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(door.label, cx, door.y - 10);
  }

  ctx.restore();
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  h: RenderHazard,
  time: number,
  allowBloom: boolean
): void {
  if (h.kind === 'pop_spike' && !h.popped) return;
  if (h.stealth && !h.activated) return;
  if (
    !Number.isFinite(h.x) ||
    !Number.isFinite(h.y) ||
    !Number.isFinite(h.w) ||
    !Number.isFinite(h.h) ||
    h.w <= 0 ||
    h.h <= 0
  ) {
    return;
  }

  const isUpwardPop = h.kind === 'pop_spike' && h.dir === 'up';
  const isGroundHunter = isUpwardPop && Boolean(h.enableTracking && h.hunterType);
  const isExhausted = isUpwardPop && h.hunterState === 'exhausted';
  const isCooldown = isUpwardPop && h.hunterState === 'cooldown';
  const isAttacking = isUpwardPop && h.hunterState === 'attacking';
  const hunterCfg = isUpwardPop && h.hunterType ? HUNTER_CONFIGS[h.hunterType] : null;

  let scaleH = h.kind === 'pop_spike' ? Math.min(1.06, h.popProgress) : 1;
  if (isAttacking) {
    const atkNorm = Math.min(1, Math.max(0, (h.attackTimer ?? 0) / 0.45));
    scaleH = 1 + Math.sin(atkNorm * Math.PI) * 0.24;
  } else if (isCooldown) {
    scaleH = 0.92;
  } else if (isExhausted) {
    scaleH = 0.52;
  }

  const vx = h.vx ?? 0;
  const isMoving = isGroundHunter && !isExhausted && Math.abs(vx) > 8;
  const runCycle = h.runCycle ?? 0;
  const strideBob = isMoving ? Math.abs(Math.sin(runCycle * 2)) * 1.3 : 0;
  const facingDir = h.facingDir ?? (vx < -1 ? -1 : 1);

  const drawH = Math.max(1, h.h * scaleH);
  const drawY = h.dir === 'up' ? h.y + h.h - drawH - strideBob : h.y;
  const alpha = h.kind === 'fake_spike' ? 0.72 + Math.sin(time * 18) * 0.22 : isExhausted ? 0.78 : 1;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Post-emergence subtle scarred ground track across hunter's territory (never shown while underground)
  if (
    isGroundHunter &&
    h.minX !== undefined &&
    h.maxX !== undefined &&
    h.maxX - h.minX > h.w + 10
  ) {
    const trackY = h.y + h.h;
    ctx.save();
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(h.minX + 4, trackY);
    ctx.lineTo(h.maxX - 4, trackY);
    ctx.stroke();

    if (hunterCfg && !isExhausted) {
      ctx.strokeStyle = hunterCfg.accentColor;
      ctx.globalAlpha = h.hunterState === 'hunting' || isAttacking ? 0.28 : 0.14;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(h.minX + 6, trackY);
      ctx.lineTo(h.maxX - 6, trackY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Dramatic ground crack & displaced soil deformation during slow underground emergence
  if (isUpwardPop && h.popProgress < 1) {
    const groundY = h.y + h.h;
    const crackSpread = (1 - h.popProgress * 0.35) * 14;
    const cx = h.x + h.w / 2;
    ctx.save();
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(cx, groundY, h.w * 0.68, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hunterCfg ? hunterCfg.accentColor : '#ff2e4c';
    ctx.globalAlpha = (1 - h.popProgress) * 0.85;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - h.w * 0.5 - crackSpread, groundY + 1);
    ctx.lineTo(cx - 5, groundY - 3);
    ctx.lineTo(cx + 4, groundY + 2);
    ctx.lineTo(cx + h.w * 0.5 + crackSpread, groundY + 1);
    ctx.stroke();

    // Displaced soil clods rising at the edge
    ctx.fillStyle = '#57534e';
    ctx.globalAlpha = (1 - h.popProgress * 0.45) * 0.9;
    const lift = Math.sin(h.popProgress * Math.PI) * 9;
    ctx.fillRect(h.x - 4, groundY - 3 - lift, 5, 4);
    ctx.fillRect(h.x + h.w - 1, groundY - 4 - lift * 0.8, 5, 4);
    ctx.restore();
  }

  if (!isExhausted && (allowBloom || h.revealFlash > 0 || isAttacking)) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flashBoost =
      (h.revealFlash > 0 ? Math.min(0.55, h.revealFlash * 1.4) : 0) + (isAttacking ? 0.25 : 0);
    let glowRgba = `rgba(255, 46, 76, ${0.18 + flashBoost})`;
    if (isAttacking) {
      glowRgba = `rgba(251, 146, 60, ${0.32 + flashBoost})`;
    } else if (hunterCfg && h.hunterState === 'hunting') {
      glowRgba =
        h.hunterType === 'adaptive_hunter'
          ? `rgba(34, 255, 136, ${0.22 + flashBoost})`
          : h.hunterType === 'stalker'
            ? `rgba(192, 132, 252, ${0.22 + flashBoost})`
            : h.hunterType === 'slow_hunter'
              ? `rgba(251, 146, 60, ${0.22 + flashBoost})`
              : `rgba(255, 46, 76, ${0.24 + flashBoost})`;
    } else if (h.kind === 'boss_sweeper' || h.aiPersonality === 'chaos') {
      glowRgba = `rgba(168, 85, 247, ${0.22 + flashBoost})`;
    } else if (h.aiPersonality === 'predictor') {
      glowRgba = `rgba(34, 211, 238, ${0.2 + flashBoost})`;
    } else if (h.aiPersonality === 'guardian') {
      glowRgba = `rgba(245, 158, 11, ${0.2 + flashBoost})`;
    }
    ctx.fillStyle = glowRgba;
    ctx.fillRect(h.x - 4, drawY - 4, h.w + 8, drawH + 8);
    ctx.restore();
  }

  // Smooth directional tip skew for turning & running animation
  const tipSkew = isGroundHunter && !isExhausted ? facingDir * 2.2 : 0;
  drawFacetedSpikes(
    ctx,
    h.x,
    drawY,
    h.w,
    drawH,
    h.dir,
    h.kind === 'boss_sweeper',
    isExhausted,
    tipSkew
  );

  // Articulated slow-running crawler legs + turning visor chassis for upward ground traps
  if (isUpwardPop && hunterCfg && h.popProgress >= 0.45) {
    const groundY = h.y + h.h;
    const baseY = drawY + drawH - 5;
    ctx.save();

    // Grounded crawler legs connected physically to the floor
    if (isGroundHunter) {
      const strideA = isMoving ? Math.sin(runCycle * 2) * 3.2 : 0;
      const strideB = isMoving ? Math.cos(runCycle * 2) * 3.2 : 0;
      const liftA = isMoving ? Math.max(0, -Math.cos(runCycle * 2)) * 2.2 : 0;
      const liftB = isMoving ? Math.max(0, Math.cos(runCycle * 2)) * 2.2 : 0;
      ctx.strokeStyle = isExhausted ? '#3f3f46' : '#52525b';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // Left leg
      ctx.moveTo(h.x + 5, baseY + 4);
      ctx.lineTo(h.x + 4 + strideA, groundY - liftA);
      // Center-right leg
      ctx.moveTo(h.x + h.w - 5, baseY + 4);
      ctx.lineTo(h.x + h.w - 4 + strideB, groundY - liftB);
      ctx.stroke();
    }

    // Armored crawler chassis
    ctx.fillStyle = isExhausted ? '#1f1f23' : '#18181b';
    ctx.fillRect(h.x - 1, baseY, h.w + 2, 5);
    ctx.strokeStyle = isExhausted ? '#27272a' : isAttacking ? '#fb923c' : '#3f3f46';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(h.x - 1, baseY, h.w + 2, 5);

    // Smoothly sweeping left/right turning visor (dims permanently when exhausted)
    const visorW = Math.max(8, h.w * 0.34);
    const dirShift = facingDir * (h.w * 0.22);
    const visorX = h.x + h.w / 2 - visorW / 2 + dirShift;

    ctx.fillStyle = isExhausted ? '#27272a' : isAttacking ? '#ffffff' : hunterCfg.accentColor;
    ctx.globalAlpha = isExhausted ? 0.65 : isMoving || isAttacking ? 0.95 : 0.72;
    ctx.fillRect(visorX, baseY + 1.5, visorW, 2);

    // Subtle ground scrape spark at leading edge while running slowly
    if (isMoving && Math.sin(time * 28 + h.x) > 0.15) {
      const leadX = vx > 0 ? h.x + h.w + 1 : h.x - 3;
      ctx.fillStyle = hunterCfg.accentColor;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(leadX, groundY - 2, 2, 2);
    }
    ctx.restore();
  }

  // Subtle post-activation / visible AI personality node badge
  if (h.aiPersonality && h.kind !== 'fake_spike' && !isUpwardPop) {
    const cx = h.x + h.w / 2;
    const cy = h.dir === 'up' ? drawY + drawH - 3 : drawY + 3;
    const activeGlow = h.aiState === 'executing' || h.aiState === 'coordinating' || h.aiState === 'predicting';
    ctx.fillStyle =
      h.aiPersonality === 'predictor'
        ? '#22d3ee'
        : h.aiPersonality === 'guardian'
          ? '#f59e0b'
          : h.aiPersonality === 'chaos'
            ? '#e879f9'
            : '#ff2e4c';
    ctx.globalAlpha = activeGlow ? 0.85 : 0.4;
    ctx.beginPath();
    ctx.arc(cx, cy, activeGlow ? 2.6 : 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawFacetedSpikes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: SpikeDirection,
  isBoss: boolean,
  isExhausted = false,
  tipSkew = 0
): void {
  const spikeWidth = 12;
  const count = Math.max(1, Math.floor(w / spikeWidth));
  const sw = w / count;

  const darkSide = isExhausted ? '#27272a' : isBoss ? '#6b21a8' : '#9f1239';
  const brightSide = isExhausted ? '#52525b' : isBoss ? '#c084fc' : '#ff2e4c';

  for (let i = 0; i < count; i++) {
    const sx = x + i * sw;
    const midX = sx + sw / 2 + (dir === 'up' ? tipSkew : 0);
    const baseMidX = sx + sw / 2;

    if (dir === 'up') {
      ctx.fillStyle = brightSide;
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(midX, y);
      ctx.lineTo(baseMidX, y + h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkSide;
      ctx.beginPath();
      ctx.moveTo(midX, y);
      ctx.lineTo(sx + sw, y + h);
      ctx.lineTo(baseMidX, y + h);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = brightSide;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(baseMidX, y + h);
      ctx.lineTo(baseMidX, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkSide;
      ctx.beginPath();
      ctx.moveTo(baseMidX, y + h);
      ctx.lineTo(sx + sw, y);
      ctx.lineTo(baseMidX, y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = isExhausted ? '#71717a' : isBoss ? '#f3e8ff' : '#ffa3b1';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    if (dir === 'up') {
      ctx.moveTo(sx, y + h);
      ctx.lineTo(midX, y);
      ctx.lineTo(sx + sw, y + h);
    } else {
      ctx.moveTo(sx, y);
      ctx.lineTo(baseMidX, y + h);
      ctx.lineTo(sx + sw, y);
    }
    ctx.stroke();
  }
}

function drawIdleAnvil(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = '#2d141e';
  ctx.fillRect(x, y, 32, 26);
  ctx.fillStyle = '#ff2e4c';
  ctx.fillRect(x, y, 32, 4);
  ctx.strokeStyle = '#ffd1d9';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, 32, 26);
  ctx.restore();
}

function drawPlayerCharacter(
  ctx: CanvasRenderingContext2D,
  player: RenderPlayerState,
  time: number,
  allowBloom: boolean
): void {
  const worldScale = player.worldScale ?? player.h / 32;
  const cx = player.x + player.w / 2;
  const bottomY = player.gravityScale >= 0 ? player.y + player.h : player.y;
  const lean = (player.vx / 270) * 0.14;

  // Fake-morph pre-transformation wobble + ring telegraph
  let morphScaleX = 1;
  let morphScaleY = 1;
  if (player.morphTelegraph) {
    const osc = Math.sin(player.morphPulsePhase ?? time * 26);
    morphScaleX = 1 + osc * 0.24;
    morphScaleY = 1 - osc * 0.22;
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      player.y + player.h * 0.5,
      player.w * (0.85 + Math.abs(osc) * 0.28),
      player.h * (0.68 + Math.abs(osc) * 0.18),
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  // Grounded contact shadow for crisp spatial grounding
  if (player.onGround && player.animState !== 'defeat') {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      bottomY + 1,
      11 * player.scaleX * worldScale,
      Math.max(1.8, 2.5 * Math.min(1.6, worldScale)),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  drawMascotCharacter(ctx, {
    x: cx,
    y: bottomY,
    time,
    facing: player.facing,
    animState: player.animState,
    runCycle: player.runCycle,
    scaleX: player.scaleX * worldScale * morphScaleX,
    scaleY: player.scaleY * worldScale * morphScaleY,
    gravityScale: player.gravityScale,
    leanAngle: lean,
    controlsReversed: player.controlsReversed,
    allowBloom,
    scarfPoints: player.scarfPoints,
    deathTimer: player.deathAnimTimer,
    isSurprised: player.isSurprised || Boolean(player.morphTelegraph),
    victoryStyle: player.victoryStyle,
    victoryTime: player.victoryTime,
    worldScale,
  });
}

function drawMovingBackgroundVection(
  ctx: CanvasRenderingContext2D,
  time: number,
  vectionVx: number,
  theme: WorldTheme
): void {
  ctx.save();
  ctx.strokeStyle = theme.primaryAccent;
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = 22;
  const spacing = 120;
  const shift = (((time * vectionVx) % spacing) + spacing) % spacing;
  for (let x = -spacing + shift; x < VIEWPORT_WIDTH + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 85, VIEWPORT_HEIGHT);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGravityZone(
  ctx: CanvasRenderingContext2D,
  gz: GravityZoneDef,
  time: number,
  motionEffects: boolean
): void {
  const variant =
    gz.variant ??
    (gz.gravityScale < 0
      ? 'invert'
      : gz.gravityScale < 0.85
        ? 'low_gravity'
        : gz.gravityScale > 1.15
          ? 'high_gravity'
          : 'gravity_illusion');

  const rgb =
    variant === 'low_gravity'
      ? '56, 189, 248'
      : variant === 'high_gravity'
        ? '249, 115, 22'
        : variant === 'gravity_illusion'
          ? '192, 132, 252'
          : '34, 255, 136';

  const grad = ctx.createLinearGradient(gz.x, gz.y, gz.x, gz.y + gz.h);
  grad.addColorStop(0, `rgba(${rgb}, 0.14)`);
  grad.addColorStop(0.5, `rgba(${rgb}, 0.04)`);
  grad.addColorStop(1, `rgba(${rgb}, 0.12)`);
  ctx.fillStyle = grad;
  ctx.fillRect(gz.x, gz.y, gz.w, gz.h);

  ctx.strokeStyle = `rgba(${rgb}, 0.38)`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 7]);
  ctx.strokeRect(gz.x, gz.y, gz.w, gz.h);
  ctx.setLineDash([]);

  if (motionEffects) {
    ctx.strokeStyle = `rgba(${rgb}, 0.28)`;
    const downward = variant === 'high_gravity';
    for (let i = 0; i < 4; i++) {
      const lx = gz.x + ((i + 0.5) / 4) * gz.w;
      const offset = (time * (downward ? 130 : 90) + i * 75) % gz.h;
      const ly = downward ? gz.y + offset : gz.y + gz.h - offset;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, downward ? Math.min(gz.y + gz.h, ly + 22) : Math.max(gz.y, ly - 22));
      ctx.stroke();
    }
  }

  if (gz.label) {
    ctx.fillStyle = `rgba(${rgb}, 0.9)`;
    ctx.font = '600 12px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    const arrow = variant === 'high_gravity' ? '↓' : '↑';
    ctx.fillText(`${arrow} ${gz.label} ${arrow}`, gz.x + gz.w / 2, gz.y + 22);
  }
}

function drawDuplicateGhostPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: WorldTheme,
  t: number
): void {
  ctx.save();
  ctx.globalAlpha = 0.34 + Math.sin(t * 3.1) * 0.1;
  ctx.fillStyle = theme.platFront;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = theme.platTrim;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
  ctx.restore();
}

function drawFalseVisualExit(
  ctx: CanvasRenderingContext2D,
  fe: { x: number; y: number; w: number; h: number; dissolveAlpha: number; isFakeFinishRibbon?: boolean },
  time: number
): void {
  ctx.save();
  ctx.globalAlpha = fe.dissolveAlpha * 0.88;
  const cx = fe.x + fe.w / 2;
  const cy = fe.y + fe.h / 2;
  if (fe.isFakeFinishRibbon) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(fe.x, fe.y, fe.w, fe.h);
    ctx.fillStyle = 'rgba(34, 255, 136, 0.2)';
    ctx.fillRect(fe.x + 2, fe.y + 2, fe.w - 4, fe.h - 4);
    ctx.font = '800 10px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('VICTORY?', cx, fe.y - 6);
  } else {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(fe.x, fe.y, fe.w, fe.h);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(fe.x + 2, fe.y + 2, fe.w - 4, fe.h - 4);
  }
  ctx.translate(cx, cy);
  ctx.rotate(time * 2.8);
  ctx.strokeStyle = fe.isFakeFinishRibbon ? '#22ff88' : '#e879f9';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 1.4);
  ctx.stroke();
  ctx.restore();
}

function drawPhysicsObject(
  ctx: CanvasRenderingContext2D,
  obj: RuntimePhysicsObject,
  allowBloom: boolean
): void {
  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(obj.squashX, obj.squashY);

  if (obj.kind === 'bouncy_orb') {
    if (allowBloom) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(34, 255, 136, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, obj.radius * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, obj.radius);
    grad.addColorStop(0, '#bbf7d0');
    grad.addColorStop(0.65, '#22c55e');
    grad.addColorStop(1, '#14532d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (obj.kind === 'ricochet_crate') {
    ctx.rotate(obj.rot * 0.35);
    const s = obj.radius * 1.75;
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -3, 6, 6);
  } else {
    // Rolling boulder
    ctx.rotate(obj.rot);
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Facet spokes to make rolling unmistakable
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-obj.radius * 0.7, 0);
    ctx.lineTo(obj.radius * 0.7, 0);
    ctx.moveTo(0, -obj.radius * 0.7);
    ctx.lineTo(0, obj.radius * 0.7);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTrapEvolutionLayer(
  ctx: CanvasRenderingContext2D,
  evo: TrapEvolutionSnapshot,
  camX: number,
  camY: number,
  zoomPadScale: number,
  time: number,
  allowBloom: boolean
): void {
  // 1. Holographic Clone Decoys (platforms & fake spikes)
  for (const dec of evo.cloneDecoys) {
    if (dec.shattered) continue;
    if (!isInView(dec.x, dec.y, dec.w, dec.h, camX, camY, 120 * zoomPadScale)) continue;
    ctx.save();
    ctx.globalAlpha = 0.56 + Math.sin(dec.shimmerPhase + time * 2) * 0.16;
    if (dec.decoyKind === 'spike') {
      drawFacetedSpikes(ctx, dec.x, dec.y, dec.w, dec.h, 'up', false, false, 0);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dec.x, dec.y, dec.w, dec.h);
    } else {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
      ctx.fillRect(dec.x, dec.y, dec.w, dec.h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(dec.x, dec.y, dec.w, dec.h);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // 2. Teleport Trap Rune Pads
  for (const tp of evo.teleportNodes) {
    if (!isInView(tp.x - 16, tp.y - 24, tp.w + 32, tp.h + 32, camX, camY, 120 * zoomPadScale)) continue;
    const ready = tp.cooldown <= 0 && tp.usesLeft > 0;
    const cx = tp.x + tp.w / 2;
    ctx.save();
    ctx.fillStyle = ready ? '#0e7490' : '#334155';
    ctx.fillRect(tp.x, tp.y, tp.w, tp.h);
    ctx.strokeStyle = ready ? '#22d3ee' : '#64748b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(tp.x, tp.y, tp.w, tp.h);
    if (ready) {
      if (allowBloom) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, tp.y - 4, tp.w * 0.65, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, tp.y - 6 - Math.sin(time * 5) * 2, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Gravity Switch Trap Prisms
  for (const gs of evo.gravitySwitchNodes) {
    if (!isInView(gs.x, gs.y, gs.w, gs.h, camX, camY, 120 * zoomPadScale)) continue;
    const cx = gs.x + gs.w / 2;
    const cy = gs.y + gs.h / 2;
    const activeCol = gs.activeFlipTimer > 0 ? '#facc15' : gs.cooldown > 0 ? '#64748b' : '#22ff88';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(gs.pulsePhase * 0.45);
    ctx.strokeStyle = activeCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.fillStyle = activeCol;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(-9, -9, 18, 18);
    ctx.globalAlpha = 1;
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇅', 0, 1);
    ctx.restore();
  }

  // 4. Fake Exit Trap Portals
  for (const fe of evo.fakeExitNodes) {
    if (!isInView(fe.x, fe.y, fe.w, fe.h, camX, camY, 140 * zoomPadScale)) continue;
    const cx = fe.x + fe.w / 2;
    const cy = fe.y + fe.h / 2;
    const borderCol = fe.triggered ? '#ff2e4c' : '#22ff88';
    ctx.save();
    if (allowBloom) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = fe.triggered ? 'rgba(255, 46, 76, 0.28)' : 'rgba(34, 255, 136, 0.26)';
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#18181b';
    ctx.fillRect(fe.x - 4, fe.y - 4, fe.w + 8, fe.h + 4);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(fe.x, fe.y, fe.w, fe.h);
    ctx.translate(cx, cy);
    ctx.rotate(time * (fe.triggered ? -6 : 2.5));
    ctx.strokeStyle = borderCol;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 16, 0, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Shadow Trap Stalker & Warning Reticle
  if (evo.shadowTrap.enabled) {
    const sh = evo.shadowTrap;
    if (isInView(sh.x - 40, sh.y - 40, 80, 80, camX, camY, 220)) {
      ctx.save();
      if (sh.state === 'locking' || sh.state === 'striking') {
        ctx.strokeStyle = sh.state === 'striking' ? '#ff2e4c' : '#a855f7';
        ctx.lineWidth = sh.state === 'striking' ? 3.5 : 2;
        ctx.setLineDash(sh.state === 'locking' ? [5, 4] : []);
        ctx.beginPath();
        ctx.arc(sh.targetX, sh.targetY, sh.strikeRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle =
          sh.state === 'striking' ? 'rgba(255, 46, 76, 0.32)' : 'rgba(168, 85, 247, 0.14)';
        ctx.fill();
      }

      // Dark umbral cloak + piercing glowing eyes
      const sway = Math.sin(sh.eyePulse) * 2.5;
      ctx.fillStyle = 'rgba(15, 10, 26, 0.88)';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y + sway, 14, Math.PI, 0);
      ctx.lineTo(sh.x + 15, sh.y + 16 + sway);
      ctx.lineTo(sh.x + 6, sh.y + 11 + sway);
      ctx.lineTo(sh.x, sh.y + 17 + sway);
      ctx.lineTo(sh.x - 6, sh.y + 11 + sway);
      ctx.lineTo(sh.x - 15, sh.y + 16 + sway);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = sh.state === 'striking' ? '#ff2e4c' : '#9333ea';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Crimson-glowing eyes
      ctx.fillStyle = sh.state === 'locking' || sh.state === 'striking' ? '#ff2e4c' : '#e879f9';
      ctx.fillRect(sh.x - 6, sh.y - 2 + sway, 4, 2.5);
      ctx.fillRect(sh.x + 2, sh.y - 2 + sway, 4, 2.5);
      ctx.restore();
    }
  }
}

