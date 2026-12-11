import { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, Volume2 } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  drawMascotCharacter,
  type CharacterAnimState,
  type EyeMood,
  type IdlePersonalityPose,
} from '../game/character';
import { localAIBrainService } from '../game/offlineAI/LocalAIBrainService';
import type { GraphicsSettings, VoiceLanguageMode } from '../game/types';
import { bengaliVoiceManager } from '../game/voice/BengaliVoiceManager';

interface CinematicLogoIntroProps {
  playerName: string;
  playerStats?: {
    unlockedLevel: number;
    totalDeaths: number;
    completedCount: number;
  };
  sfxEnabled: boolean;
  musicEnabled: boolean;
  voiceEnabled: boolean;
  voiceLanguage: VoiceLanguageMode;
  voiceVolume: number;
  screenShake: boolean;
  graphics: GraphicsSettings;
  onComplete: (deliveredVoiceGreeting: boolean) => void;
}

interface IntroParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ambient' | 'dust' | 'spark' | 'streak' | 'gather';
  depth: number; // 0 = foreground bokeh, 1 = mid, 2 = far
}

interface IntroLinePayload {
  text: string;
  emotion: EyeMood;
  lang: 'bn' | 'en';
  assetId: string | null;
}

// Preserves exact Bengali typography & ligature shaping without distortion
const BN_LOGO_CLUSTERS = ['মা', 'থা', ' ', 'গ', 'র', 'ম'] as const;
const EN_LOGO_CHARS = 'MATHA GOROM'.split('');

const INTRO_FALLBACK_LINES_BN = [
  'ওই যে দেখ—মাথা গরম রেডি, দেখি তোর ধৈর্য কত দূর টেকে!',
  'মাথা গরম-এ স্বাগতম রে! আজকে ফাঁদের খেলায় তোর খবর আছে।',
  'দৌড়ে চলে এলাম! মাথা গরম-এর ট্রোল সামলাতে পারবি তো?',
  'এই দেখ তোর আসল পরীক্ষা—মাথা গরম! সাহস থাকলে ভেতরে আয়!',
  'হাঁপিয়ে গেলাম রে দৌড়ে! চল দেখি মাথা গরম-এ তোর বুদ্ধি কতটা!',
];

const INTRO_FALLBACK_LINES_EN = [
  'Look right there—Matha Gorom is live, let us test your patience!',
  'Made it just in time! Ready to survive Matha Gorom traps?',
  'Right beside the title—step in if you dare beat Matha Gorom!',
];

// Cinematic Director Scene Timestamps (seconds)
const SCENE_OPENING_END = 1.45; // Dark luxury reveal & light sweep
const SCENE_RUN_END = 3.90; // Physical run + controlled slow-motion final approach
const SCENE_SIGMA_STOP_END = 5.45; // Stylish slide stop -> Sigma close-up + head turn smirk
const SCENE_REVEAL_END = 7.35; // Energy sweep -> 3D titanium/crimson/gold logo emergence & impact
const SCENE_INTERACT_MIN_END = 9.45; // Character beside logo + Original Sweet Voice line
const SCENE_MAX_TOTAL = 11.4; // Luxury hold + music fade into Home Screen

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/** Pre-bakes a compact tileable studio film-grain pattern once (zero per-frame GC). */
function createBakedFilmGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  try {
    const size = 96;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const img = octx.createImageData(size, size);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.random() > 0.5 ? 245 : 12;
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
      data[i + 3] = Math.floor(Math.random() * 14);
    }
    octx.putImageData(img, 0, 0);
    return ctx.createPattern(off, 'repeat');
  } catch {
    return null;
  }
}

