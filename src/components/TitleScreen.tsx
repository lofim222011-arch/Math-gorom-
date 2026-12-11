import { Play, Grid, Settings, Info } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  drawMascotCharacter,
  type CharacterAnimState,
} from '../game/character';
import { homeCharacterBrain } from '../game/homeCharacterBrain';
import { homeVoiceEngine } from '../game/homeVoiceEngine';
import { soundEngine } from '../game/audio';
import type { GraphicsPreset, VoiceLanguageMode } from '../game/types';
import { LegendaryLogo } from './LegendaryLogo';

interface TitleScreenProps {
  playerName: string;
  playerStats?: {
    unlockedLevel: number;
    totalDeaths: number;
    completedCount: number;
  };
  musicEnabled: boolean;
  voiceEnabled: boolean;
  voiceLanguage: VoiceLanguageMode;
  voiceVolume: number;
  graphicsPreset?: GraphicsPreset;
  returningFromGame?: boolean;
  suppressInitialGreeting?: boolean;
  onStart: () => void;
  onOpenLevelSelect: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

interface ButtonRipple {
  id: number;
  x: number;
  y: number;
}

interface CanvasRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface TouchSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const BACKDROP_URL = '/src/assets/images/matha_gorom_title_backdrop_1795878804746.jpg';

function LiquidButton({
  onClick,
  onPointerEnter,
  className,
  rippleColor = 'rgba(255, 255, 255, 0.35)',
  ariaLabel,
  children,
}: {
  onClick: () => void;
  onPointerEnter?: () => void;
  className: string;
  rippleColor?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const [ripples, setRipples] = useState<ButtonRipple[]>([]);
  const nextIdRef = useRef(0);

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = nextIdRef.current++;
    setRipples((prev) => [...prev.slice(-2), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerEnter={onPointerEnter}
      onClick={() => {
        soundEngine.unlock();
        soundEngine.playUiClick();
        onClick();
      }}
      aria-label={ariaLabel}
      className={`relative overflow-hidden liquid-btn cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff2e4c] ${className}`}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            width: '120px',
            height: '120px',
            background: `radial-gradient(circle, ${rippleColor} 0%, transparent 70%)`,
          }}
          className="pointer-events-none absolute rounded-full animate-button-ripple"
        />
      ))}
      <span className="relative z-10 flex items-center justify-between w-full gap-2">
        {children}
      </span>
    </button>
  );
}

