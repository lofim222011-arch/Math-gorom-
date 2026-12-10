import {
  Play,
  Grid,
  Trophy,
  Settings,
  Info,
  Volume2,
  VolumeX,
  Music,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  drawMascotCharacter,
  type CharacterAnimState,
} from '../game/character';
import { homeCharacterBrain } from '../game/homeCharacterBrain';
import { homeVoiceEngine } from '../game/homeVoiceEngine';
import { soundEngine } from '../game/audio';
import type { VoiceLanguageMode } from '../game/types';
import { LegendaryLogo } from './LegendaryLogo';

interface TitleScreenProps {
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
  returningFromGame?: boolean;
  suppressInitialGreeting?: boolean;
  onStart: () => void;
  onOpenLevelSelect: () => void;
  onOpenRecords: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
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
  title,
  children,
}: {
  onClick: () => void;
  onPointerEnter?: () => void;
  className: string;
  rippleColor?: string;
  ariaLabel?: string;
  title?: string;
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
    }, 540);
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
      title={title}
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
  sfxEnabled,
  musicEnabled,
  voiceEnabled,
  voiceLanguage,
  voiceVolume,
  returningFromGame = false,
  suppressInitialGreeting = false,
  onStart,
  onOpenLevelSelect,
  onOpenRecords,
  onOpenSettings,
  onOpenAbout,
  onToggleSfx,
  onToggleMusic,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [mascotQuip, setMascotQuip] = useState<string | null>(null);
  const [logoSyncPulse, setLogoSyncPulse] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.68, y: 0.5, targetX: 0.68, targetY: 0.5 });
  const mascotBoundsRef = useRef({ x: 0, y: 0, r: 90 });
  const earBoundsRef = useRef({ leftX: 0, rightX: 0, y: 0, r: 34 });
  const lastEarTapAtRef = useRef(0);
  const isMicActiveRef = useRef(false);
  const recognitionRef = useRef<{ abort: () => void } | null>(null);
  const micTimerRef = useRef<number | null>(null);
  const ripplesRef = useRef<CanvasRipple[]>([]);
  const sparksRef = useRef<TouchSpark[]>([]);
  const quipTimeoutRef = useRef<number | null>(null);
  const navTimeoutRef = useRef<number | null>(null);
  const greetTimeoutRef = useRef<number | null>(null);

  const showMascotQuip = useCallback((text: string, durationMs = 2600) => {
    setMascotQuip(text);
    if (quipTimeoutRef.current) window.clearTimeout(quipTimeoutRef.current);
    quipTimeoutRef.current = window.setTimeout(() => setMascotQuip(null), durationMs);
  }, []);

  // Sync voice config & player context immediately on prop changes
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

  // Strict Home Screen Character Brain + Unified AI Voice Lifecycle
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
      showMascotQuip(res.text, 3400);
      homeCharacterBrain.syncVoiceCue(res.line.emotion, res.line.poseHint);
    });

    if (!suppressInitialGreeting) {
      greetTimeoutRef.current = window.setTimeout(() => {
        if (homeVoiceEngine.isHomeActive()) {
          void homeCharacterBrain.triggerAIGreeting(returningFromGame);
        }
      }, returningFromGame ? 380 : 640);
    }

    return () => {
      isMicActiveRef.current = false;
      if (greetTimeoutRef.current) {
        window.clearTimeout(greetTimeoutRef.current);
        greetTimeoutRef.current = null;
      }
      if (micTimerRef.current) {
        window.clearTimeout(micTimerRef.current);
        micTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      unsubVoice();
      homeVoiceEngine.deactivate();
      homeCharacterBrain.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Start menu soundtrack & resume cleanly on first user interaction if browser suspended WebAudio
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
    isMicActiveRef.current = false;
    if (micTimerRef.current) {
      window.clearTimeout(micTimerRef.current);
      micTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    homeVoiceEngine.deactivate();
    homeCharacterBrain.stop();
    if (navTimeoutRef.current) {
      window.clearTimeout(navTimeoutRef.current);
    }
    setTransitioning(true);
    navTimeoutRef.current = window.setTimeout(() => {
      setTransitioning(false);
      cb();
    }, 150);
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

  // Interactive 2.5D Atmospheric Stage & Mascot Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const embers = Array.from({ length: 32 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 2.1,
      s: 0.02 + Math.random() * 0.045,
      drift: (Math.random() - 0.5) * 0.015,
      a: 0.22 + Math.random() * 0.48,
      col: idx % 3 === 0 ? '#ff2e4c' : idx % 3 === 1 ? '#a855f7' : '#22ff88',
    }));

    const orbitParticles = Array.from({ length: 8 }, (_, idx) => ({
      angle: (idx * Math.PI * 2) / 8,
      radiusX: 44 + (idx % 3) * 14,
      radiusY: 16 + (idx % 2) * 8,
      speed: 0.75 + (idx % 3) * 0.22,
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

      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Smooth pointer parallax interpolation
      pointerRef.current.x += (pointerRef.current.targetX - pointerRef.current.x) * Math.min(1, dt * 4.8);
      pointerRef.current.y += (pointerRef.current.targetY - pointerRef.current.y) * Math.min(1, dt * 4.8);

      // Tick isolated Home Screen Character Brain + Bilingual Speech Lip-Sync
      const brainCmd = homeCharacterBrain.tick(dt, elapsed);
      const speechState = homeVoiceEngine.tickSpeech(dt);
      if (brainCmd.quip) {
        showMascotQuip(brainCmd.quip, 2500);
      }
      const boost = Math.max(brainCmd.energyPulse, speechState.isSpeaking ? 0.35 + speechState.mouthOpen * 0.35 : 0);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const px = (pointerRef.current.x - 0.5) * 26;
      const py = (pointerRef.current.y - 0.5) * 14;

      // Responsive landscape pedestal placement (keeps full character visible across 16:9, 18:9, 20:9)
      const isCompactLandscape = ch < 470;
      const isWideDesktop = cw >= 960 && ch >= 520;
      const stageX = (isCompactLandscape ? cw * 0.77 : cw * 0.74) - px * 0.55;
      const stageY = (isCompactLandscape ? ch * 0.76 : ch * 0.72) - py * 0.35;
      const charScale = isWideDesktop
        ? Math.min(4.2, Math.max(3.2, cw / 340))
        : isCompactLandscape
          ? Math.max(2.15, Math.min(2.85, ch / 145))
          : Math.max(2.6, Math.min(3.4, ch / 170));

      mascotBoundsRef.current = {
        x: stageX,
        y: stageY - 16 * charScale,
        r: Math.max(70, 26 * charScale),
      };
      earBoundsRef.current = {
        leftX: stageX - 10.5 * charScale,
        rightX: stageX + 10.5 * charScale,
        y: stageY - 27.5 * charScale,
        r: Math.max(30, 12.5 * charScale),
      };

      // Subtle drifting dark atmospheric mist behind pedestal
      const fogShift = Math.sin(elapsed * 0.35) * 35;
      const mistGrad = ctx.createRadialGradient(
        stageX + fogShift,
        stageY - 40,
        20,
        stageX + fogShift,
        stageY - 40,
        cw * 0.42
      );
      mistGrad.addColorStop(0, 'rgba(139, 92, 246, 0.14)');
      mistGrad.addColorStop(0.5, 'rgba(255, 46, 76, 0.06)');
      mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Multi-layered Volumetric Spotlight Cone
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamTopY = Math.max(0, stageY - 110 * charScale);
      const beamGrad = ctx.createLinearGradient(stageX, beamTopY, stageX, stageY + 22);
      beamGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
      beamGrad.addColorStop(0.45, `rgba(168, 85, 247, ${0.14 + boost * 0.14})`);
      beamGrad.addColorStop(0.85, `rgba(255, 46, 76, ${0.2 + boost * 0.2})`);
      beamGrad.addColorStop(1, 'rgba(255, 46, 76, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(stageX - 14 * charScale, beamTopY);
      ctx.lineTo(stageX + 14 * charScale, beamTopY);
      ctx.lineTo(stageX + 44 * charScale, stageY + 22);
      ctx.lineTo(stageX - 44 * charScale, stageY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Atmospheric floating embers
      for (const e of embers) {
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

      // 2.5D Bevelled Metallic-Obsidian Pedestal
      const pw = Math.round(52 * charScale);
      const ph = Math.round(11 * charScale);
      const pedX = stageX - pw / 2;
      const pedY = stageY;

      // Pedestal floor reflection glow
      const refl = ctx.createRadialGradient(stageX, pedY + 8, 6, stageX, pedY + 8, pw * 0.96);
      refl.addColorStop(0, `rgba(255, 46, 76, ${0.36 + boost * 0.34})`);
      refl.addColorStop(0.55, `rgba(168, 85, 247, ${0.15 + boost * 0.18})`);
      refl.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = refl;
      ctx.beginPath();
      ctx.ellipse(stageX, pedY + 12, pw * 0.95, ph * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top chamfered deck
      const topGrad = ctx.createLinearGradient(pedX, pedY - 11, pedX + pw, pedY);
      topGrad.addColorStop(0, '#1e1b30');
      topGrad.addColorStop(0.5, '#332d4f');
      topGrad.addColorStop(1, '#191728');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(pedX + 16, pedY - 11);
      ctx.lineTo(pedX + pw - 16, pedY - 11);
      ctx.lineTo(pedX + pw, pedY);
      ctx.lineTo(pedX, pedY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Front armor face
      const pGrad = ctx.createLinearGradient(0, pedY, 0, pedY + ph);
      pGrad.addColorStop(0, '#191629');
      pGrad.addColorStop(1, '#06060b');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pedX, pedY, pw, ph);

      // Metallic bevel lip + Pedestal Rune Circuitry
      ctx.fillStyle = boost > 0.15 ? '#22ff88' : '#ff2e4c';
      ctx.fillRect(pedX, pedY, pw, 2.6);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(pedX + 4, pedY + 2.6, pw - 8, 0.8);

      // Center energy core & flanking vents on pedestal face
      ctx.fillStyle = boost > 0.1 ? '#ff4d6d' : '#22ff88';
      ctx.fillRect(stageX - pw * 0.13, pedY + ph * 0.34, pw * 0.26, 2.2);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.fillRect(pedX + pw * 0.12, pedY + ph * 0.38, pw * 0.12, 1.5);
      ctx.fillRect(pedX + pw * 0.76, pedY + ph * 0.38, pw * 0.12, 1.5);

      // Ground contact shadow beneath mascot
      ctx.fillStyle = 'rgba(0, 0, 0, 0.74)';
      ctx.beginPath();
      ctx.ellipse(stageX, pedY - 4.5, 9 * charScale, 2.3 * charScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Orbital aura particles around character
      const mascotMidY = pedY - 15 * charScale;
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

      // Update Scarf physics & Mascot expression driven strictly by Home Character Brain + Voice Lip-Sync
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
        const tx = prev.x - facing * 4.5 + Math.sin(elapsed * waveFreq + i * 0.7) * (1.15 + boost * 0.9);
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
        allowBloom: true,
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
        isListening: brainCmd.isListening,
      });
      ctx.restore();

      // Render interactive touch ripples on background / character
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

      // Render lightweight touch reaction sparks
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
  }, []);

  const spawnTouchBurst = (x: number, y: number, isMascotHit: boolean) => {
    const count = isMascotHit ? 14 : 7;
    const colors = isMascotHit
      ? ['#22ff88', '#ff2e4c', '#a855f7']
      : ['#a855f7', '#ff2e4c'];

    ripplesRef.current.push({
      x,
      y,
      r: isMascotHit ? 16 : 8,
      maxR: isMascotHit ? 118 : 74,
      alpha: isMascotHit ? 0.72 : 0.45,
      color: isMascotHit ? '#22ff88' : '#a855f7',
    });
    if (ripplesRef.current.length > 8) ripplesRef.current.shift();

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
    if (sparksRef.current.length > 48) {
      sparksRef.current.splice(0, sparksRef.current.length - 48);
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

  const toggleEarMicrophone = useCallback(
    (hitX: number, hitY: number) => {
      soundEngine.unlock();
      soundEngine.playMascotTap();
      spawnTouchBurst(hitX, hitY, true);
      setLogoSyncPulse((k) => k + 1);

      if (micTimerRef.current) {
        window.clearTimeout(micTimerRef.current);
        micTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      // If mic is already active, double-tapping the ear deactivates it
      if (isMicActiveRef.current) {
        isMicActiveRef.current = false;
        const offQuip = homeCharacterBrain.onEarDoubleTap(false);
        showMascotQuip(offQuip, 2400);
        return;
      }

      const w = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((ev?: { error?: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          abort: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((ev?: { error?: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          abort: () => void;
        };
      };

      const RecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!RecCtor) {
        isMicActiveRef.current = false;
        homeCharacterBrain.setListening(false);
        showMascotQuip(
          homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'bn'
            ? 'এই ব্রাউজারে মাইক্রোফোন সাপোর্ট নেই রে!'
            : 'Voice input is not supported in this browser.',
          2600
        );
        return;
      }

      isMicActiveRef.current = true;
      let startedRecognition = false;

      const startRecognition = () => {
        if (startedRecognition || !isMicActiveRef.current || !homeVoiceEngine.isHomeActive()) return;
        startedRecognition = true;
        if (micTimerRef.current) {
          window.clearTimeout(micTimerRef.current);
          micTimerRef.current = null;
        }

        try {
          const rec = new RecCtor();
          rec.lang =
            homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'bn' ? 'bn-BD' : 'en-US';
          rec.interimResults = false;
          rec.maxAlternatives = 3;
          let handled = false;

          rec.onresult = (ev) => {
            handled = true;
            isMicActiveRef.current = false;
            homeCharacterBrain.setListening(false);
            const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || '';
            if (!homeVoiceEngine.isHomeActive()) return;

            if (typeof navigator === 'undefined' || navigator.onLine !== false) {
              showMascotQuip(
                homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'bn'
                  ? 'হুম, ভাবছি...'
                  : 'Hmm, thinking...',
                3200
              );
            }

            void homeCharacterBrain.askCharacterAI(transcript, playerName).then((reply) => {
              if (!homeVoiceEngine.isHomeActive()) return;
              showMascotQuip(reply.displayText, 3800);
              homeVoiceEngine.speakGeneratedLine({
                text: reply.displayText,
                emotion: reply.emotion,
                poseHint: reply.pose,
                lang: reply.lang,
                category: 'chat_reply',
              });
            });
          };

          rec.onerror = (ev) => {
            if (handled) return;
            handled = true;
            isMicActiveRef.current = false;
            homeCharacterBrain.setListening(false);
            if (!homeVoiceEngine.isHomeActive()) return;

            const errCode = ev?.error || '';
            const resolved = homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage);
            if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
              showMascotQuip(
                resolved === 'bn'
                  ? 'মাইক্রোফোনের পারমিশন দে রে, না হলে শুনব কী করে!'
                  : 'Please allow microphone access so I can hear you!',
                3200
              );
            } else if (errCode === 'audio-capture') {
              showMascotQuip(
                resolved === 'bn' ? 'মাইক্রোফোন খুঁজে পাচ্ছি না!' : 'No microphone detected!',
                2800
              );
            } else if (errCode !== 'aborted') {
              void homeCharacterBrain.askCharacterAI('', playerName).then((fallback) => {
                if (!homeVoiceEngine.isHomeActive()) return;
                showMascotQuip(fallback.displayText, 3000);
                homeVoiceEngine.speakGeneratedLine({
                  text: fallback.displayText,
                  emotion: fallback.emotion,
                  poseHint: fallback.pose,
                  lang: fallback.lang,
                  category: 'chat_reply',
                });
              });
            }
          };

          rec.onend = () => {
            if (recognitionRef.current === rec) {
              recognitionRef.current = null;
            }
            if (!handled) {
              isMicActiveRef.current = false;
              homeCharacterBrain.setListening(false);
            }
          };

          recognitionRef.current = rec;
          rec.start();
        } catch {
          isMicActiveRef.current = false;
          homeCharacterBrain.setListening(false);
          showMascotQuip(
            homeVoiceEngine.resolveEffectiveLanguage(voiceLanguage) === 'bn'
              ? 'মাইক্রোফোন চালু করা যায়নি—পারমিশন চেক কর!'
              : 'Could not start microphone—check permissions!',
            2800
          );
        }
      };

      const promptQuip = homeCharacterBrain.onEarDoubleTap(true, () => {
        startRecognition();
      });
      showMascotQuip(promptQuip, 3400);

      // Start immediately if voice muted/off; otherwise safety fallback if prompt audio stalls
      const cfg = homeVoiceEngine.getConfig();
      const fallbackDelayMs = !cfg.enabled || cfg.volume <= 0.01 ? 80 : 2800;
      micTimerRef.current = window.setTimeout(() => {
        startRecognition();
      }, fallbackDelayMs);
    },
    [playerName, showMascotQuip, voiceLanguage]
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

    const ear = earBoundsRef.current;
    const earDist = Math.min(
      Math.hypot(e.clientX - ear.leftX, e.clientY - ear.y),
      Math.hypot(e.clientX - ear.rightX, e.clientY - ear.y)
    );
    const now = Date.now();
    if (earDist <= ear.r) {
      if (now - lastEarTapAtRef.current < 580) {
        lastEarTapAtRef.current = 0;
        toggleEarMicrophone(e.clientX, e.clientY);
        return;
      }
      // Single tap on ear must never activate microphone
      lastEarTapAtRef.current = now;
    } else {
      lastEarTapAtRef.current = 0;
    }

    const bounds = mascotBoundsRef.current;
    const dx = e.clientX - bounds.x;
    const dy = e.clientY - bounds.y;
    const dist = Math.hypot(dx, dy);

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
      className={`relative w-full h-full overflow-hidden bg-[#06060a] flex items-center transition-all duration-200 ${
        returningFromGame ? 'animate-home-return' : ''
      } ${transitioning ? 'opacity-80 scale-[0.985]' : 'opacity-100 scale-100'}`}
    >
      {/* Layer 1: Key-art backdrop with subtle camera pan */}
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_76%_38%,rgba(139,92,246,0.28),transparent_56%),radial-gradient(ellipse_at_20%_78%,rgba(255,46,76,0.22),transparent_54%)]"
        aria-hidden="true"
      >
        {!imgFailed && (
          <img
            src={BACKDROP_URL}
            alt="মাথা গরম গেম ব্যাকড্রপ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover animate-slow-pan opacity-60"
          />
        )}
      </div>

      {/* Layer 2: Lightweight Atmospheric Fog & Ambient Glow Orbs */}
      <div
        className="pointer-events-none absolute inset-0 animate-fog-drift opacity-75"
        style={{
          background:
            'radial-gradient(circle at 72% 35%, rgba(168,85,247,0.20) 0%, transparent 44%), radial-gradient(circle at 24% 72%, rgba(255,46,76,0.16) 0%, transparent 42%), radial-gradient(circle at 52% 95%, rgba(34,255,136,0.06) 0%, transparent 38%)',
        }}
        aria-hidden="true"
      />

      {/* Layer 3: Contrast Scrim & Vignette */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050509]/95 via-[#06060a]/72 to-[#06060a]/25"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050509]/95 via-transparent to-[#050509]/60"
        aria-hidden="true"
      />

      {/* Layer 4: Live 2.5D Mascot, Fog, Spotlight & Touch Particle Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      />

      {/* Mascot Interactive Thought Bubble (responsive across mobile landscape & desktop) */}
      {mascotQuip && (
        <div
          key={mascotQuip}
          className="pointer-events-none absolute right-[8%] sm:right-[14%] md:right-[17%] top-[19%] sm:top-[22%] z-20 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl glass-panel border border-[#22ff88]/50 text-xs sm:text-sm font-bold text-[#22ff88] shadow-lg animate-liquid-enter"
        >
          {mascotQuip}
        </div>
      )}

      {/* Top-right Audio Controls ONLY (সাউন্ড & মিউজিক — APK option removed) */}
      <div
        style={{
          top: 'max(10px, env(safe-area-inset-top))',
          right: 'max(14px, env(safe-area-inset-right))',
        }}
        className="absolute z-30 flex items-center gap-2"
      >
        <LiquidButton
          onClick={() => {
            onToggleSfx();
            homeVoiceEngine.reactToButtonTouch('audio_toggle');
          }}
          ariaLabel={sfxEnabled ? 'সাউন্ড বন্ধ কর' : 'সাউন্ড চালু কর'}
          title={sfxEnabled ? 'সাউন্ড চালু' : 'সাউন্ড বন্ধ'}
          rippleColor="rgba(34, 255, 136, 0.38)"
          className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl glass-panel border text-xs font-semibold whitespace-nowrap ${
            sfxEnabled
              ? 'border-[#22ff88]/45 text-zinc-100 hover:border-[#22ff88]/80'
              : 'border-white/12 text-zinc-400 hover:text-zinc-200 hover:border-white/30'
          }`}
        >
          {sfxEnabled ? (
            <Volume2 className="w-4 h-4 text-[#22ff88] shrink-0" />
          ) : (
            <VolumeX className="w-4 h-4 text-zinc-500 shrink-0" />
          )}
          <span className={!sfxEnabled ? 'line-through opacity-75' : ''}>সাউন্ড</span>
        </LiquidButton>

        <LiquidButton
          onClick={() => {
            onToggleMusic();
            homeVoiceEngine.reactToButtonTouch('audio_toggle');
          }}
          ariaLabel={musicEnabled ? 'মিউজিক বন্ধ কর' : 'মিউজিক চালু কর'}
          title={musicEnabled ? 'মিউজিক চালু' : 'মিউজিক বন্ধ'}
          rippleColor="rgba(168, 85, 247, 0.42)"
          className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl glass-panel border text-xs font-semibold whitespace-nowrap ${
            musicEnabled
              ? 'border-[#a855f7]/55 text-zinc-100 hover:border-[#a855f7]/85'
              : 'border-white/12 text-zinc-400 hover:text-zinc-200 hover:border-white/30'
          }`}
        >
          <Music
            className={`w-4 h-4 shrink-0 ${musicEnabled ? 'text-[#c084fc]' : 'text-zinc-500'}`}
          />
          <span className={!musicEnabled ? 'line-through opacity-75' : ''}>মিউজিক</span>
        </LiquidButton>
      </div>

      {/* Main Left Content Zone: Animated Logo, Tagline & Liquid-Glass Menu Buttons */}
      <div
        style={{
          paddingLeft: 'max(20px, env(safe-area-inset-left))',
          paddingTop: 'max(10px, env(safe-area-inset-top))',
          paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
        }}
        className="relative z-20 w-[62%] sm:w-[56%] max-w-xl h-full flex flex-col justify-center pr-4 sm:px-10 md:px-14 gap-2 sm:gap-3 lg:gap-4"
      >
        {/* Legendary 3D Metallic Logo Reveal + Synchronized Mascot Events */}
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <LegendaryLogo
            externalPulseKey={logoSyncPulse}
            skipIntro={returningFromGame}
            onEnergyPulse={() => triggerLogoSyncOnMascot(false)}
            onLogoInteract={() => triggerLogoSyncOnMascot(true)}
          />

          <div className="animate-subtitle-reveal flex flex-col gap-0.5">
            <p className="text-xs sm:text-base lg:text-xl text-zinc-100 font-semibold tracking-wide">
              তোর ধৈর্যের শেষ পরীক্ষা!
            </p>
            {playerName && (
              <p className="text-[11px] sm:text-xs lg:text-sm text-[#22ff88] font-medium">
                খেলোয়াড়: {playerName}
              </p>
            )}
          </div>
        </div>

        {/* Liquid-Glass Main Menu Buttons */}
        <nav
          className="w-full max-w-[310px] sm:max-w-[340px] lg:max-w-sm flex flex-col gap-1.5 sm:gap-2 lg:gap-2.5 animate-liquid-enter"
          aria-label="মূল মেনু"
        >
          {/* 1. Primary CTA: খেলা শুরু */}
          <div data-start-game="true">
            <LiquidButton
              onClick={() => navigateWithTransition(onStart)}
              rippleColor="rgba(255, 255, 255, 0.45)"
              className="w-full py-2 sm:py-2.5 lg:py-3.5 px-4 sm:px-5 lg:px-6 rounded-xl bg-gradient-to-r from-[#ff2e4c] via-[#d81b60] to-[#9d4edd] animate-gradient-flow text-white font-bold text-sm sm:text-base lg:text-lg border border-white/30 hover:border-white/55 animate-glow-red whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5 sm:gap-3">
                <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-current shrink-0" />
                <span>খেলা শুরু</span>
              </span>
              <span className="hidden sm:inline text-xs font-mono-tabular text-white/85">Enter</span>
            </LiquidButton>
          </div>

          {/* 4 Frosted-Glass Secondary Buttons */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:gap-2.5">
            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenLevelSelect)}
              rippleColor="rgba(168, 85, 247, 0.42)"
              className="py-2 sm:py-2.5 lg:py-3 px-3 sm:px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/14 hover:border-[#a855f7]/65 text-zinc-100 font-semibold text-xs lg:text-sm whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Grid className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#a855f7] shrink-0" />
                <span className="truncate">লেভেল নির্বাচন</span>
              </span>
            </LiquidButton>

            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenRecords)}
              rippleColor="rgba(34, 255, 136, 0.36)"
              className="py-2 sm:py-2.5 lg:py-3 px-3 sm:px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/14 hover:border-[#22ff88]/65 text-zinc-100 font-semibold text-xs lg:text-sm whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#22ff88] shrink-0" />
                <span className="truncate">আমার রেকর্ড</span>
              </span>
            </LiquidButton>

            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenSettings)}
              rippleColor="rgba(255, 46, 76, 0.38)"
              className="py-2 sm:py-2.5 lg:py-3 px-3 sm:px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/14 hover:border-[#ff2e4c]/65 text-zinc-100 font-semibold text-xs lg:text-sm whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff2e4c] shrink-0" />
                <span className="truncate">সেটিংস</span>
              </span>
            </LiquidButton>

            <LiquidButton
              onPointerEnter={() => homeVoiceEngine.reactToButtonTouch('button_touch')}
              onClick={() => navigateWithTransition(onOpenAbout)}
              rippleColor="rgba(255, 255, 255, 0.3)"
              className="py-2 sm:py-2.5 lg:py-3 px-3 sm:px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 border border-white/14 hover:border-white/40 text-zinc-100 font-semibold text-xs lg:text-sm whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-300 shrink-0" />
                <span className="truncate">গেম সম্পর্কে</span>
              </span>
            </LiquidButton>
          </div>
        </nav>

        {/* Quiet single-line keyboard hint on desktop */}
        <p className="hidden lg:block text-xs text-zinc-400">
          A/D বা তীর: দৌড় · Space/W: লাফ · R: রিস্টার্ট · Esc: বিরতি
        </p>
      </div>
    </div>
  );
}