export function CinematicLogoIntro({
  playerName,
  playerStats,
  sfxEnabled,
  musicEnabled,
  voiceEnabled,
  voiceLanguage,
  voiceVolume,
  screenShake,
  graphics,
  onComplete,
}: CinematicLogoIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const skipTriggeredRef = useRef(false);
  const voiceStartedRef = useRef(false);
  const voiceEndedRef = useRef(false);
  const voiceSpokenRef = useRef(false);
  const audioBlockedRef = useRef(false);

  const [showSkip, setShowSkip] = useState(false);
  const [captionText, setCaptionText] = useState<string | null>(null);
  const [tapToUnmuteHint, setTapToUnmuteHint] = useState(false);
  const [fadeOutOverlay, setFadeOutOverlay] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const resolvedLang = bengaliVoiceManager.resolveEffectiveLanguage(voiceLanguage);
  const initialFallback =
    resolvedLang === 'en'
      ? INTRO_FALLBACK_LINES_EN[Math.floor(Math.random() * INTRO_FALLBACK_LINES_EN.length)]
      : INTRO_FALLBACK_LINES_BN[Math.floor(Math.random() * INTRO_FALLBACK_LINES_BN.length)];

  const introLineRef = useRef<IntroLinePayload>({
    text: initialFallback,
    emotion: 'mischievous',
    lang: resolvedLang,
    assetId: 'logo_shine',
  });

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishIntro = useCallback(
    (immediate = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      bengaliVoiceManager.stopByOwner('intro');

      if (!immediate && sfxEnabled && !skipTriggeredRef.current) {
        soundEngine.playLogoFinishChime();
      }

      if (immediate) {
        soundEngine.stopMusic(0.32);
        onCompleteRef.current(voiceSpokenRef.current);
        return;
      }

      setFadeOutOverlay(true);
      soundEngine.stopMusic(0.65);
      window.setTimeout(() => {
        onCompleteRef.current(voiceSpokenRef.current);
      }, 420);
    },
    [sfxEnabled]
  );

  const handleSkip = useCallback(() => {
    if (skipTriggeredRef.current || finishedRef.current) return;
    skipTriggeredRef.current = true;
    soundEngine.unlock();
    soundEngine.playUiClick();
    finishIntro(false);
  }, [finishIntro]);

  const handleCanvasPointerDown = useCallback(() => {
    soundEngine.unlock();
    if (musicEnabled) {
      soundEngine.playIntroMusic();
    }
    if (audioBlockedRef.current && voiceEnabled) {
      audioBlockedRef.current = false;
      setTapToUnmuteHint(false);
      const line = introLineRef.current;
      void bengaliVoiceManager.speak({
        owner: 'intro',
        text: line.text,
        assetId: line.assetId,
        fallbackAssetId: 'logo_shine',
        emotion: line.emotion,
        language: line.lang,
        volume: voiceVolume,
        isAutoGreeting: false,
        onStart: () => {
          voiceSpokenRef.current = true;
        },
        onEnd: () => {
          voiceEndedRef.current = true;
        },
      });
    }
  }, [musicEnabled, voiceEnabled, voiceVolume]);

  // Preload offline AI line & prewarm Original Sweet Voice clip silently in Scene 1
  useEffect(() => {
    const abort = new AbortController();
    bengaliVoiceManager.setConfig({
      enabled: voiceEnabled,
      language: voiceLanguage,
      volume: voiceVolume,
    });

    const loadIntroLineAndAudio = async () => {
      let chosen: IntroLinePayload = introLineRef.current;
      const lang = bengaliVoiceManager.resolveEffectiveLanguage(voiceLanguage);

      try {
        const reply = await localAIBrainService.generateHomeReply({
          trigger: 'logo_intro',
          lang,
          playerName: playerName.trim() || undefined,
          stats: playerStats ?? { unlockedLevel: 1, totalDeaths: 0, completedCount: 0 },
        });
        if (!abort.signal.aborted && reply.message.trim().length > 2) {
          chosen = {
            text: reply.message.trim(),
            emotion: reply.emotion,
            lang,
            assetId: reply.mappedAssetId ?? 'logo_shine',
          };
        }
      } catch {
        // fallback line remains ready
      }

      if (abort.signal.aborted) return;
      introLineRef.current = chosen;

      if (voiceEnabled && voiceVolume > 0.01) {
        await bengaliVoiceManager.prefetchSpeech({
          text: chosen.text,
          assetId: chosen.assetId,
          language: chosen.lang,
          signal: abort.signal,
        });
      }
    };

    void loadIntroLineAndAudio();

    return () => {
      abort.abort();
      bengaliVoiceManager.stopByOwner('intro');
    };
  }, [playerName, playerStats, voiceEnabled, voiceLanguage, voiceVolume]);

  // Allow skipping cleanly right after Scene 1 begins
  useEffect(() => {
    const t = window.setTimeout(() => setShowSkip(true), 420);
    return () => window.clearTimeout(t);
  }, []);

  // Main 60fps AAA Sigma Director Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (musicEnabled) {
      soundEngine.playIntroMusic();
    }

    // Scalable Android Graphics Quality Tiers
    const perfMode = graphics.performanceMode;
    const isLowTier = perfMode || graphics.preset === 'low' || graphics.particleQuality === 'low';
    const isUltraTier = !perfMode && (graphics.preset === 'high' || graphics.preset === 'ultra');
    const maxParticles = isLowTier ? 32 : graphics.particleQuality === 'medium' ? 64 : 96;
    const allowBloom = graphics.bloom && !perfMode;
    const allowMotionBlur = graphics.motionEffects && !perfMode && !reducedMotion;
    const allowShadow = graphics.shadowQuality !== 'off';
    const allowReflections = !perfMode && graphics.backgroundDetail !== 'low';
    const allowVolumetric = !perfMode && graphics.backgroundDetail !== 'low';
    const grainPattern = !isLowTier ? createBakedFilmGrainPattern(ctx) : null;

    // Pre-allocated zero-GC particle pool
    const pool: IntroParticle[] = Array.from({ length: maxParticles }, (_, idx) => {
      const isAmbient = idx < Math.floor(maxParticles * 0.4);
      const depth = idx % 3;
      return {
        active: isAmbient,
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * (depth === 0 ? 0.022 : 0.011),
        vy: -0.006 - Math.random() * 0.014,
        size: depth === 0 ? 2.4 + Math.random() * 2.2 : 0.9 + Math.random() * 1.6,
        alpha: depth === 0 ? 0.14 + Math.random() * 0.22 : 0.18 + Math.random() * 0.42,
        life: Math.random() * 6,
        maxLife: 4 + Math.random() * 5,
        color:
          idx % 7 === 0
            ? '#fde047'
            : idx % 3 === 0
              ? '#ff2e4c'
              : idx % 2 === 0
                ? '#fda4af'
                : '#d4d4d8',
        kind: 'ambient',
        depth,
      };
    });

    const spawnBurst = (
      nx: number,
      ny: number,
      vx: number,
      vy: number,
      size: number,
      maxLife: number,
      color: string,
      kind: IntroParticle['kind']
    ) => {
      for (let i = 0; i < pool.length; i++) {
        const pt = pool[i];
        if (!pt.active) {
          pt.active = true;
          pt.x = nx;
          pt.y = ny;
          pt.vx = vx;
          pt.vy = vy;
          pt.size = size;
          pt.alpha = 1;
          pt.life = 0;
          pt.maxLife = maxLife;
          pt.color = color;
          pt.kind = kind;
          pt.depth = kind === 'streak' ? 0 : 1;
          return;
        }
      }
    };

    // Physics scarf segments (pre-allocated zero-GC array)
    const scarfPts: Array<{ x: number; y: number }> = Array.from({ length: 6 }, () => ({
      x: 0,
      y: 0,
    }));
    const scarfPtsOut: Array<{ x: number; y: number }> = Array.from({ length: 6 }, () => ({
      x: 0,
      y: 0,
    }));
    let scarfInitialized = false;

    let dpr = 1;
    let cw = 1280;
    let ch = 720;
    const resize = () => {
      const rawDpr = window.devicePixelRatio || 1;
      dpr = Math.min(isLowTier ? 1.15 : isUltraTier ? 2.0 : 1.5, rawDpr);
      cw = Math.max(320, window.innerWidth);
      ch = Math.max(240, window.innerHeight);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    let timeline = reducedMotion ? SCENE_SIGMA_STOP_END : 0;
    let runCycleClock = 0;
    let lastTs = performance.now();
    let prevStepHalf = -1;
    let didSkidSfx = false;
    let didSweepSfx = false;
    let didRevealSfx = false;
    let gatherSparked = false;
    let revealSparked = false;
    let impactFlashAlpha = 0;
    let shakePower = 0;
    let rafId = 0;

    const project3D = (
      worldX: number,
      worldY: number,
      worldZ: number,
      camX: number,
      camY: number,
      camZ: number
    ) => {
      const dz = Math.max(0.42, worldZ - camZ);
      const focal = Math.min(cw * 0.64, ch * 0.94);
      const scale = focal / dz;
      const sx = cw * 0.5 + (worldX - camX) * scale;
      const horizonY = ch * 0.44;
      const sy = horizonY + (worldY - camY) * scale;
      return { sx, sy, scale, dz };
    };

    const drawDarkLuxuryStage = (
      t: number,
      lightSweep: number,
      envGlow: number,
      camX: number,
      camY: number,
      camZ: number,
      closeUpDim: number
    ) => {
      // 1. Deep Obsidian & Charcoal Studio Void
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
      bgGrad.addColorStop(0, '#020203');
      bgGrad.addColorStop(0.42, envGlow > 0.05 ? '#10040a' : '#030305');
      bgGrad.addColorStop(0.56, '#07060b');
      bgGrad.addColorStop(1, '#020204');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      const horizon = project3D(0, 0, 14, camX, camY, camZ);

      // 2. Crimson & Charcoal Atmospheric Backlight Glow
      if (envGlow > 0.01) {
        const sunRadius = Math.max(cw, ch) * (0.28 + envGlow * 0.46);
        const sunGrad = ctx.createRadialGradient(
          horizon.sx,
          horizon.sy - ch * 0.02,
          2,
          horizon.sx,
          horizon.sy,
          sunRadius
        );
        sunGrad.addColorStop(0, `rgba(255, 46, 76, ${0.34 * envGlow})`);
        sunGrad.addColorStop(0.22, `rgba(250, 204, 21, ${0.12 * envGlow})`);
        sunGrad.addColorStop(0.58, `rgba(136, 19, 55, ${0.14 * envGlow})`);
        sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, cw, ch);
      }

      // 3. Volumetric Studio God-Ray Light Beams
      if (allowVolumetric && envGlow > 0.05) {
        ctx.save();
        if (allowBloom) ctx.globalCompositeOperation = 'lighter';
        const sweepX = lerp(cw * 0.14, cw * 0.86, lightSweep);
        const beams = [
          { topX: sweepX - cw * 0.12, botX: horizon.sx - cw * 0.22, w: cw * 0.14, a: 0.08 },
          { topX: horizon.sx + cw * 0.06, botX: horizon.sx + cw * 0.02, w: cw * 0.18, a: 0.075 },
          { topX: cw * 0.82 - sweepX * 0.15, botX: horizon.sx + cw * 0.25, w: cw * 0.11, a: 0.055 },
        ];
        for (let b = 0; b < beams.length; b++) {
          const bm = beams[b];
          const bGrad = ctx.createLinearGradient(bm.topX, 0, bm.botX, ch * 0.86);
          bGrad.addColorStop(
            0,
            b === 1
              ? `rgba(253, 224, 71, ${bm.a * envGlow * 0.65})`
              : `rgba(255, 46, 76, ${bm.a * envGlow})`
          );
          bGrad.addColorStop(0.7, `rgba(159, 18, 57, ${bm.a * 0.4 * envGlow})`);
          bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(bm.topX - bm.w * 0.35, 0);
          ctx.lineTo(bm.topX + bm.w * 0.35, 0);
          ctx.lineTo(bm.botX + bm.w * 0.95, ch * 0.88);
          ctx.lineTo(bm.botX - bm.w * 0.95, ch * 0.88);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Glossy Obsidian Runway Plane (with subtle crimson/gold studio edge rails)
      const farLeft = project3D(-2.1, 0, 14, camX, camY, camZ);
      const farRight = project3D(2.1, 0, 14, camX, camY, camZ);
      const nearLeft = project3D(-2.1, 0, 0.72, camX, camY, camZ);
      const nearRight = project3D(2.1, 0, 0.72, camX, camY, camZ);

      const floorGrad = ctx.createLinearGradient(0, horizon.sy, 0, ch);
      floorGrad.addColorStop(0, `rgba(24, 8, 16, ${0.25 + envGlow * 0.58})`);
      floorGrad.addColorStop(0.28, 'rgba(13, 12, 18, 0.92)');
      floorGrad.addColorStop(1, '#040407');

      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(farLeft.sx, farLeft.sy);
      ctx.lineTo(farRight.sx, farRight.sy);
      ctx.lineTo(nearRight.sx, nearRight.sy);
      ctx.lineTo(nearLeft.sx, nearLeft.sy);
      ctx.closePath();
      ctx.fill();

      // Subtle glossy center specular sheen on obsidian floor
      const floorSheen = ctx.createLinearGradient(cw * 0.25, horizon.sy, cw * 0.75, ch);
      floorSheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
      floorSheen.addColorStop(0.45, `rgba(255, 46, 76, ${0.065 * envGlow})`);
      floorSheen.addColorStop(0.52, `rgba(250, 204, 21, ${0.03 * envGlow})`);
      floorSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = floorSheen;
      ctx.beginPath();
      ctx.moveTo(farLeft.sx, farLeft.sy);
      ctx.lineTo(farRight.sx, farRight.sy);
      ctx.lineTo(nearRight.sx, nearRight.sy);
      ctx.lineTo(nearLeft.sx, nearLeft.sy);
      ctx.closePath();
      ctx.fill();

      // Minimal luxury crimson runway perimeter lines
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = `rgba(255, 46, 76, ${0.12 + envGlow * 0.44})`;
      ctx.beginPath();
      ctx.moveTo(farLeft.sx, farLeft.sy);
      ctx.lineTo(nearLeft.sx, nearLeft.sy);
      ctx.moveTo(farRight.sx, farRight.sy);
      ctx.lineTo(nearRight.sx, nearRight.sy);
      ctx.stroke();

      // Subtle etched floor joints for physical speed perception
      for (let z = 1.25; z <= 13.5; z += 1.35) {
        const l = project3D(-2.05, 0, z, camX, camY, camZ);
        const r = project3D(2.05, 0, z, camX, camY, camZ);
        const depthFade = clamp(1 - z / 14, 0.04, 0.48) * (0.2 + envGlow * 0.8);
        ctx.strokeStyle = `rgba(255, 255, 255, ${depthFade * 0.14})`;
        ctx.lineWidth = Math.max(0.6, 1.8 - z * 0.11);
        ctx.beginPath();
        ctx.moveTo(l.sx, l.sy);
        ctx.lineTo(r.sx, r.sy);
        ctx.stroke();
      }

      // 5. Scene 1 Cinematic Light Sweep Ribbon
      if (lightSweep > 0.01 && lightSweep < 0.99) {
        const beamX = lerp(-cw * 0.2, cw * 1.2, lightSweep);
        const beamGrad = ctx.createLinearGradient(beamX - cw * 0.16, 0, beamX + cw * 0.16, ch);
        beamGrad.addColorStop(0, 'rgba(0,0,0,0)');
        beamGrad.addColorStop(0.45, 'rgba(255, 46, 76, 0.16)');
        beamGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.22)');
        beamGrad.addColorStop(0.55, 'rgba(255, 46, 76, 0.14)');
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        if (allowBloom) ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      }

      // 6. Ground-Level Volumetric Atmospheric Fog Band
      const driftX = Math.sin(t * 0.55) * cw * 0.06;
      const horizonFog = ctx.createLinearGradient(
        0,
        horizon.sy - ch * 0.12,
        0,
        horizon.sy + ch * 0.18
      );
      horizonFog.addColorStop(0, 'rgba(3, 3, 5, 0)');
      horizonFog.addColorStop(0.5, `rgba(22, 10, 18, ${0.72 - envGlow * 0.18})`);
      horizonFog.addColorStop(1, 'rgba(3, 3, 5, 0)');
      ctx.fillStyle = horizonFog;
      ctx.fillRect(0, horizon.sy - ch * 0.12, cw, ch * 0.3);

      const floorMist = ctx.createRadialGradient(
        cw * 0.5 + driftX,
        ch * 0.88,
        16,
        cw * 0.5 + driftX,
        ch * 0.88,
        cw * 0.58
      );
      floorMist.addColorStop(0, `rgba(255, 46, 76, ${0.08 * (0.3 + envGlow * 0.7)})`);
      floorMist.addColorStop(0.55, 'rgba(18, 12, 22, 0.16)');
      floorMist.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorMist;
      ctx.fillRect(0, ch * 0.46, cw, ch * 0.54);

      if (closeUpDim > 0.02) {
        ctx.fillStyle = `rgba(3, 3, 6, ${0.38 * closeUpDim})`;
        ctx.fillRect(0, 0, cw, ch);
      }
    };

    const drawDevilCrownCanvas = (
      cx: number,
      cy: number,
      unitScale: number,
      revealAlpha: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(unitScale, unitScale);
      ctx.globalAlpha = revealAlpha;

      // Brushed dark titanium crown body with gold & crimson accents
      const crownGrad = ctx.createLinearGradient(0, 4, 72, 34);
      crownGrad.addColorStop(0, '#fef08a');
      crownGrad.addColorStop(0.28, '#fde047');
      crownGrad.addColorStop(0.58, '#ff2e4c');
      crownGrad.addColorStop(1, '#3f0718');

      ctx.fillStyle = '#09090d';
      ctx.strokeStyle = '#ff2e4c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2, 27);
      ctx.lineTo(14, 6);
      ctx.lineTo(26, 23);
      ctx.lineTo(38, 4);
      ctx.lineTo(50, 23);
      ctx.lineTo(62, 6);
      ctx.lineTo(74, 27);
      ctx.lineTo(67, 31);
      ctx.lineTo(9, 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = crownGrad;
      ctx.beginPath();
      ctx.moveTo(6, 26);
      ctx.lineTo(15, 10);
      ctx.lineTo(26, 24);
      ctx.lineTo(38, 8);
      ctx.lineTo(50, 24);
      ctx.lineTo(61, 10);
      ctx.lineTo(70, 26);
      ctx.closePath();
      ctx.fill();

      // Crown bevel specular line
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = '#18181f';
      ctx.fillRect(2, 33, 72, 3.4);
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(4, 33.7, 46, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(52, 33.7, 20, 2);
      ctx.restore();
    };

    const drawSigma3DLogo = (
      logoPhase: number,
      energySweep: number,
      glintPhase: number
    ) => {
      const compact = cw < 760;
      const logoLeft = compact ? cw * 0.065 : cw * 0.11;
      const logoCenterY = ch * 0.48;
      const bnSize = clamp(cw * (compact ? 0.088 : 0.078), 44, 106);
      const enSize = Math.round(bnSize * 0.25);

      ctx.save();
      ctx.font = `700 ${bnSize}px "Hind Siliguri", sans-serif`;
      const clusterWidths = BN_LOGO_CLUSTERS.map((c) => ctx.measureText(c).width);
      const totalBnWidth = clusterWidths.reduce((a, b) => a + b, 0);
      const logoCenterX = logoLeft + totalBnWidth * 0.5;
      ctx.restore();

      // Step 2: Crimson-Gold Energy Ribbon Sweeping Across Screen prior to Letter Emergence
      if (energySweep > 0.01 && energySweep < 0.99) {
        const lineX = lerp(-cw * 0.15, cw * 1.15, easeOutCubic(energySweep));
        const lineAlpha = Math.sin(clamp(energySweep, 0, 1) * Math.PI);
        ctx.save();
        if (allowBloom) ctx.globalCompositeOperation = 'lighter';
        const ribbonGrad = ctx.createLinearGradient(
          lineX - cw * 0.24,
          logoCenterY - 4,
          lineX + cw * 0.06,
          logoCenterY + 4
        );
        ribbonGrad.addColorStop(0, 'rgba(0,0,0,0)');
        ribbonGrad.addColorStop(0.55, `rgba(255, 46, 76, ${0.82 * lineAlpha})`);
        ribbonGrad.addColorStop(0.88, `rgba(254, 240, 138, ${0.95 * lineAlpha})`);
        ribbonGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = ribbonGrad;
        ctx.fillRect(lineX - cw * 0.26, logoCenterY - bnSize * 0.34, cw * 0.32, 3.2);

        // Soft glowing core flare at ribbon tip
        const tipGrad = ctx.createRadialGradient(
          lineX,
          logoCenterY - bnSize * 0.32,
          1,
          lineX,
          logoCenterY - bnSize * 0.32,
          44
        );
        tipGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * lineAlpha})`);
        tipGrad.addColorStop(0.3, `rgba(255, 46, 76, ${0.65 * lineAlpha})`);
        tipGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = tipGrad;
        ctx.beginPath();
        ctx.arc(lineX, logoCenterY - bnSize * 0.32, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (logoPhase <= 0.01) return;

      // Subtle atmospheric crimson + gold rim halo behind Titanium Logo
      const auraAlpha = clamp(logoPhase * 1.25, 0, 1);
      const auraR = Math.max(totalBnWidth * 0.78, bnSize * 2.5);
      const aura = ctx.createRadialGradient(
        logoCenterX,
        logoCenterY - bnSize * 0.16,
        10,
        logoCenterX,
        logoCenterY - bnSize * 0.16,
        auraR
      );
      aura.addColorStop(0, `rgba(255, 46, 76, ${0.34 * auraAlpha})`);
      aura.addColorStop(0.38, `rgba(250, 204, 21, ${0.12 * auraAlpha})`);
      aura.addColorStop(0.7, `rgba(127, 29, 29, ${0.11 * auraAlpha})`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      if (allowBloom) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(logoCenterX, logoCenterY - bnSize * 0.16, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle Anamorphic Crimson & Gold Horizontal Streak at Impact Peak
      if (impactFlashAlpha > 0.02) {
        ctx.save();
        if (allowBloom) ctx.globalCompositeOperation = 'lighter';
        const streakW = totalBnWidth * 1.45;
        const streakGrad = ctx.createLinearGradient(
          logoCenterX - streakW * 0.5,
          logoCenterY - bnSize * 0.26,
          logoCenterX + streakW * 0.5,
          logoCenterY - bnSize * 0.26
        );
        streakGrad.addColorStop(0, 'rgba(0,0,0,0)');
        streakGrad.addColorStop(0.25, `rgba(255, 46, 76, ${0.38 * impactFlashAlpha})`);
        streakGrad.addColorStop(0.5, `rgba(254, 240, 138, ${0.82 * impactFlashAlpha})`);
        streakGrad.addColorStop(0.75, `rgba(255, 46, 76, ${0.38 * impactFlashAlpha})`);
        streakGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streakGrad;
        ctx.fillRect(
          logoCenterX - streakW * 0.5,
          logoCenterY - bnSize * 0.27,
          streakW,
          4
        );
        ctx.restore();
      }

      // Devil-Crown Emblem above first letter
      const crownReveal = easeOutBack(clamp(logoPhase * 2.1, 0, 1));
      drawDevilCrownCanvas(
        logoLeft + 2,
        logoCenterY - bnSize * 1.15 - (1 - crownReveal) * 18,
        (bnSize / 80) * 0.96,
        clamp(logoPhase * 2.2, 0, 1)
      );

      // Glossy Obsidian Floor Reflection of "মাথা গরম" (subtle inverted crimson/gold sheen)
      if (allowReflections && logoPhase > 0.35) {
        ctx.save();
        const refAlpha = clamp((logoPhase - 0.35) * 1.5, 0, 1) * 0.16;
        ctx.globalAlpha = refAlpha;
        ctx.translate(logoCenterX, logoCenterY + bnSize * 0.72);
        ctx.scale(1, -0.34);
        ctx.font = `700 ${bnSize}px "Hind Siliguri", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const refGrad = ctx.createLinearGradient(0, -bnSize * 0.7, 0, bnSize * 0.1);
        refGrad.addColorStop(0, 'rgba(255, 46, 76, 0.75)');
        refGrad.addColorStop(1, 'rgba(255, 46, 76, 0)');
        ctx.fillStyle = refGrad;
        ctx.fillText('মাথা গরম', 0, 0);
        ctx.restore();
      }

      // 3D Dark Metallic Brushed Titanium + Crimson Illuminated Rim + Gold Highlight Letters
      let cursorX = logoLeft;
      const totalClusters = BN_LOGO_CLUSTERS.length;
      for (let i = 0; i < totalClusters; i++) {
        const chText = BN_LOGO_CLUSTERS[i];
        const cwGlyph = clusterWidths[i];
        const delay = (i / totalClusters) * 0.58;
        const localT = clamp((logoPhase - delay) / 0.36, 0, 1);

        if (localT > 0.01 && chText !== ' ') {
          const popScale = lerp(1.36, 1, easeOutBack(localT));
          const dropY = (1 - easeOutCubic(localT)) * -22;
          const glyphAlpha = clamp(localT * 1.75, 0, 1);

          ctx.save();
          ctx.translate(cursorX + cwGlyph * 0.5, logoCenterY + dropY);
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = glyphAlpha;
          ctx.font = `700 ${bnSize}px "Hind Siliguri", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';

          // Deep 3D Obsidian & Gunmetal Extrusion Stack (8 bevel planes)
          const depthScale = bnSize / 80;
          const depthLayers = [8.5, 7.0, 5.6, 4.3, 3.1, 2.0, 1.0];
          const depthShades = [
            '#030204',
            '#10050a',
            '#220711',
            '#3b091a',
            '#272730',
            '#3f3f4a',
            '#7f1d1d',
          ];
          for (let d = 0; d < depthLayers.length; d++) {
            const off = depthLayers[d] * depthScale;
            ctx.fillStyle = depthShades[d];
            if (d === 0) {
              ctx.lineWidth = Math.max(2.6, bnSize * 0.06);
              ctx.strokeStyle = '#020203';
              ctx.strokeText(chText, off * 0.68, off);
            }
            ctx.fillText(chText, off * 0.68, off);
          }

          // Crimson Illuminated Inner Bevel Glow
          if (allowShadow) {
            ctx.shadowColor = 'rgba(255, 46, 76, 0.55)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 4;
          }

          // Brushed Dark Titanium Metal Face with Gold Specular Horizon + Charcoal Depth
          const metalFace = ctx.createLinearGradient(
            -cwGlyph * 0.35,
            -bnSize * 0.76,
            cwGlyph * 0.35,
            bnSize * 0.15
          );
          metalFace.addColorStop(0, '#f4f4f5'); // top brushed steel catchlight
          metalFace.addColorStop(0.14, '#fde047'); // subtle luxury gold highlight line
          metalFace.addColorStop(0.26, '#52525e'); // upper brushed titanium
          metalFace.addColorStop(0.52, '#1c1d24'); // dark obsidian titanium core
          metalFace.addColorStop(0.74, '#32141e'); // reflected crimson shadow
          metalFace.addColorStop(1, '#09090e'); // deep black bottom bevel

          ctx.fillStyle = metalFace;
          ctx.fillText(chText, 0, 0);

          // Crisp Crimson-Red Illuminated Edge Rim + Gold Top Specular
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.lineWidth = Math.max(1.2, bnSize * 0.022);
          const rimGrad = ctx.createLinearGradient(
            -cwGlyph * 0.5,
            -bnSize * 0.72,
            cwGlyph * 0.5,
            bnSize * 0.1
          );
          rimGrad.addColorStop(0, '#fef08a');
          rimGrad.addColorStop(0.32, '#ff2e4c');
          rimGrad.addColorStop(0.72, '#e11d48');
          rimGrad.addColorStop(1, '#fbbf24');
          ctx.strokeStyle = rimGrad;
          ctx.strokeText(chText, 0, 0);

          // Diagonal Specular Light Sweep revealing each metallic bevel clearly
          if (glintPhase > -0.25 && glintPhase < 1.35) {
            const sweepCenter = lerp(-totalBnWidth * 0.18, totalBnWidth * 1.18, glintPhase);
            const relPos = cursorX + cwGlyph * 0.5 - logoLeft;
            const dist = Math.abs(relPos - sweepCenter);
            const glintStrength = clamp(1 - dist / (bnSize * 1.05), 0, 1);
            if (glintStrength > 0.02) {
              ctx.fillStyle = `rgba(255, 251, 235, ${glintStrength * 0.72})`;
              ctx.fillText(chText, 0, 0);
            }
          }

          ctx.restore();
        }
        cursorX += cwGlyph;
      }

      // Subtitle "MATHA GOROM" — Brushed Titanium & Gold Chrome Letter-by-Letter Reveal
      const subProg = clamp((logoPhase - 0.48) / 0.48, 0, 1);
      if (subProg > 0.01) {
        const wingWidth = clamp(bnSize * 0.44 * easeOutCubic(subProg), 0, 48);
        const subY = logoCenterY + bnSize * 0.37;
        ctx.save();

        // Crimson illuminated bar left
        ctx.fillStyle = '#ff2e4c';
        ctx.fillRect(
          logoLeft + 2,
          subY - enSize * 0.36,
          wingWidth,
          Math.max(2, enSize * 0.11)
        );

        ctx.font = `800 ${enSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'alphabetic';
        let sx = logoLeft + wingWidth + enSize * 0.68;
        const tracking = enSize * 0.35;

        for (let i = 0; i < EN_LOGO_CHARS.length; i++) {
          const chEn = EN_LOGO_CHARS[i];
          const chT = clamp((subProg - (i / EN_LOGO_CHARS.length) * 0.54) / 0.46, 0, 1);
          const chW = ctx.measureText(chEn).width;
          if (chT > 0.02 && chEn !== ' ') {
            const drop = (1 - easeOutCubic(chT)) * 7;
            ctx.save();
            ctx.globalAlpha = clamp(chT * 1.6, 0, 1);
            ctx.fillStyle = '#09050a';
            ctx.fillText(chEn, sx + 1.6, subY + 2 + drop);

            const chromeGrad = ctx.createLinearGradient(sx, subY - enSize * 0.8, sx, subY);
            chromeGrad.addColorStop(0, '#fef08a');
            chromeGrad.addColorStop(0.38, '#f4f4f5');
            chromeGrad.addColorStop(0.75, '#a1a1aa');
            chromeGrad.addColorStop(1, '#fda4af');
            ctx.fillStyle = chromeGrad;
            ctx.fillText(chEn, sx, subY + drop);

            if (glintPhase > -0.25 && glintPhase < 1.35) {
              const sweepCenter = lerp(-totalBnWidth * 0.15, totalBnWidth * 1.15, glintPhase);
              const dist = Math.abs(sx - logoLeft - sweepCenter);
              const g = clamp(1 - dist / (bnSize * 1.1), 0, 1);
              if (g > 0.04) {
                ctx.fillStyle = `rgba(255, 255, 255, ${g * 0.65})`;
                ctx.fillText(chEn, sx, subY + drop);
              }
            }
            ctx.restore();
          }
          sx += chW + tracking;
        }

        // Trailing subtle gold hairline bar
        const tailBarW = clamp((totalBnWidth - (sx - logoLeft)) * easeOutCubic(subProg), 0, 96);
        if (tailBarW > 6) {
          ctx.globalAlpha = subProg * 0.85;
          ctx.fillStyle = '#facc15';
          ctx.fillRect(
            sx + enSize * 0.25,
            subY - enSize * 0.36,
            tailBarW,
            Math.max(1.8, enSize * 0.1)
          );
        }
        ctx.restore();
      }
    };

    const tick = (nowTs: number) => {
      if (finishedRef.current) return;

      const rawDt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;

      // Controlled slow-motion during final Sprint approach (last 0.6s before Sigma stop)
      let timeScale = 1;
      if (timeline >= SCENE_RUN_END - 0.62 && timeline < SCENE_RUN_END) {
        const slowT = (timeline - (SCENE_RUN_END - 0.62)) / 0.62;
        timeScale = lerp(1.0, 0.56, easeInOutCubic(slowT));
      }
      const dt = rawDt * timeScale;
      timeline += dt;

      let camX = 0;
      let camY = -0.39;
      let camZ = 0;

      let charX = 0;
      const charY = 0;
      let charZ = 12.8;
      let facing: 1 | -1 = 1;
      let animState: CharacterAnimState = 'idle';
      let eyeMood: EyeMood = 'calm';
      let idlePersonality: IdlePersonalityPose = 'breathe';
      let lookX = 0;
      let lookY = 0;
      let headTilt = 0;
      let runCycle = 0;
      let leanAngle = 0;
      let energyPulse = 0.2;
      let lightSweep = 0;
      let envGlow = 0;
      let logoPhase = 0;
      let energySweep = 0;
      let glintPhase = -1;
      let motionBlurAlpha = 0;
      let closeUpDim = 0;

      if (timeline < SCENE_OPENING_END) {
        // Scene 1 — Almost Pitch Darkness -> Cinematic Studio Light Sweep Reveals Arena
        const p1 = timeline / SCENE_OPENING_END;
        lightSweep = easeInOutCubic(clamp(p1 * 1.15, 0, 1));
        envGlow = easeOutCubic(clamp((p1 - 0.12) / 0.88, 0, 1));
        camY = lerp(-0.52, -0.4, easeOutCubic(p1));
        charZ = 12.8;
        animState = 'idle';
        eyeMood = 'curious';
        energyPulse = 0.16 + envGlow * 0.2;
      } else if (timeline < SCENE_RUN_END) {
        // Scene 2 — Physical Sprint Toward Camera with Wide -> Tracking Camera & Slow-Mo Approach
        const p2 = (timeline - SCENE_OPENING_END) / (SCENE_RUN_END - SCENE_OPENING_END);
        envGlow = 1;
        lightSweep = 1;
        const speedCurve = Math.pow(p2, 1.15);
        charZ = lerp(12.8, 1.62, speedCurve);
        camY = lerp(-0.4, -0.35, p2) + Math.sin(timeline * 13) * 0.005;
        camZ = lerp(0, 0.18, p2);
        animState = 'run_camera';
        eyeMood = p2 > 0.72 ? 'mischievous' : 'excited';
        runCycleClock += dt;
        runCycle = runCycleClock;
        energyPulse = 0.34 + p2 * 0.44;
        motionBlurAlpha = allowMotionBlur ? 0.12 + p2 * 0.22 : 0;

        // Footstep sound & ground dust puffs synchronized precisely to each stride plant
        const phase = runCycle * 13.8;
        const stepHalf = Math.floor(phase / Math.PI);
        if (stepHalf !== prevStepHalf) {
          prevStepHalf = stepHalf;
          const proj = project3D(charX, charY, charZ, camX, camY, camZ);
          const proximity = clamp(1 - (charZ - 1.5) / 11.2, 0.18, 1);
          soundEngine.playFootstepThud(proximity);
          const puffCount = isLowTier ? 2 : 5;
          for (let d = 0; d < puffCount; d++) {
            spawnBurst(
              proj.sx / cw + (Math.random() - 0.5) * 0.025,
              proj.sy / ch,
              (Math.random() - 0.5) * 0.16 * proximity,
              -0.05 - Math.random() * 0.11 * proximity,
              (2.4 + Math.random() * 3.4) * proximity,
              0.38 + Math.random() * 0.22,
              d % 2 === 0 ? 'rgba(212,212,216,0.5)' : 'rgba(255,46,76,0.45)',
              'dust'
            );
          }
        }

        // Depth-based peripheral speed streaks
        if (p2 > 0.35 && Math.random() < (isLowTier ? 0.22 : 0.58)) {
          const side = Math.random() < 0.5 ? -1 : 1;
          spawnBurst(
            0.5 + side * (0.28 + Math.random() * 0.22),
            0.2 + Math.random() * 0.65,
            side * (0.42 + Math.random() * 0.38),
            (Math.random() - 0.5) * 0.1,
            1.5 + Math.random() * 2,
            0.22 + Math.random() * 0.12,
            Math.random() < 0.35 ? 'rgba(255,46,76,0.4)' : 'rgba(255,255,255,0.24)',
            'streak'
          );
        }
      } else if (timeline < SCENE_SIGMA_STOP_END) {
        // Scene 3 — Stylish Slide Stop -> Cinematic Face Close-Up & Confident Sigma Head Turn Smirk
        const p3 = (timeline - SCENE_RUN_END) / (SCENE_SIGMA_STOP_END - SCENE_RUN_END);
        envGlow = 1;
        lightSweep = 1;
        charZ = lerp(1.62, 1.24, easeOutCubic(clamp(p3 * 1.9, 0, 1)));

        if (!didSkidSfx) {
          didSkidSfx = true;
          soundEngine.playSlideSkid();
          if (screenShake && !reducedMotion) {
            shakePower = 7.2;
          }
          const proj = project3D(charX, charY, charZ, camX, camY, camZ);
          const burstCount = isLowTier ? 6 : 16;
          for (let i = 0; i < burstCount; i++) {
            spawnBurst(
              proj.sx / cw + (Math.random() - 0.5) * 0.055,
              proj.sy / ch,
              (Math.random() - 0.5) * 0.4,
              -0.05 - Math.random() * 0.2,
              2.8 + Math.random() * 4.2,
              0.55 + Math.random() * 0.32,
              i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#ff2e4c' : '#d4d4d8',
              'dust'
            );
          }
        }

        if (p3 < 0.44) {
          // Controlled Sigma Slide Stop
          animState = 'slide_stop';
          eyeMood = 'excited';
          camY = lerp(-0.35, -0.4, p3 / 0.44);
          camZ = lerp(0.18, 0.24, p3 / 0.44);
          energyPulse = 0.62 * (1 - p3);
        } else {
          // Smooth Push-In Sigma Close-Up: Confident Stance + Slow Head Turn + Playful Smirk
          const cuT = easeInOutCubic((p3 - 0.44) / 0.56);
          animState = 'idle';
          idlePersonality = 'arms_crossed';
          eyeMood = 'mischievous';
          camY = lerp(-0.4, -0.53, cuT);
          camZ = lerp(0.24, 0.6, cuT);
          closeUpDim = cuT;
          // Subtle confident head turn from slight side profile toward camera
          headTilt = lerp(-0.14, 0.03, cuT);
          lookX = lerp(-0.85, 0.15, cuT);
          lookY = -0.1;
          energyPulse = 0.28 + cuT * 0.22;
        }
      } else if (timeline < SCENE_REVEAL_END) {
        // Scene 4 — Particle Gather -> Crimson Energy Sweep -> 3D Titanium Logo Reveal -> Controlled Impact
        const p4 = (timeline - SCENE_SIGMA_STOP_END) / (SCENE_REVEAL_END - SCENE_SIGMA_STOP_END);
        envGlow = 1;
        lightSweep = 1;
        const pullback = easeOutCubic(clamp(p4 * 1.45, 0, 1));
        const targetOffset = cw < 760 ? 0.6 : 0.74;
        charX = lerp(0, targetOffset, pullback);
        charZ = lerp(1.24, 1.36, pullback);
        camY = lerp(-0.53, -0.37, pullback);
        camZ = lerp(0.6, 0.15, pullback);
        closeUpDim = (1 - pullback) * 0.85;
        facing = -1;
        animState = p4 > 0.7 ? 'point_logo' : 'idle';
        idlePersonality = p4 <= 0.7 ? 'arms_crossed' : 'breathe';
        eyeMood = 'mischievous';

        // 1. Gather particles into logo zone before sweep
        if (!gatherSparked && p4 > 0.02) {
          gatherSparked = true;
          const gatherCount = isLowTier ? 8 : 20;
          for (let i = 0; i < gatherCount; i++) {
            const startX = 0.34 + (Math.random() - 0.5) * 0.38;
            const startY = 0.47 + (Math.random() - 0.5) * 0.34;
            spawnBurst(
              startX,
              startY,
              (0.32 - startX) * 1.85,
              (0.46 - startY) * 1.85,
              1.8 + Math.random() * 2.2,
              0.52,
              i % 3 === 0 ? '#fde047' : '#ff2e4c',
              'gather'
            );
          }
        }

        // 2. Crimson energy line sweeps across screen
        energySweep = clamp((p4 - 0.08) / 0.28, 0, 1);
        if (!didSweepSfx && p4 >= 0.08) {
          didSweepSfx = true;
          soundEngine.playLogoSweepWhoosh();
        }

        // 3. Individual 3D Titanium Letters appear smoothly
        logoPhase = easeOutCubic(clamp((p4 - 0.2) / 0.72, 0, 1));
        energyPulse = 0.45 + Math.sin(timeline * 6) * 0.12;

        // 4. Controlled Bass Impact + Metallic Sparks + Anamorphic Flash
        if (!didRevealSfx && p4 >= 0.55) {
          didRevealSfx = true;
          soundEngine.playLogoRevealImpact();
          impactFlashAlpha = 1;
          if (screenShake && !reducedMotion) {
            shakePower = 6.2;
          }
        }
        if (!revealSparked && p4 >= 0.55) {
          revealSparked = true;
          const emberCount = isLowTier ? 10 : 26;
          for (let i = 0; i < emberCount; i++) {
            const ang = (Math.PI * 2 * i) / emberCount + Math.random() * 0.3;
            const spd = 0.14 + Math.random() * 0.3;
            spawnBurst(
              0.32 + (Math.random() - 0.5) * 0.08,
              0.46 + (Math.random() - 0.5) * 0.06,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd * 0.55,
              2.0 + Math.random() * 2.6,
              0.75 + Math.random() * 0.5,
              i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#ff2e4c' : '#ffffff',
              'spark'
            );
          }
        }
        if (p4 > 0.66) {
          glintPhase = (p4 - 0.66) / 0.34;
        }
      } else {
        // Scenes 5 & 6 — Final Composition: Character beside Logo + Original Sweet Voice + Hold
        envGlow = 1;
        lightSweep = 1;
        charX = cw < 760 ? 0.6 : 0.74;
        charZ = 1.36;
        camY = -0.37;
        camZ = 0.15;
        facing = -1;
        logoPhase = 1;

        if (!voiceStartedRef.current) {
          voiceStartedRef.current = true;
          const chosen = introLineRef.current;
          setCaptionText(chosen.text);
          soundEngine.playMascotTap();

          if (voiceEnabled && voiceVolume > 0.01) {
            void bengaliVoiceManager
              .speak({
                owner: 'intro',
                text: chosen.text,
                assetId: chosen.assetId,
                fallbackAssetId: 'logo_shine',
                emotion: chosen.emotion,
                language: chosen.lang,
                volume: voiceVolume,
                isAutoGreeting: true,
                onStart: () => {
                  voiceSpokenRef.current = true;
                  audioBlockedRef.current = false;
                  setTapToUnmuteHint(false);
                },
                onEnd: () => {
                  voiceEndedRef.current = true;
                },
              })
              .then((started) => {
                if (!started && bengaliVoiceManager.getState().status === 'blocked_gesture') {
                  audioBlockedRef.current = true;
                  setTapToUnmuteHint(true);
                  voiceEndedRef.current = true;
                } else if (!started) {
                  voiceEndedRef.current = true;
                }
              });
          } else {
            voiceEndedRef.current = true;
          }
        }

        const isVoiceStillGoing =
          bengaliVoiceManager.isBusy('intro') ||
          (!voiceEndedRef.current && timeline < SCENE_MAX_TOTAL - 0.9);
        const holdStart = isVoiceStillGoing
          ? Math.max(SCENE_INTERACT_MIN_END, timeline + 0.05)
          : SCENE_INTERACT_MIN_END;
        const isFinalHold = timeline >= holdStart;

        animState = isFinalHold ? 'idle' : 'point_logo';
        idlePersonality = isFinalHold ? 'arms_crossed' : 'breathe';
        eyeMood = isFinalHold ? 'mischievous' : introLineRef.current.emotion;
        energyPulse = isFinalHold ? 0.28 + Math.sin(timeline * 3.2) * 0.07 : 0.48;

        // Smooth metallic light reflection sweep across letters during hold
        const glintCycle = ((timeline - SCENE_REVEAL_END) % 2.4) / 1.5;
        glintPhase = glintCycle <= 1.25 ? glintCycle : -1;

        const exitAt = isVoiceStillGoing
          ? SCENE_MAX_TOTAL
          : Math.max(SCENE_INTERACT_MIN_END + 1.2, timeline);
        if (
          (timeline >= SCENE_INTERACT_MIN_END + 1.2 && voiceEndedRef.current) ||
          timeline >= exitAt
        ) {
          finishIntro(false);
        }
      }

      impactFlashAlpha = Math.max(0, impactFlashAlpha - rawDt * 2.1);
      shakePower = Math.max(0, shakePower - rawDt * 22);
      const sxShake = shakePower > 0.1 ? (Math.random() - 0.5) * shakePower * 2 : 0;
      const syShake = shakePower > 0.1 ? (Math.random() - 0.5) * shakePower * 1.4 : 0;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(sxShake, syShake);

      // 1. Dark Luxury Stage + Volumetric Beams + Glossy Floor + Fog
      drawDarkLuxuryStage(timeline, lightSweep, envGlow, camX, camY, camZ, closeUpDim);

      // 2. Background & Midground Particles (Depth-Sorted Bokeh)
      for (let i = 0; i < pool.length; i++) {
        const pt = pool[i];
        if (!pt.active) continue;
        pt.life += rawDt;

        if (pt.kind === 'ambient') {
          pt.x += pt.vx * rawDt;
          pt.y += pt.vy * rawDt;
          if (pt.y < -0.04) {
            pt.y = 1.04;
            pt.x = Math.random();
          }
          if (pt.x < -0.02) pt.x = 1.02;
          if (pt.x > 1.02) pt.x = -0.02;
          const twinkle = 0.42 + 0.58 * Math.sin(timeline * 2.1 + i);
          const bokehFade = pt.depth === 0 ? 0.55 : 1;
          ctx.globalAlpha = pt.alpha * twinkle * bokehFade * (0.22 + envGlow * 0.78);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x * cw, pt.y * ch, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          if (pt.life >= pt.maxLife) {
            pt.active = false;
            continue;
          }
          pt.x += pt.vx * rawDt;
          pt.y += pt.vy * rawDt;
          if (pt.kind === 'dust') {
            pt.vy += 0.16 * rawDt;
            pt.vx *= 0.94;
          }
          const lifeRatio = 1 - pt.life / pt.maxLife;
          ctx.globalAlpha = lifeRatio * (pt.kind === 'streak' ? 0.58 : 0.85);

          if (pt.kind === 'streak') {
            ctx.strokeStyle = pt.color;
            ctx.lineWidth = pt.size;
            ctx.beginPath();
            ctx.moveTo(pt.x * cw, pt.y * ch);
            ctx.lineTo((pt.x - pt.vx * 0.05) * cw, (pt.y - pt.vy * 0.05) * ch);
            ctx.stroke();
          } else {
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(
              pt.x * cw,
              pt.y * ch,
              pt.size * (pt.kind === 'gather' ? lifeRatio : 0.65 + (1 - lifeRatio) * 0.65),
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;

      // 3. Project Existing Character onto 3D Perspective Floor
      const charProj = project3D(charX, charY, charZ, camX, camY, camZ);
      const charRenderScale = clamp((charProj.scale / 36) * 0.34, 0.46, 5.2);
      const mouthOpen = bengaliVoiceManager.tickMouthOpen(rawDt, 'intro');
      const mouthActive =
        mouthOpen > 0.03
          ? mouthOpen
          : voiceStartedRef.current && audioBlockedRef.current && timeline < SCENE_INTERACT_MIN_END
            ? Math.max(0, Math.sin(timeline * 14) * 0.35 + 0.3)
            : 0;

      // Physics scarf trail update (zero-GC reuse)
      const anchorX = charProj.sx - facing * 5 * charRenderScale;
      const anchorY = charProj.sy - 21 * charRenderScale;
      if (!scarfInitialized) {
        for (let i = 0; i < scarfPts.length; i++) {
          scarfPts[i].x = anchorX;
          scarfPts[i].y = anchorY;
          scarfPtsOut[i].x = anchorX;
          scarfPtsOut[i].y = anchorY;
        }
        scarfInitialized = true;
      }
      scarfPts[0].x = anchorX;
      scarfPts[0].y = anchorY;
      scarfPtsOut[0].x = anchorX;
      scarfPtsOut[0].y = anchorY;
      for (let i = 1; i < scarfPts.length; i++) {
        const prev = scarfPts[i - 1];
        const seg = scarfPts[i];
        const windX =
          animState === 'run_camera'
            ? Math.sin(timeline * 14 + i) * 3.2
            : -facing * 3.4 + Math.sin(timeline * 4.2 + i * 0.7) * 2.1;
        const windY = animState === 'run_camera' ? -4.5 : 1.5;
        seg.x += (prev.x + windX * charRenderScale * 0.55 - seg.x) * Math.min(1, rawDt * 16);
        seg.y += (prev.y + windY * charRenderScale * 0.45 - seg.y) * Math.min(1, rawDt * 16);
        scarfPtsOut[i].x = seg.x;
        scarfPtsOut[i].y = seg.y;
      }

      // Glossy Floor Character Reflection (Screen-Space Mirror Pass)
      if (allowReflections && envGlow > 0.25) {
        ctx.save();
        ctx.globalAlpha = (animState === 'idle' ? 0.14 : 0.17) * envGlow;
        ctx.translate(charProj.sx, charProj.sy + 3);
        ctx.scale(1, -0.36);
        drawMascotCharacter(ctx, {
          x: 0,
          y: 0,
          time: timeline,
          facing,
          animState,
          runCycle,
          scaleX: charRenderScale,
          scaleY: charRenderScale,
          gravityScale: 1,
          leanAngle,
          controlsReversed: false,
          allowBloom: false,
          eyeMood,
          idlePersonality,
          energyPulse: energyPulse * 0.4,
          pointDirection: -1,
        });
        ctx.restore();
      }

      // Ground Contact Shadow beneath Boots
      if (allowShadow) {
        const shadowW = 20 * charRenderScale;
        const shadowH = 4.6 * charRenderScale;
        const shGrad = ctx.createRadialGradient(
          charProj.sx,
          charProj.sy + 2,
          1,
          charProj.sx,
          charProj.sy + 2,
          shadowW
        );
        shGrad.addColorStop(0, `rgba(0, 0, 0, ${0.46 + envGlow * 0.36})`);
        shGrad.addColorStop(0.55, `rgba(255, 46, 76, ${0.15 * envGlow})`);
        shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(charProj.sx, charProj.sy + 2, shadowW, shadowH, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (animState === 'slide_stop') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 46, 76, 0.58)';
        ctx.lineWidth = 3 * (charRenderScale / 3);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(charProj.sx - 20, charProj.sy - 26);
        ctx.lineTo(charProj.sx - 5, charProj.sy + 2);
        ctx.moveTo(charProj.sx + 18, charProj.sy - 22);
        ctx.lineTo(charProj.sx + 8, charProj.sy + 2);
        ctx.stroke();
        ctx.restore();
      }

      // Motion-blur ghost echo during high-speed Scene 2 approach
      if (motionBlurAlpha > 0.02) {
        const trailProj = project3D(charX, charY, charZ + 0.52, camX, camY, camZ);
        const trailScale = clamp((trailProj.scale / 36) * 0.34, 0.44, 4.9);
        ctx.save();
        ctx.globalAlpha = motionBlurAlpha;
        drawMascotCharacter(ctx, {
          x: trailProj.sx,
          y: trailProj.sy,
          time: timeline - 0.04,
          facing,
          animState,
          runCycle: Math.max(0, runCycle - 0.03),
          scaleX: trailScale,
          scaleY: trailScale,
          gravityScale: 1,
          leanAngle: 0,
          controlsReversed: false,
          allowBloom: false,
          eyeMood,
          energyPulse: energyPulse * 0.5,
        });
        ctx.restore();
      }

      // Existing Mascot Character (with Crimson Rim + Head Turn + Live Mouth Lip-Sync)
      drawMascotCharacter(ctx, {
        x: charProj.sx,
        y: charProj.sy,
        time: timeline,
        facing,
        animState,
        runCycle,
        scaleX: charRenderScale,
        scaleY: charRenderScale,
        gravityScale: 1,
        leanAngle,
        controlsReversed: false,
        allowBloom,
        scarfPoints: scarfPtsOut,
        headTilt,
        lookX,
        lookY,
        eyeMood,
        idlePersonality,
        energyPulse,
        mouthOpen: mouthActive,
        pointDirection: -1,
      });

      // 4. Dark Luxury 3D Metallic Logo Reveal
      drawSigma3DLogo(logoPhase, energySweep, glintPhase);

      // 5. Cinematic Widescreen Letterbox Bars & Subtle Edge Vignette
      const vigGrad = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.5,
        Math.min(cw, ch) * 0.3,
        cw * 0.5,
        ch * 0.5,
        Math.max(cw, ch) * 0.72
      );
      vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vigGrad.addColorStop(1, `rgba(2, 2, 4, ${0.52 + closeUpDim * 0.25})`);
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, cw, ch);

      const barH = Math.round(clamp(ch * 0.065, 22, 54));
      ctx.fillStyle = '#020203';
      ctx.fillRect(0, 0, cw, barH);
      ctx.fillRect(0, ch - barH, cw, barH);

      // 6. Subtle Studio Film Grain Overlay (pre-baked tiled pattern)
      if (grainPattern) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      }

      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    graphics,
    musicEnabled,
    reducedMotion,
    screenShake,
    sfxEnabled,
    voiceEnabled,
    voiceVolume,
    finishIntro,
  ]);

  return (
    <div
      onPointerDown={handleCanvasPointerDown}
      className={`fixed inset-0 z-50 bg-[#020203] overflow-hidden select-none transition-opacity duration-300 ${
        fadeOutOverlay ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Clean spoken Bengali/English subtitle during Scene 5-6 (zero decorative pills) */}
      {captionText && (
        <div
          className="pointer-events-none fixed inset-x-4 bottom-8 sm:bottom-11 z-20 flex flex-col items-center gap-2 animate-liquid-enter"
          aria-live="polite"
        >
          <p className="max-w-xl text-center px-5 py-2.5 rounded-xl bg-[#07070b]/88 border border-[#ff2e4c]/35 text-zinc-100 text-sm sm:text-base font-bold leading-snug shadow-[0_12px_32px_rgba(0,0,0,0.85)]">
            “{captionText}”
          </p>
          {tapToUnmuteHint && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-medium">
              <Volume2 className="w-3.5 h-3.5" />
              <span>ভয়েস শুনতে স্ক্রিনে ট্যাপ কর</span>
            </span>
          )}
        </div>
      )}

      {/* Accessible Skip Intro button appearing cleanly after Scene 1 starts */}
      {showSkip && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkip();
          }}
          style={{
            top: 'max(14px, env(safe-area-inset-top))',
            right: 'max(16px, env(safe-area-inset-right))',
          }}
          className="fixed z-30 min-h-[44px] px-4 py-2 rounded-xl glass-panel border border-white/20 hover:border-[#ff2e4c]/70 hover:bg-white/10 text-zinc-100 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors animate-liquid-enter whitespace-nowrap shrink-0"
        >
          <span>স্কিপ ইন্ট্রো</span>
          <SkipForward className="w-4 h-4 text-[#ff4d6d] shrink-0" />
        </button>
      )}
    </div>
  );
}
