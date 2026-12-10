import { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, Volume2 } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { drawMascotCharacter, type CharacterAnimState, type EyeMood } from '../game/character';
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
  kind: 'ambient' | 'dust' | 'spark' | 'streak';
}

interface IntroLinePayload {
  text: string;
  emotion: EyeMood;
  lang: 'bn' | 'en';
}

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

const SCENE_OPENING_END = 1.15;
const SCENE_RUN_END = 3.55;
const SCENE_ARRIVAL_END = 4.45;
const SCENE_REVEAL_END = 6.05;
const SCENE_INTERACT_MIN_END = 8.15;
const SCENE_MAX_TOTAL = 10.6;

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

function easeInOutQuad(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function getApiBase(): string {
  try {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env;
    return (env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
  } catch {
    return '';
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
  });

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishIntro = useCallback((immediate = false) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    bengaliVoiceManager.stopByOwner('intro');

    if (immediate) {
      soundEngine.stopMusic(0.32);
      onCompleteRef.current(voiceSpokenRef.current);
      return;
    }

    setFadeOutOverlay(true);
    soundEngine.stopMusic(0.45);
    window.setTimeout(() => {
      onCompleteRef.current(voiceSpokenRef.current);
    }, 380);
  }, []);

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

  // Pre-generate fresh AI Bengali troll line + prefetch exact Puck WAV voice starting at Scene 1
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

      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        try {
          const res = await fetch(`${getApiBase()}/api/home-character/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: abort.signal,
            body: JSON.stringify({
              trigger: 'logo_intro',
              language: lang,
              playerName: playerName.trim() || undefined,
              stats: playerStats ?? { unlockedLevel: 1, totalDeaths: 0, completedCount: 0 },
              recentMessages: [],
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              message?: string;
              emotion?: EyeMood;
              language?: 'bn' | 'en';
            };
            if (data.message && data.message.trim().length > 2) {
              chosen = {
                text: data.message.trim(),
                emotion: data.emotion ?? 'mischievous',
                lang: data.language === 'en' ? 'en' : lang,
              };
            }
          }
        } catch {
          // fallback line stays ready
        }
      }

      if (abort.signal.aborted) return;
      introLineRef.current = chosen;

      if (voiceEnabled && voiceVolume > 0.01) {
        await bengaliVoiceManager.prefetchSpeech({
          text: chosen.text,
          emotion: chosen.emotion,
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

  // Show Skip Intro shortly after Scene 1 begins
  useEffect(() => {
    const t = window.setTimeout(() => setShowSkip(true), 420);
    return () => window.clearTimeout(t);
  }, []);

  // Main 60fps 3D-Perspective Canvas Director Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (musicEnabled) {
      soundEngine.playIntroMusic();
    }

    const perfMode = graphics.performanceMode;
    const maxParticles =
      perfMode || graphics.particleQuality === 'low'
        ? 28
        : graphics.particleQuality === 'medium'
          ? 56
          : 86;
    const allowBloom = graphics.bloom && !perfMode;
    const allowMotionBlur = graphics.motionEffects && !perfMode && !reducedMotion;
    const allowShadow = graphics.shadowQuality !== 'off';

    // Pre-allocated zero-GC particle pool
    const pool: IntroParticle[] = Array.from({ length: maxParticles }, (_, idx) => {
      const isAmbient = idx < Math.floor(maxParticles * 0.42);
      return {
        active: isAmbient,
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.015,
        vy: -0.008 - Math.random() * 0.014,
        size: 1.1 + Math.random() * 2.1,
        alpha: 0.15 + Math.random() * 0.45,
        life: Math.random() * 6,
        maxLife: 4 + Math.random() * 5,
        color:
          idx % 5 === 0
            ? '#fde047'
            : idx % 3 === 0
              ? '#fda4af'
              : idx % 2 === 0
                ? '#ff2e4c'
                : '#e4e4e7',
        kind: 'ambient',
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
          return;
        }
      }
    };

    // Physics scarf tail points in canvas space (6 segments)
    const scarfPts: Array<{ x: number; y: number }> = Array.from({ length: 6 }, () => ({
      x: 0,
      y: 0,
    }));
    let scarfInitialized = false;

    let dpr = 1;
    let cw = 1280;
    let ch = 720;
    const resize = () => {
      const rawDpr = window.devicePixelRatio || 1;
      dpr = Math.min(perfMode ? 1.25 : 1.75, rawDpr);
      cw = Math.max(320, window.innerWidth);
      ch = Math.max(240, window.innerHeight);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    let timeline = reducedMotion ? SCENE_ARRIVAL_END : 0;
    let lastTs = performance.now();
    let prevStepHalf = -1;
    let didSkidSfx = false;
    let didRevealSfx = false;
    let revealSparked = false;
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
      const dz = Math.max(0.45, worldZ - camZ);
      const focal = Math.min(cw * 0.62, ch * 0.92);
      const scale = focal / dz;
      const sx = cw * 0.5 + (worldX - camX) * scale;
      const horizonY = ch * 0.43;
      const sy = horizonY + (worldY - camY) * scale;
      return { sx, sy, scale, dz };
    };

    const drawRunwayEnvironment = (t: number, lightReveal: number, camX: number, camY: number, camZ: number) => {
      // Deep atmospheric night/crimson gradient backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
      skyGrad.addColorStop(0, '#030306');
      skyGrad.addColorStop(0.42, lightReveal > 0.05 ? '#12060e' : '#050509');
      skyGrad.addColorStop(0.55, '#09070f');
      skyGrad.addColorStop(1, '#040407');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cw, ch);

      const horizon = project3D(0, 0, 14, camX, camY, camZ);

      // Distant atmospheric light slowly illuminating Scene 1+
      if (lightReveal > 0.01) {
        const sunRadius = Math.max(cw, ch) * (0.28 + lightReveal * 0.42);
        const sunGrad = ctx.createRadialGradient(
          horizon.sx,
          horizon.sy - ch * 0.02,
          2,
          horizon.sx,
          horizon.sy,
          sunRadius
        );
        sunGrad.addColorStop(0, `rgba(253, 224, 71, ${0.28 * lightReveal})`);
        sunGrad.addColorStop(0.24, `rgba(255, 46, 76, ${0.34 * lightReveal})`);
        sunGrad.addColorStop(0.62, `rgba(136, 19, 55, ${0.14 * lightReveal})`);
        sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, cw, ch);
      }

      // 3D Perspective Runway Floor Plane (z from 14 -> 0.8)
      const farLeft = project3D(-1.9, 0, 14, camX, camY, camZ);
      const farRight = project3D(1.9, 0, 14, camX, camY, camZ);
      const nearLeft = project3D(-1.9, 0, 0.75, camX, camY, camZ);
      const nearRight = project3D(1.9, 0, 0.75, camX, camY, camZ);

      const floorGrad = ctx.createLinearGradient(0, horizon.sy, 0, ch);
      floorGrad.addColorStop(0, `rgba(28, 10, 20, ${0.3 + lightReveal * 0.55})`);
      floorGrad.addColorStop(0.35, `rgba(18, 12, 24, ${0.85})`);
      floorGrad.addColorStop(1, '#07060b');

      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(farLeft.sx, farLeft.sy);
      ctx.lineTo(farRight.sx, farRight.sy);
      ctx.lineTo(nearRight.sx, nearRight.sy);
      ctx.lineTo(nearLeft.sx, nearLeft.sy);
      ctx.closePath();
      ctx.fill();

      // Subtle glowing crimson & gold runway rails
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(255, 46, 76, ${0.16 + lightReveal * 0.42})`;
      ctx.beginPath();
      ctx.moveTo(farLeft.sx, farLeft.sy);
      ctx.lineTo(nearLeft.sx, nearLeft.sy);
      ctx.moveTo(farRight.sx, farRight.sy);
      ctx.lineTo(nearRight.sx, nearRight.sy);
      ctx.stroke();

      // Perspective cross-grid lines creating true speed depth
      for (let z = 1.2; z <= 13.5; z += 1.25) {
        const l = project3D(-1.85, 0, z, camX, camY, camZ);
        const r = project3D(1.85, 0, z, camX, camY, camZ);
        const depthFade = clamp(1 - z / 14, 0.05, 0.55) * (0.3 + lightReveal * 0.7);
        ctx.strokeStyle = `rgba(255, 255, 255, ${depthFade * 0.18})`;
        ctx.lineWidth = Math.max(0.7, 2.2 - z * 0.14);
        ctx.beginPath();
        ctx.moveTo(l.sx, l.sy);
        ctx.lineTo(r.sx, r.sy);
        ctx.stroke();
      }

      // Soft horizon atmospheric fog band
      const fogGrad = ctx.createLinearGradient(0, horizon.sy - ch * 0.12, 0, horizon.sy + ch * 0.14);
      fogGrad.addColorStop(0, 'rgba(6, 6, 10, 0)');
      fogGrad.addColorStop(0.5, `rgba(24, 12, 22, ${0.65 - lightReveal * 0.2})`);
      fogGrad.addColorStop(1, 'rgba(6, 6, 10, 0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizon.sy - ch * 0.12, cw, ch * 0.26);

      // Subtle drifting foreground mist
      const driftX = Math.sin(t * 0.65) * cw * 0.06;
      const mist = ctx.createRadialGradient(
        cw * 0.5 + driftX,
        ch * 0.85,
        20,
        cw * 0.5 + driftX,
        ch * 0.85,
        cw * 0.55
      );
      mist.addColorStop(0, 'rgba(255, 46, 76, 0.09)');
      mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, ch * 0.45, cw, ch * 0.55);
    };

    const drawDevilCrownCanvas = (cx: number, cy: number, unitScale: number, revealAlpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(unitScale, unitScale);
      ctx.globalAlpha = revealAlpha;

      const crownGrad = ctx.createLinearGradient(0, 4, 72, 32);
      crownGrad.addColorStop(0, '#fef08a');
      crownGrad.addColorStop(0.35, '#ff2e4c');
      crownGrad.addColorStop(0.75, '#be123c');
      crownGrad.addColorStop(1, '#581c87');

      ctx.fillStyle = '#16060f';
      ctx.strokeStyle = '#ff2e4c';
      ctx.lineWidth = 1.4;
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
      ctx.moveTo(5, 26);
      ctx.lineTo(15, 9);
      ctx.lineTo(26, 24);
      ctx.lineTo(38, 7);
      ctx.lineTo(50, 24);
      ctx.lineTo(61, 9);
      ctx.lineTo(71, 26);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#270a18';
      ctx.fillRect(2, 33, 72, 3.2);
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(4, 33.5, 44, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(50, 33.5, 22, 2);
      ctx.restore();
    };

    const draw3DMetallicLogo = (t: number, revealProgress: number, glintPhase: number) => {
      if (revealProgress <= 0.01) return;

      const compact = cw < 760;
      const logoLeft = compact ? cw * 0.065 : cw * 0.11;
      const logoCenterY = ch * 0.48;
      const bnSize = clamp(cw * (compact ? 0.088 : 0.076), 44, 102);
      const enSize = Math.round(bnSize * 0.25);

      // Measure full Bengali text width for centered glow & glint placement
      ctx.save();
      ctx.font = `700 ${bnSize}px "Hind Siliguri", sans-serif`;
      const clusterWidths = BN_LOGO_CLUSTERS.map((c) => ctx.measureText(c).width);
      const totalBnWidth = clusterWidths.reduce((a, b) => a + b, 0);
      const logoCenterX = logoLeft + totalBnWidth * 0.5;
      ctx.restore();

      // Radial crimson + subtle golden aura behind revealed logo
      const auraAlpha = clamp(revealProgress * 1.3, 0, 1);
      const auraR = Math.max(totalBnWidth * 0.8, bnSize * 2.4);
      const aura = ctx.createRadialGradient(
        logoCenterX,
        logoCenterY - bnSize * 0.15,
        10,
        logoCenterX,
        logoCenterY - bnSize * 0.15,
        auraR
      );
      aura.addColorStop(0, `rgba(255, 46, 76, ${0.42 * auraAlpha})`);
      aura.addColorStop(0.45, `rgba(250, 204, 21, ${0.14 * auraAlpha})`);
      aura.addColorStop(0.75, `rgba(136, 19, 55, ${0.12 * auraAlpha})`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      if (allowBloom) ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(logoCenterX, logoCenterY - bnSize * 0.15, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Devil-Crown emblem above first cluster
      const crownReveal = easeOutBack(clamp(revealProgress * 2.2, 0, 1));
      drawDevilCrownCanvas(
        logoLeft + 2,
        logoCenterY - bnSize * 1.15 - (1 - crownReveal) * 16,
        (bnSize / 80) * 0.96,
        clamp(revealProgress * 2.4, 0, 1)
      );

      // Letter-by-letter 3D Metallic "মাথা গরম"
      let cursorX = logoLeft;
      const totalClusters = BN_LOGO_CLUSTERS.length;
      for (let i = 0; i < totalClusters; i++) {
        const chText = BN_LOGO_CLUSTERS[i];
        const cwGlyph = clusterWidths[i];
        const delay = (i / totalClusters) * 0.62;
        const localT = clamp((revealProgress - delay) / 0.36, 0, 1);
        if (localT > 0.01 && chText !== ' ') {
          const popScale = lerp(1.38, 1, easeOutBack(localT));
          const dropY = (1 - easeOutCubic(localT)) * -24;
          const glyphAlpha = clamp(localT * 1.7, 0, 1);

          ctx.save();
          ctx.translate(cursorX + cwGlyph * 0.5, logoCenterY + dropY);
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = glyphAlpha;
          ctx.font = `700 ${bnSize}px "Hind Siliguri", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';

          // Multi-layer 3D obsidian + deep crimson extrusion shadow stack
          const depthOffsets = [6.5, 4.8, 3.2, 1.6];
          const depthColors = ['#060205', '#1d040e', '#3d081d', '#6b0f2d'];
          for (let d = 0; d < depthOffsets.length; d++) {
            const off = depthOffsets[d] * (bnSize / 80);
            ctx.fillStyle = depthColors[d];
            if (d === 0) {
              ctx.lineWidth = Math.max(2.5, bnSize * 0.055);
              ctx.strokeStyle = '#040104';
              ctx.strokeText(chText, off * 0.7, off);
            }
            ctx.fillText(chText, off * 0.7, off);
          }

          // Primary metallic crimson + golden highlight gradient fill
          const faceGrad = ctx.createLinearGradient(0, -bnSize * 0.75, 0, bnSize * 0.16);
          faceGrad.addColorStop(0, '#fff7ed');
          faceGrad.addColorStop(0.14, '#fde047'); // subtle golden top edge glint
          faceGrad.addColorStop(0.32, '#ff2e4c');
          faceGrad.addColorStop(0.68, '#be123c');
          faceGrad.addColorStop(1, '#3b0716');

          if (allowShadow) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 6;
          }
          ctx.fillStyle = faceGrad;
          ctx.fillText(chText, 0, 0);

          // Silver-crimson metallic rim stroke
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.lineWidth = Math.max(1, bnSize * 0.018);
          const rimGrad = ctx.createLinearGradient(-cwGlyph * 0.5, -bnSize * 0.7, cwGlyph * 0.5, 0);
          rimGrad.addColorStop(0, '#fef08a');
          rimGrad.addColorStop(0.45, '#ffffff');
          rimGrad.addColorStop(1, '#fda4af');
          ctx.strokeStyle = rimGrad;
          ctx.strokeText(chText, 0, 0);

          // Metallic reflection sweep across glyph during Scenes 5-6
          if (glintPhase > -0.2 && glintPhase < 1.3) {
            const sweepCenter = lerp(-totalBnWidth * 0.15, totalBnWidth * 1.15, glintPhase);
            const relPos = cursorX + cwGlyph * 0.5 - logoLeft;
            const dist = Math.abs(relPos - sweepCenter);
            const glintStrength = clamp(1 - dist / (bnSize * 1.1), 0, 1);
            if (glintStrength > 0.02) {
              ctx.fillStyle = `rgba(255, 251, 235, ${glintStrength * 0.65})`;
              ctx.fillText(chText, 0, 0);
            }
          }

          ctx.restore();
        }
        cursorX += cwGlyph;
      }

      // Subtitle "MATHA GOROM" revealed letter-by-letter right below Bengali title
      const subProg = clamp((revealProgress - 0.52) / 0.45, 0, 1);
      if (subProg > 0.01) {
        const wingWidth = clamp((bnSize * 0.42) * easeOutCubic(subProg), 0, 46);
        const subY = logoCenterY + bnSize * 0.36;
        ctx.save();
        ctx.fillStyle = '#ff2e4c';
        ctx.fillRect(logoLeft + 2, subY - enSize * 0.36, wingWidth, Math.max(2, enSize * 0.11));

        ctx.font = `800 ${enSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'alphabetic';
        let sx = logoLeft + wingWidth + enSize * 0.65;
        const tracking = enSize * 0.34;
        for (let i = 0; i < EN_LOGO_CHARS.length; i++) {
          const chEn = EN_LOGO_CHARS[i];
          const chT = clamp((subProg - (i / EN_LOGO_CHARS.length) * 0.55) / 0.45, 0, 1);
          const chW = ctx.measureText(chEn).width;
          if (chT > 0.02 && chEn !== ' ') {
            ctx.save();
            ctx.globalAlpha = clamp(chT * 1.5, 0, 1);
            ctx.fillStyle = '#180710';
            ctx.fillText(chEn, sx + 1.5, subY + 2 + (1 - easeOutCubic(chT)) * 8);
            const chromeGrad = ctx.createLinearGradient(sx, subY - enSize * 0.8, sx, subY);
            chromeGrad.addColorStop(0, '#fef9c3');
            chromeGrad.addColorStop(0.5, '#ffffff');
            chromeGrad.addColorStop(1, '#fda4af');
            ctx.fillStyle = chromeGrad;
            ctx.fillText(chEn, sx, subY + (1 - easeOutCubic(chT)) * 8);
            ctx.restore();
          }
          sx += chW + tracking;
        }

        // Trailing brushed metallic bar
        const tailBarW = clamp((totalBnWidth - (sx - logoLeft)) * easeOutCubic(subProg), 0, 90);
        if (tailBarW > 6) {
          ctx.globalAlpha = subProg * 0.8;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx + enSize * 0.25, subY - enSize * 0.36, tailBarW, Math.max(1.8, enSize * 0.1));
        }
        ctx.restore();
      }
    };

    const tick = (nowTs: number) => {
      if (finishedRef.current) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      timeline += dt;

      // Determine camera, character 3D world position, pose & effects across Scenes 1-6
      let camX = 0;
      let camY = -0.38;
      let camZ = 0;

      let charX = 0;
      const charY = 0; // grounded on runway y=0
      let charZ = 12.2;
      let facing: 1 | -1 = 1;
      let animState: CharacterAnimState = 'idle';
      let eyeMood: EyeMood = 'calm';
      let runCycle = 0;
      let leanAngle = 0;
      let energyPulse = 0.18;
      let lightReveal = 0;
      let logoRevealProgress = 0;
      let glintPhase = -1;
      let motionBlurAlpha = 0;

      if (timeline < SCENE_OPENING_END) {
        // Scene 1 — Cinematic Opening
        const p1 = timeline / SCENE_OPENING_END;
        lightReveal = easeInOutQuad(p1);
        camY = lerp(-0.54, -0.4, easeOutCubic(p1));
        charZ = 12.2;
        animState = 'idle';
        eyeMood = 'curious';
        energyPulse = 0.22 + Math.sin(timeline * 4) * 0.1;
      } else if (timeline < SCENE_RUN_END) {
        // Scene 2 — Character Running physically toward camera
        const p2 = (timeline - SCENE_OPENING_END) / (SCENE_RUN_END - SCENE_OPENING_END);
        lightReveal = 1;
        const speedCurve = Math.pow(p2, 1.18);
        charZ = lerp(12.2, 1.48, speedCurve);
        camY = lerp(-0.4, -0.34, p2) + Math.sin(timeline * 14) * 0.006;
        camZ = lerp(0, 0.16, p2);
        animState = 'run_camera';
        eyeMood = 'excited';
        runCycle = timeline - SCENE_OPENING_END;
        energyPulse = 0.35 + p2 * 0.45;
        motionBlurAlpha = allowMotionBlur ? 0.14 + p2 * 0.2 : 0;

        // Real footstep ground impact sync (foot plants at each half-pi cycle of sin(phase))
        const phase = runCycle * 13.8;
        const stepHalf = Math.floor(phase / Math.PI);
        if (stepHalf !== prevStepHalf) {
          prevStepHalf = stepHalf;
          const proj = project3D(charX, charY, charZ, camX, camY, camZ);
          const proximity = clamp(1 - (charZ - 1.4) / 11, 0.15, 1);
          soundEngine.playFootstepThud(proximity);
          const puffCount = perfMode ? 2 : 5;
          for (let d = 0; d < puffCount; d++) {
            spawnBurst(
              proj.sx / cw + (Math.random() - 0.5) * 0.025,
              proj.sy / ch,
              (Math.random() - 0.5) * 0.18 * proximity,
              -0.05 - Math.random() * 0.12 * proximity,
              (2.5 + Math.random() * 3.5) * proximity,
              0.38 + Math.random() * 0.22,
              d % 2 === 0 ? 'rgba(228,228,231,0.55)' : 'rgba(255,46,76,0.45)',
              'dust'
            );
          }
        }

        // Subtle radial speed-blur streaks as character rushes foreground
        if (p2 > 0.32 && Math.random() < (perfMode ? 0.25 : 0.6)) {
          const side = Math.random() < 0.5 ? -1 : 1;
          spawnBurst(
            0.5 + side * (0.28 + Math.random() * 0.22),
            0.2 + Math.random() * 0.65,
            side * (0.45 + Math.random() * 0.4),
            (Math.random() - 0.5) * 0.12,
            1.6 + Math.random() * 2,
            0.22 + Math.random() * 0.12,
            Math.random() < 0.35 ? 'rgba(255,46,76,0.42)' : 'rgba(255,255,255,0.28)',
            'streak'
          );
        }
      } else if (timeline < SCENE_ARRIVAL_END) {
        // Scene 3 — Dramatic Sliding Stop + Mischievous Face-off
        const p3 = (timeline - SCENE_RUN_END) / (SCENE_ARRIVAL_END - SCENE_RUN_END);
        lightReveal = 1;
        charZ = lerp(1.48, 1.18, easeOutCubic(clamp(p3 * 1.45, 0, 1)));
        camY = lerp(-0.34, -0.37, p3);
        camZ = 0.16;

        if (!didSkidSfx) {
          didSkidSfx = true;
          soundEngine.playSlideSkid();
          if (screenShake && !reducedMotion) {
            shakePower = 7.5;
          }
          const proj = project3D(charX, charY, charZ, camX, camY, camZ);
          const burstCount = perfMode ? 6 : 14;
          for (let i = 0; i < burstCount; i++) {
            spawnBurst(
              proj.sx / cw + (Math.random() - 0.5) * 0.05,
              proj.sy / ch,
              (Math.random() - 0.5) * 0.42,
              -0.06 - Math.random() * 0.22,
              3 + Math.random() * 4.5,
              0.55 + Math.random() * 0.3,
              i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#ff4d6d' : '#d4d4d8',
              'dust'
            );
          }
        }

        if (p3 < 0.62) {
          animState = 'slide_stop';
          eyeMood = 'excited';
          energyPulse = 0.65 * (1 - p3);
        } else {
          animState = 'idle';
          eyeMood = 'mischievous';
          energyPulse = 0.32;
        }
      } else if (timeline < SCENE_REVEAL_END) {
        // Scene 4 — Character steps right; Logo "মাথা গরম" reveals letter-by-letter
        const p4 = (timeline - SCENE_ARRIVAL_END) / (SCENE_REVEAL_END - SCENE_ARRIVAL_END);
        lightReveal = 1;
        const targetOffset = cw < 760 ? 0.58 : 0.72;
        charX = lerp(0, targetOffset, easeOutCubic(clamp(p4 * 1.5, 0, 1)));
        charZ = lerp(1.18, 1.32, easeOutCubic(p4));
        camY = -0.37;
        camZ = 0.16;
        facing = -1;
        animState = p4 > 0.75 ? 'point_logo' : 'idle';
        eyeMood = 'mischievous';
        logoRevealProgress = easeOutCubic(clamp((p4 - 0.08) / 0.88, 0, 1));
        energyPulse = 0.48 + Math.sin(timeline * 6) * 0.15;

        if (!didRevealSfx) {
          didRevealSfx = true;
          soundEngine.playLogoRevealImpact();
          if (screenShake && !reducedMotion) {
            shakePower = 5;
          }
        }
        if (!revealSparked && p4 > 0.18) {
          revealSparked = true;
          const emberCount = perfMode ? 8 : 22;
          for (let i = 0; i < emberCount; i++) {
            const ang = (Math.PI * 2 * i) / emberCount + Math.random() * 0.3;
            const spd = 0.12 + Math.random() * 0.28;
            spawnBurst(
              0.32 + (Math.random() - 0.5) * 0.08,
              0.46 + (Math.random() - 0.5) * 0.06,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd * 0.6,
              2.2 + Math.random() * 3,
              0.8 + Math.random() * 0.55,
              i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#ff2e4c' : '#ffffff',
              'spark'
            );
          }
        }
      } else {
        // Scene 5 (Character + Logo Interaction + AI Bengali Voice) -> Scene 6 (Hold & Transition)
        lightReveal = 1;
        charX = cw < 760 ? 0.58 : 0.72;
        charZ = 1.32;
        camY = -0.37;
        camZ = 0.16;
        facing = -1;
        logoRevealProgress = 1;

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
        const holdStart = isVoiceStillGoing ? Math.max(SCENE_INTERACT_MIN_END, timeline + 0.05) : SCENE_INTERACT_MIN_END;
        const isScene6 = timeline >= holdStart;

        animState = isScene6 ? 'idle' : 'point_logo';
        eyeMood = isScene6 ? 'calm' : introLineRef.current.emotion;
        energyPulse = isScene6 ? 0.28 + Math.sin(timeline * 3.5) * 0.08 : 0.52;

        // Glint light sweep across "মাথা গরম" during Scene 5 & Scene 6
        const glintCycle = ((timeline - SCENE_REVEAL_END) % 2.4) / 1.5;
        glintPhase = glintCycle <= 1.2 ? glintCycle : -1;

        const exitAt = isVoiceStillGoing ? SCENE_MAX_TOTAL : Math.max(SCENE_INTERACT_MIN_END + 1.05, timeline);
        if ((timeline >= SCENE_INTERACT_MIN_END + 1.05 && voiceEndedRef.current) || timeline >= exitAt) {
          finishIntro(false);
        }
      }

      // Compute camera shake
      shakePower = Math.max(0, shakePower - dt * 20);
      const sxShake = shakePower > 0.1 ? (Math.random() - 0.5) * shakePower * 2 : 0;
      const syShake = shakePower > 0.1 ? (Math.random() - 0.5) * shakePower * 1.4 : 0;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(sxShake, syShake);

      // 1. Dark atmospheric runway + horizon illumination + depth grid
      drawRunwayEnvironment(timeline, lightReveal, camX, camY, camZ);

      // 2. Ambient & Burst Particles
      for (let i = 0; i < pool.length; i++) {
        const pt = pool[i];
        if (!pt.active) continue;
        pt.life += dt;

        if (pt.kind === 'ambient') {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.y < -0.04) {
            pt.y = 1.04;
            pt.x = Math.random();
          }
          if (pt.x < -0.02) pt.x = 1.02;
          if (pt.x > 1.02) pt.x = -0.02;
          const twinkle = 0.45 + 0.55 * Math.sin(timeline * 2.2 + i);
          ctx.globalAlpha = pt.alpha * twinkle * (0.25 + lightReveal * 0.75);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x * cw, pt.y * ch, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          if (pt.life >= pt.maxLife) {
            pt.active = false;
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.kind === 'dust') {
            pt.vy += 0.18 * dt;
            pt.vx *= 0.94;
          }
          const lifeRatio = 1 - pt.life / pt.maxLife;
          ctx.globalAlpha = lifeRatio * (pt.kind === 'streak' ? 0.65 : 0.85);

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
            ctx.arc(pt.x * cw, pt.y * ch, pt.size * (0.65 + (1 - lifeRatio) * 0.7), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;

      // 3. Project Existing Character onto 3D Perspective Runway
      const charProj = project3D(charX, charY, charZ, camX, camY, camZ);
      // Natural mascot unit height ~40px, scale smoothly with perspective projection
      const charRenderScale = clamp((charProj.scale / 36) * 0.34, 0.48, 4.9);

      // Ground contact shadow + Scene 3 slide skid glow marks
      if (allowShadow) {
        const shadowW = 19 * charRenderScale;
        const shadowH = 4.6 * charRenderScale;
        const shGrad = ctx.createRadialGradient(
          charProj.sx,
          charProj.sy + 2,
          1,
          charProj.sx,
          charProj.sy + 2,
          shadowW
        );
        shGrad.addColorStop(0, `rgba(0, 0, 0, ${0.42 + lightReveal * 0.34})`);
        shGrad.addColorStop(0.55, `rgba(255, 46, 76, ${0.14 * lightReveal})`);
        shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(charProj.sx, charProj.sy + 2, shadowW, shadowH, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (animState === 'slide_stop') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 46, 76, 0.55)';
        ctx.lineWidth = 3 * (charRenderScale / 3);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(charProj.sx - 18, charProj.sy - 28);
        ctx.lineTo(charProj.sx - 5, charProj.sy + 2);
        ctx.moveTo(charProj.sx + 18, charProj.sy - 24);
        ctx.lineTo(charProj.sx + 8, charProj.sy + 2);
        ctx.stroke();
        ctx.restore();
      }

      // Physics scarf trail anchored behind mascot neck
      const anchorX = charProj.sx - facing * 5 * charRenderScale;
      const anchorY = charProj.sy - 21 * charRenderScale;
      if (!scarfInitialized) {
        for (let i = 0; i < scarfPts.length; i++) {
          scarfPts[i].x = anchorX;
          scarfPts[i].y = anchorY;
        }
        scarfInitialized = true;
      }
      scarfPts[0].x = anchorX;
      scarfPts[0].y = anchorY;
      for (let i = 1; i < scarfPts.length; i++) {
        const prev = scarfPts[i - 1];
        const seg = scarfPts[i];
        const windX =
          animState === 'run_camera'
            ? Math.sin(timeline * 14 + i) * 3.2
            : -facing * 3.5 + Math.sin(timeline * 4.5 + i * 0.7) * 2.2;
        const windY = animState === 'run_camera' ? -4.5 : 1.6;
        seg.x += (prev.x + windX * charRenderScale * 0.55 - seg.x) * Math.min(1, dt * 16);
        seg.y += (prev.y + windY * charRenderScale * 0.45 - seg.y) * Math.min(1, dt * 16);
      }

      // Subtle motion-blur echo ghost during high-speed Scene 2 approach
      if (motionBlurAlpha > 0.02) {
        const trailProj = project3D(charX, charY, charZ + 0.52, camX, camY, camZ);
        const trailScale = clamp((trailProj.scale / 36) * 0.34, 0.45, 4.7);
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

      // Actual Existing Game Mascot
      const mouthOpen = bengaliVoiceManager.tickMouthOpen(dt, 'intro');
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
        scarfPoints: scarfPts.map((pt) => ({ ...pt })),
        eyeMood,
        energyPulse,
        mouthOpen:
          mouthOpen > 0.03
            ? mouthOpen
            : voiceStartedRef.current && audioBlockedRef.current && timeline < SCENE_INTERACT_MIN_END
              ? Math.max(0, Math.sin(timeline * 14) * 0.35 + 0.3)
              : 0,
        pointDirection: -1,
      });

      // 4. Revealed 3D Metallic "মাথা গরম" + "MATHA GOROM" Logo
      draw3DMetallicLogo(timeline, logoRevealProgress, glintPhase);

      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [graphics, musicEnabled, perfModeOrUnset(graphics), reducedMotion, screenShake, sfxEnabled, voiceEnabled, voiceVolume, finishIntro]);

  return (
    <div
      onPointerDown={handleCanvasPointerDown}
      className={`fixed inset-0 z-50 bg-[#040407] overflow-hidden select-none transition-opacity duration-300 ${
        fadeOutOverlay ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Clean spoken troll subtitle caption during Scene 5 & 6 (no decorative pill badges) */}
      {captionText && (
        <div
          className="pointer-events-none fixed inset-x-4 bottom-6 sm:bottom-9 z-20 flex flex-col items-center gap-2 animate-liquid-enter"
          aria-live="polite"
        >
          <p className="max-w-xl text-center px-5 py-2.5 rounded-xl bg-[#090912]/86 border border-[#ff2e4c]/35 text-zinc-100 text-sm sm:text-base font-bold leading-snug shadow-[0_12px_32px_rgba(0,0,0,0.85)]">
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

      {/* Accessible Skip Intro button appearing smoothly after Scene 1 opening */}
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
          className="fixed z-30 min-h-[44px] px-4 py-2 rounded-xl glass-panel border border-white/20 hover:border-[#ff2e4c]/70 hover:bg-white/10 text-zinc-100 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors animate-liquid-enter"
        >
          <span>স্কিপ ইন্ট্রো</span>
          <SkipForward className="w-4 h-4 text-[#ff4d6d] shrink-0" />
        </button>
      )}
    </div>
  );
}

function perfModeOrUnset(g: GraphicsSettings): boolean {
  return g.performanceMode;
}