export function TitleScreen({
  playerName,
  playerStats,
  musicEnabled,
  voiceEnabled,
  voiceLanguage,
  voiceVolume,
  graphicsPreset = 'high',
  returningFromGame = false,
  suppressInitialGreeting = false,
  onStart,
  onOpenLevelSelect,
  onOpenSettings,
  onOpenAbout,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [mascotQuip, setMascotQuip] = useState<string | null>(null);
  const [logoSyncPulse, setLogoSyncPulse] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  const lang = homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage);
  const isEn = lang === 'en';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.68, y: 0.5, targetX: 0.68, targetY: 0.5 });
  const mascotBoundsRef = useRef({ x: 0, y: 0, r: 90 });
  const ripplesRef = useRef<CanvasRipple[]>([]);
  const sparksRef = useRef<TouchSpark[]>([]);
  const quipTimeoutRef = useRef<number | null>(null);
  const navTimeoutRef = useRef<number | null>(null);
  const greetTimeoutRef = useRef<number | null>(null);
  const graphicsPresetRef = useRef<GraphicsPreset>(graphicsPreset);
  graphicsPresetRef.current = graphicsPreset;

  const showMascotQuip = useCallback((text: string, durationMs = 2600) => {
    setMascotQuip(text);
    if (quipTimeoutRef.current) window.clearTimeout(quipTimeoutRef.current);
    quipTimeoutRef.current = window.setTimeout(() => setMascotQuip(null), durationMs);
  }, []);

  useEffect(() => {
    homeVoiceEngine.setConfig({
      enabled: voiceEnabled,
      language: voiceLanguage,
      volume: voiceVolume,
    });
  }, [voiceEnabled, voiceLanguage, voiceVolume]);

  useEffect(() => {
    homeCharacterBrain.setContext(playerName, playerStats);
  }, [playerName, playerStats]);

  // Home Screen Character Brain + Offline Sweet Voice Lifecycle
  useEffect(() => {
    homeCharacterBrain.start();
    homeCharacterBrain.setContext(playerName, playerStats);
    homeVoiceEngine.activate();
    homeVoiceEngine.setConfig({
      enabled: voiceEnabled,
      language: voiceLanguage,
      volume: voiceVolume,
    });

    const unsubVoice = homeVoiceEngine.subscribe((res) => {
      showMascotQuip(res.text, 3200);
      homeCharacterBrain.syncVoiceCue(res.line.emotion, res.line.poseHint);
    });

    if (!suppressInitialGreeting) {
      greetTimeoutRef.current = window.setTimeout(() => {
        if (homeVoiceEngine.isHomeActive()) {
          void homeCharacterBrain.triggerAIGreeting(returningFromGame);
        }
      }, returningFromGame ? 360 : 600);
    }

    return () => {
      if (greetTimeoutRef.current) {
        window.clearTimeout(greetTimeoutRef.current);
        greetTimeoutRef.current = null;
      }
      unsubVoice();
      homeVoiceEngine.deactivate();
      homeCharacterBrain.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (musicEnabled) {
      soundEngine.playMenuMusic();
    }
    const unlockOnGesture = (ev: Event) => {
      soundEngine.unlock();
      if (musicEnabled) {
        soundEngine.playMenuMusic();
      }
      const tgt = ev.target as HTMLElement | null;
      if (tgt && tgt.closest('[data-start-game="true"]')) return;
      homeVoiceEngine.onFirstGestureUnlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [musicEnabled]);

  const navigateWithTransition = useCallback((cb: () => void) => {
    homeVoiceEngine.deactivate();
    homeCharacterBrain.stop();
    if (navTimeoutRef.current) {
      window.clearTimeout(navTimeoutRef.current);
    }
    setTransitioning(true);
    navTimeoutRef.current = window.setTimeout(() => {
      setTransitioning(false);
      cb();
    }, 140);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'A') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playUiClick();
        navigateWithTransition(onStart);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (quipTimeoutRef.current) window.clearTimeout(quipTimeoutRef.current);
      if (navTimeoutRef.current) window.clearTimeout(navTimeoutRef.current);
    };
  }, [onStart, navigateWithTransition]);

  // High-End 3D-Inspired Stage & Mascot Canvas Loop (60fps optimized for Android)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const embers = Array.from({ length: 28 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.0 + Math.random() * 1.9,
      s: 0.018 + Math.random() * 0.04,
      drift: (Math.random() - 0.5) * 0.014,
      a: 0.2 + Math.random() * 0.45,
      col: idx % 3 === 0 ? '#ff2e4c' : idx % 3 === 1 ? '#a855f7' : '#22ff88',
    }));

    const orbitParticles = Array.from({ length: 7 }, (_, idx) => ({
      angle: (idx * Math.PI * 2) / 7,
      radiusX: 46 + (idx % 3) * 14,
      radiusY: 16 + (idx % 2) * 7,
      speed: 0.72 + (idx % 3) * 0.2,
      col: idx % 2 === 0 ? '#a855f7' : '#22ff88',
    }));

    const scarf = Array.from({ length: 6 }, (_, i) => ({ x: -i * 6, y: 0 }));

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      const preset = graphicsPresetRef.current;
      const isLowGraphics = preset === 'low';
      const maxDpr = isLowGraphics ? 1.15 : preset === 'medium' ? 1.35 : 1.65;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      pointerRef.current.x += (pointerRef.current.targetX - pointerRef.current.x) * Math.min(1, dt * 4.8);
      pointerRef.current.y += (pointerRef.current.targetY - pointerRef.current.y) * Math.min(1, dt * 4.8);

      const brainCmd = homeCharacterBrain.tick(dt, elapsed);
      const speechState = homeVoiceEngine.tickSpeech(dt);
      if (brainCmd.quip) {
        showMascotQuip(brainCmd.quip, 2500);
      }
      const boost = Math.max(
        brainCmd.energyPulse,
        speechState.isSpeaking ? 0.35 + speechState.mouthOpen * 0.35 : 0
      );

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const px = (pointerRef.current.x - 0.5) * 24;
      const py = (pointerRef.current.y - 0.5) * 12;

      const isCompactLandscape = ch < 470;
      const isWideDesktop = cw >= 960 && ch >= 520;
      const stageX = (isCompactLandscape ? cw * 0.77 : cw * 0.74) - px * 0.55;
      const stageY = (isCompactLandscape ? ch * 0.77 : ch * 0.73) - py * 0.35;
      const charScale = isWideDesktop
        ? Math.min(4.25, Math.max(3.25, cw / 335))
        : isCompactLandscape
          ? Math.max(2.2, Math.min(2.9, ch / 142))
          : Math.max(2.65, Math.min(3.45, ch / 168));

      mascotBoundsRef.current = {
        x: stageX,
        y: stageY - 16 * charScale,
        r: Math.max(72, 27 * charScale),
      };

      // Perspective 3D horizon deck lines (subtle obsidian architectural depth)
      if (!isLowGraphics) {
        const horizonY = stageY - 10;
        ctx.save();
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.08)';
        ctx.lineWidth = 1;
        for (let i = -5; i <= 5; i++) {
          const topX = stageX + i * 38;
          const botX = stageX + i * 165;
          ctx.beginPath();
          ctx.moveTo(topX, horizonY);
          ctx.lineTo(botX, ch);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255, 46, 76, 0.08)';
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(cw, horizonY);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle drifting atmospheric nebula behind pedestal
      const fogShift = Math.sin(elapsed * 0.35) * 32;
      const mistGrad = ctx.createRadialGradient(
        stageX + fogShift,
        stageY - 40,
        20,
        stageX + fogShift,
        stageY - 40,
        cw * 0.44
      );
      mistGrad.addColorStop(0, 'rgba(139, 92, 246, 0.16)');
      mistGrad.addColorStop(0.5, 'rgba(255, 46, 76, 0.08)');
      mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Volumetric Spotlight Cone
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamTopY = Math.max(0, stageY - 115 * charScale);
      const beamGrad = ctx.createLinearGradient(stageX, beamTopY, stageX, stageY + 24);
      beamGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
      beamGrad.addColorStop(0.45, `rgba(168, 85, 247, ${0.15 + boost * 0.14})`);
      beamGrad.addColorStop(0.85, `rgba(255, 46, 76, ${0.22 + boost * 0.2})`);
      beamGrad.addColorStop(1, 'rgba(255, 46, 76, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(stageX - 14 * charScale, beamTopY);
      ctx.lineTo(stageX + 14 * charScale, beamTopY);
      ctx.lineTo(stageX + 46 * charScale, stageY + 24);
      ctx.lineTo(stageX - 46 * charScale, stageY + 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Atmospheric floating embers (capped cleanly for low preset)
      const emberLimit = isLowGraphics ? 14 : preset === 'medium' ? 20 : embers.length;
      for (let i = 0; i < emberLimit; i++) {
        const e = embers[i];
        e.y -= e.s * dt;
        e.x += e.drift * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = Math.random();
        }
        if (e.x < -0.02) e.x = 1.02;
        if (e.x > 1.02) e.x = -0.02;
        ctx.fillStyle = e.col;
        ctx.globalAlpha = e.a;
        ctx.beginPath();
        ctx.arc(e.x * cw - px * 0.75, e.y * ch - py * 0.55, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3D-Inspired Bevelled Metallic-Obsidian Pedestal
      const pw = Math.round(54 * charScale);
      const ph = Math.round(12 * charScale);
      const pedX = stageX - pw / 2;
      const pedY = stageY;

      const refl = ctx.createRadialGradient(stageX, pedY + 8, 6, stageX, pedY + 8, pw * 0.98);
      refl.addColorStop(0, `rgba(255, 46, 76, ${0.38 + boost * 0.34})`);
      refl.addColorStop(0.55, `rgba(168, 85, 247, ${0.18 + boost * 0.18})`);
      refl.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = refl;
      ctx.beginPath();
      ctx.ellipse(stageX, pedY + 12, pw * 0.96, ph * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing outer pedestal ring
      ctx.save();
      ctx.strokeStyle = boost > 0.15 ? 'rgba(34, 255, 136, 0.36)' : 'rgba(255, 46, 76, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(stageX, pedY + 4, pw * 0.68, ph * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Top chamfered deck
      const topGrad = ctx.createLinearGradient(pedX, pedY - 12, pedX + pw, pedY);
      topGrad.addColorStop(0, '#1e1b30');
      topGrad.addColorStop(0.5, '#383058');
      topGrad.addColorStop(1, '#181526');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(pedX + 16, pedY - 12);
      ctx.lineTo(pedX + pw - 16, pedY - 12);
      ctx.lineTo(pedX + pw, pedY);
      ctx.lineTo(pedX, pedY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Front armor face
      const pGrad = ctx.createLinearGradient(0, pedY, 0, pedY + ph);
      pGrad.addColorStop(0, '#191629');
      pGrad.addColorStop(1, '#06060b');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pedX, pedY, pw, ph);

      ctx.fillStyle = boost > 0.15 ? '#22ff88' : '#ff2e4c';
      ctx.fillRect(pedX, pedY, pw, 2.8);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(pedX + 4, pedY + 2.8, pw - 8, 0.8);

      ctx.fillStyle = boost > 0.1 ? '#ff4d6d' : '#22ff88';
      ctx.fillRect(stageX - pw * 0.13, pedY + ph * 0.34, pw * 0.26, 2.2);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.6)';
      ctx.fillRect(pedX + pw * 0.12, pedY + ph * 0.38, pw * 0.12, 1.5);
      ctx.fillRect(pedX + pw * 0.76, pedY + ph * 0.38, pw * 0.12, 1.5);

      // Ground contact shadow beneath mascot
      ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
      ctx.beginPath();
      ctx.ellipse(stageX, pedY - 4.5, 9.2 * charScale, 2.4 * charScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const mascotMidY = pedY - 15 * charScale;
      if (!isLowGraphics) {
        for (const op of orbitParticles) {
          op.angle += op.speed * (1 + boost * 1.4) * dt;
          const ox = stageX + Math.cos(op.angle) * (op.radiusX * (charScale / 3.2));
          const oy = mascotMidY + Math.sin(op.angle) * (op.radiusY * (charScale / 3.2));
          const depthAlpha = 0.28 + (Math.sin(op.angle) + 1) * 0.28 + boost * 0.2;
          ctx.fillStyle = op.col;
          ctx.globalAlpha = Math.min(1, depthAlpha);
          ctx.beginPath();
          ctx.arc(ox, oy, 1.8 + boost * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const mascotFeetY = pedY - 5;
      const facing: 1 | -1 = pointerRef.current.x * cw < stageX ? -1 : 1;
      const speechHeadNod = speechState.isSpeaking
        ? Math.sin(elapsed * 11.5) * (0.045 * speechState.mouthOpen)
        : 0;
      const headTilt =
        Math.max(-0.16, Math.min(0.16, (pointerRef.current.y - 0.45) * 0.35)) +
        brainCmd.headTiltOffset +
        speechHeadNod;
      const lookX =
        ((pointerRef.current.x * cw - stageX) / Math.max(120, cw * 0.45)) * 1.1 +
        brainCmd.lookOffsetX;
      const lookY =
        ((pointerRef.current.y * ch - mascotMidY) / Math.max(120, ch * 0.45)) * 0.7 +
        brainCmd.lookOffsetY;

      const reactPopScale = brainCmd.popScale;

      ctx.save();
      ctx.translate(stageX, mascotFeetY);
      ctx.scale(charScale * reactPopScale, charScale * (2 - reactPopScale));

      scarf[0].x = -facing * 4;
      scarf[0].y = -21;
      for (let i = 1; i < scarf.length; i++) {
        const prev = scarf[i - 1];
        const curr = scarf[i];
        const waveFreq = 3.4 + boost * 3.5;
        const tx =
          prev.x -
          facing * 4.5 +
          Math.sin(elapsed * waveFreq + i * 0.7) * (1.15 + boost * 0.9);
        const ty = prev.y + 1.1 + Math.cos(elapsed * 2.8 + i) * 0.85;
        curr.x += (tx - curr.x) * Math.min(1, dt * 12);
        curr.y += (ty - curr.y) * Math.min(1, dt * 12);
      }

      const anim: CharacterAnimState = brainCmd.animState;
      drawMascotCharacter(ctx, {
        x: 0,
        y: 0,
        time: elapsed,
        facing,
        animState: anim,
        runCycle: elapsed,
        scaleX: 1,
        scaleY: 1,
        gravityScale: 1,
        leanAngle: Math.sin(elapsed * 1.6) * 0.025,
        controlsReversed: false,
        allowBloom: !isLowGraphics,
        scarfPoints: scarf,
        reactTimer: brainCmd.reactTimer,
        headTilt,
        lookX,
        lookY,
        eyeMood: speechState.emotion ?? brainCmd.eyeMood,
        idlePersonality: brainCmd.idlePersonality,
        personalityBlend: brainCmd.personalityBlend,
        energyPulse: boost,
        mouthOpen: speechState.mouthOpen,
      });
      ctx.restore();

      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.r += 210 * dt;
        rp.alpha -= 1.45 * dt;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = rp.alpha;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 90 * dt;
        const alpha = 1 - sp.life / sp.maxLife;
        ctx.save();
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [showMascotQuip]);

  const spawnTouchBurst = (x: number, y: number, isMascotHit: boolean) => {
    const count = isMascotHit ? 12 : 6;
    const colors = isMascotHit
      ? ['#22ff88', '#ff2e4c', '#a855f7']
      : ['#a855f7', '#ff2e4c'];

    ripplesRef.current.push({
      x,
      y,
      r: isMascotHit ? 16 : 8,
      maxR: isMascotHit ? 116 : 72,
      alpha: isMascotHit ? 0.72 : 0.45,
      color: isMascotHit ? '#22ff88' : '#a855f7',
    });
    if (ripplesRef.current.length > 6) ripplesRef.current.shift();

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = (isMascotHit ? 75 : 42) + Math.random() * 65;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        size: isMascotHit ? 2.6 : 1.9,
        color: colors[i % colors.length],
      });
    }
    if (sparksRef.current.length > 36) {
      sparksRef.current.splice(0, sparksRef.current.length - 36);
    }
  };

  const triggerMascotReaction = useCallback(
    (hitX?: number, hitY?: number, normX = 0.74, normY = 0.56, syncLogo = true) => {
      soundEngine.unlock();
      soundEngine.playMascotTap();
      const quip = homeCharacterBrain.onTouch(normX, normY, true);
      const bx = hitX ?? mascotBoundsRef.current.x;
      const by = hitY ?? mascotBoundsRef.current.y;
      spawnTouchBurst(bx, by, true);

      if (syncLogo) {
        setLogoSyncPulse((k) => k + 1);
      }

      if (quip) {
        showMascotQuip(quip, 2100);
      }
    },
    [showMascotQuip]
  );

  const triggerLogoSyncOnMascot = useCallback(
    (isTap: boolean) => {
      const quip = homeCharacterBrain.onLogoEvent(isTap);
      const bx = mascotBoundsRef.current.x;
      const by = mascotBoundsRef.current.y;
      if (bx > 0 && by > 0) {
        spawnTouchBurst(bx, by, true);
      }
      if (quip) {
        showMascotQuip(quip, 1950);
      }
    },
    [showMascotQuip]
  );

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundEngine.unlock();
    const cw = Math.max(1, window.innerWidth);
    const ch = Math.max(1, window.innerHeight);
    const nx = e.clientX / cw;
    const ny = e.clientY / ch;
    pointerRef.current.targetX = nx;
    pointerRef.current.targetY = ny;

    const target = e.target as HTMLElement;
    if (target.closest('button') !== null) return;

    const bounds = mascotBoundsRef.current;
    const dist = Math.hypot(e.clientX - bounds.x, e.clientY - bounds.y);

    if (dist <= bounds.r) {
      triggerMascotReaction(e.clientX, e.clientY, nx, ny, true);
    } else {
      homeCharacterBrain.onTouch(nx, ny, false);
      spawnTouchBurst(e.clientX, e.clientY, false);
    }
  };

  return (
    <div
      onPointerMove={(e) => {
        const nx = e.clientX / Math.max(1, window.innerWidth);
        const ny = e.clientY / Math.max(1, window.innerHeight);
        pointerRef.current.targetX = nx;
        pointerRef.current.targetY = ny;
        homeCharacterBrain.onPointerMove(nx, ny);
      }}
      onPointerDown={handleStagePointerDown}
      className={`relative w-full h-full overflow-hidden bg-[#05050a] flex items-center transition-all duration-200 ${
        returningFromGame ? 'animate-home-return' : ''
      } ${transitioning ? 'opacity-80 scale-[0.985]' : 'opacity-100 scale-100'}`}
    >
      {/* Layer 1: Key-art backdrop with subtle camera pan */}
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_76%_38%,rgba(139,92,246,0.32),transparent_58%),radial-gradient(ellipse_at_18%_78%,rgba(255,46,76,0.24),transparent_56%)]"
        aria-hidden="true"
      >
        {!imgFailed && (
          <img
            src={BACKDROP_URL}
            alt="মাথা গরম গেম ব্যাকড্রপ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover animate-slow-pan opacity-55"
          />
        )}
      </div>

      {/* Layer 2: Cinematic Atmospheric Lighting */}
      <div
        className="pointer-events-none absolute inset-0 animate-fog-drift opacity-80"
        style={{
          background:
            'radial-gradient(circle at 72% 35%, rgba(168,85,247,0.22) 0%, transparent 44%), radial-gradient(circle at 22% 72%, rgba(255,46,76,0.18) 0%, transparent 42%), radial-gradient(circle at 52% 95%, rgba(34,255,136,0.07) 0%, transparent 38%)',
        }}
        aria-hidden="true"
      />

      {/* Layer 3: Contrast Scrim & Vignette */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050509]/95 via-[#06060a]/72 to-[#06060a]/25"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050509]/95 via-transparent to-[#050509]/65"
        aria-hidden="true"
      />

      {/* Layer 4: Live Stage, Pedestal, Mascot & Particle Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      />

      {/* Mascot Thought Bubble (clean speech bubble, zero status indicators) */}
      {mascotQuip && (
        <div
          key={mascotQuip}
          className="pointer-events-none absolute right-[8%] sm:right-[14%] md:right-[17%] top-[16%] sm:top-[20%] z-20 max-w-[230px] sm:max-w-[280px] px-3.5 sm:px-4 py-2 rounded-xl glass-panel border border-[#22ff88]/45 text-xs sm:text-sm font-bold text-[#22ff88] shadow-lg animate-liquid-enter"
        >
          {mascotQuip}
        </div>
      )}

      {/* Main Left Content Zone: Logo, Tagline & 4 Main Menu Buttons ONLY */}
      <div
        style={{
          paddingLeft: 'max(22px, env(safe-area-inset-left))',
          paddingTop: 'max(12px, env(safe-area-inset-top))',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
        }}
        className="relative z-20 w-[62%] sm:w-[55%] max-w-xl h-full flex flex-col justify-center pr-4 sm:px-10 md:px-14 gap-3 sm:gap-4"
      >
        {/* 3D Metallic Logo Reveal */}
        <div className="flex flex-col gap-1">
          <LegendaryLogo
            externalPulseKey={logoSyncPulse}
            skipIntro={returningFromGame}
            onEnergyPulse={() => triggerLogoSyncOnMascot(false)}
            onLogoInteract={() => triggerLogoSyncOnMascot(true)}
          />

          <div className="animate-subtitle-reveal flex flex-col gap-0.5">
            <p className="text-sm sm:text-base lg:text-xl text-zinc-100 font-semibold tracking-wide">
              {isEn ? 'The Ultimate Test of Your Patience!' : 'তোর ধৈর্যের শেষ পরীক্ষা!'}
            </p>
            {playerName && (
              <p className="text-xs sm:text-sm text-[#22ff88] font-medium">
                {isEn ? `Player: ${playerName}` : `খেলোয়াড়: ${playerName}`}
              </p>
            )}
          </div>
        </div>

        {/* Strictly 4 Main Menu Buttons: PLAY, LEVEL SELECT, SETTINGS, ABOUT */}
        <nav
          className="w-full max-w-[320px] sm:max-w-[360px] lg:max-w-sm flex flex-col gap-2.5 animate-liquid-enter"
          aria-label={isEn ? 'Main Menu' : 'মূল মেনু'}
        >
          {/* 1. PLAY */}
          <div data-start-game="true">
            <LiquidButton
              onClick={() => navigateWithTransition(onStart)}
              rippleColor="rgba(255, 255, 255, 0.45)"
              className="w-full min-h-[48px] py-2.5 sm:py-3.5 px-5 sm:px-6 rounded-xl bg-gradient-to-r from-[#ff2e4c] via-[#d81b60] to-[#9d4edd] animate-gradient-flow text-white font-extrabold text-base sm:text-lg border border-white/35 hover:border-white/65 shadow-[0_12px_30px_rgba(255,46,76,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] animate-glow-red whitespace-nowrap shrink-0"
            >
              <span className="flex items-center gap-3">
                <Play className="w-5 h-5 fill-current shrink-0" />
                <span>{isEn ? 'PLAY' : 'খেলা শুরু'}</span>
              </span>
              <span className="hidden sm:inline text-xs font-mono-tabular text-white/85">
                Enter
              </span>
            </LiquidButton>
          </div>

          {/* 2. LEVEL SELECT */}
          <LiquidButton
            onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
            onClick={() => navigateWithTransition(onOpenLevelSelect)}
            rippleColor="rgba(168, 85, 247, 0.42)"
            className="w-full min-h-[44px] py-2.5 sm:py-3 px-4 sm:px-5 rounded-xl glass-panel hover:bg-white/10 border border-white/18 hover:border-[#a855f7]/70 text-zinc-100 font-bold text-sm lg:text-base shadow-[0_8px_22px_rgba(0,0,0,0.45)] whitespace-nowrap shrink-0"
          >
            <span className="flex items-center gap-3">
              <Grid className="w-4 h-4 sm:w-5 sm:h-5 text-[#a855f7] shrink-0" />
              <span>{isEn ? 'LEVEL SELECT' : 'লেভেল নির্বাচন'}</span>
            </span>
          </LiquidButton>

          {/* 3 & 4: SETTINGS + ABOUT */}
          <div className="grid grid-cols-2 gap-2.5">
            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenSettings)}
              rippleColor="rgba(255, 46, 76, 0.38)"
              className="min-h-[44px] py-2.5 sm:py-3 px-3.5 sm:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/18 hover:border-[#ff2e4c]/70 text-zinc-100 font-bold text-xs sm:text-sm shadow-[0_8px_20px_rgba(0,0,0,0.45)] whitespace-nowrap shrink-0"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Settings className="w-4 h-4 text-[#ff2e4c] shrink-0" />
                <span className="truncate">{isEn ? 'SETTINGS' : 'সেটিংস'}</span>
              </span>
            </LiquidButton>

            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenAbout)}
              rippleColor="rgba(34, 255, 136, 0.32)"
              className="min-h-[44px] py-2.5 sm:py-3 px-3.5 sm:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/18 hover:border-[#22ff88]/70 text-zinc-100 font-bold text-xs sm:text-sm shadow-[0_8px_20px_rgba(0,0,0,0.45)] whitespace-nowrap shrink-0"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Info className="w-4 h-4 text-[#22ff88] shrink-0" />
                <span className="truncate">{isEn ? 'ABOUT' : 'গেম সম্পর্কে'}</span>
              </span>
            </LiquidButton>
          </div>
        </nav>
      </div>
    </div>
  );
}
