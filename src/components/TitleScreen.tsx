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
import { useEffect, useRef, useState } from 'react';
import { drawMascotCharacter, type CharacterAnimState } from '../game/character';
import { soundEngine } from '../game/audio';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  playerName: string;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  onStart: () => void;
  onOpenLevelSelect: () => void;
  onOpenRecords: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
}

const BACKDROP_URL = '/src/assets/images/matha_gorom_title_backdrop_1795878804746.jpg';

const MASCOT_QUIPS = [
  'খেলবি নাকি?',
  'মাথা ঠান্ডা রাখ!',
  'ফাঁদ কিন্তু রেডি! 😈',
  'সাহস থাকলে ঢোক!',
  'এইবার হারবি তো?',
];

export function TitleScreen({
  playerName,
  sfxEnabled,
  musicEnabled,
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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.65, y: 0.5, targetX: 0.65, targetY: 0.5 });
  const reactRef = useRef({ active: false, timer: 0, mode: 'troll_react' as CharacterAnimState });
  const quipTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'A') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (quipTimeoutRef.current) {
        window.clearTimeout(quipTimeoutRef.current);
      }
    };
  }, [onStart]);

  // Interactive 2.5D Mascot Stage Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const embers = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 2.2,
      s: 0.025 + Math.random() * 0.05,
      a: 0.25 + Math.random() * 0.45,
      col: Math.random() > 0.5 ? '#ff2e4c' : Math.random() > 0.4 ? '#a855f7' : '#22ff88',
    }));

    const scarf = Array.from({ length: 6 }, (_, i) => ({ x: -i * 6, y: 0 }));

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      // Smooth pointer parallax
      pointerRef.current.x += (pointerRef.current.targetX - pointerRef.current.x) * Math.min(1, dt * 5);
      pointerRef.current.y += (pointerRef.current.targetY - pointerRef.current.y) * Math.min(1, dt * 5);

      if (reactRef.current.active) {
        reactRef.current.timer += dt;
        if (reactRef.current.timer > 0.85) {
          reactRef.current.active = false;
          reactRef.current.timer = 0;
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const px = (pointerRef.current.x - 0.5) * 28;
      const py = (pointerRef.current.y - 0.5) * 16;

      // Pedestal placement: right side on desktop, bottom-right/upper-right subtle on mobile
      const isWide = cw >= 768;
      const stageX = (isWide ? cw * 0.72 : cw * 0.76) - px * 0.55;
      const stageY = (isWide ? ch * 0.71 : ch * 0.34) - py * 0.35;
      const charScale = isWide ? Math.min(4.1, Math.max(3.1, cw / 360)) : 2.55;

      // Volumetric Spotlight Cone behind Mascot
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamGrad = ctx.createLinearGradient(stageX, stageY - 340, stageX, stageY + 20);
      beamGrad.addColorStop(0, 'rgba(157, 78, 221, 0)');
      beamGrad.addColorStop(0.45, 'rgba(157, 78, 221, 0.14)');
      beamGrad.addColorStop(1, 'rgba(255, 46, 76, 0.22)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(stageX - 42, stageY - 340);
      ctx.lineTo(stageX + 42, stageY - 340);
      ctx.lineTo(stageX + 125, stageY + 18);
      ctx.lineTo(stageX - 125, stageY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Atmospheric floating embers
      for (const e of embers) {
        e.y -= e.s * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = Math.random();
        }
        ctx.fillStyle = e.col;
        ctx.globalAlpha = e.a;
        ctx.beginPath();
        ctx.arc(e.x * cw - px * 0.8, e.y * ch - py * 0.6, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2.5D Bevelled Obsidian Pedestal
      const pw = isWide ? 185 : 120;
      const ph = 38;
      const pedX = stageX - pw / 2;
      const pedY = stageY;

      // Pedestal floor glow reflection
      const refl = ctx.createRadialGradient(stageX, pedY + 8, 6, stageX, pedY + 8, pw * 0.85);
      refl.addColorStop(0, 'rgba(255, 46, 76, 0.32)');
      refl.addColorStop(0.6, 'rgba(168, 85, 247, 0.12)');
      refl.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = refl;
      ctx.beginPath();
      ctx.ellipse(stageX, pedY + 12, pw * 0.85, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top face
      ctx.fillStyle = '#242138';
      ctx.beginPath();
      ctx.moveTo(pedX + 14, pedY - 12);
      ctx.lineTo(pedX + pw - 14, pedY - 12);
      ctx.lineTo(pedX + pw, pedY);
      ctx.lineTo(pedX, pedY);
      ctx.closePath();
      ctx.fill();

      // Front face
      const pGrad = ctx.createLinearGradient(0, pedY, 0, pedY + ph);
      pGrad.addColorStop(0, '#141322');
      pGrad.addColorStop(1, '#07070c');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pedX, pedY, pw, ph);

      // Glowing Pedestal Trim
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(pedX, pedY, pw, 2.5);
      ctx.fillStyle = '#22ff88';
      ctx.fillRect(stageX - 24, pedY + 10, 48, 2);

      // Ground contact shadow beneath mascot
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.ellipse(stageX, pedY - 5, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Update Scarf physics relative to mascot shoulder
      const mascotFeetY = pedY - 6;
      const facing: 1 | -1 = pointerRef.current.x * cw < stageX ? -1 : 1;
      const headTilt = Math.max(-0.15, Math.min(0.15, (pointerRef.current.y - 0.45) * 0.35));

      ctx.save();
      ctx.translate(stageX, mascotFeetY);
      ctx.scale(charScale, charScale);

      // Local-space flowing scarf
      scarf[0].x = -facing * 4;
      scarf[0].y = -21;
      for (let i = 1; i < scarf.length; i++) {
        const prev = scarf[i - 1];
        const curr = scarf[i];
        const tx = prev.x - facing * 4.5 + Math.sin(elapsed * 3.4 + i * 0.7) * 1.1;
        const ty = prev.y + 1.1 + Math.cos(elapsed * 2.8 + i) * 0.8;
        curr.x += (tx - curr.x) * Math.min(1, dt * 12);
        curr.y += (ty - curr.y) * Math.min(1, dt * 12);
      }

      const anim: CharacterAnimState = reactRef.current.active ? reactRef.current.mode : 'idle';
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
        leanAngle: Math.sin(elapsed * 1.8) * 0.025,
        controlsReversed: false,
        allowBloom: true,
        scarfPoints: scarf,
        reactTimer: reactRef.current.timer,
        headTilt,
      });

      ctx.restore();
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const triggerMascotReaction = () => {
    soundEngine.unlock();
    soundEngine.playJump();
    reactRef.current = {
      active: true,
      timer: 0,
      mode: Math.random() > 0.35 ? 'troll_react' : 'victory',
    };
    const nextQuip = MASCOT_QUIPS[Math.floor(Math.random() * MASCOT_QUIPS.length)];
    setMascotQuip(nextQuip);
    if (quipTimeoutRef.current) window.clearTimeout(quipTimeoutRef.current);
    quipTimeoutRef.current = window.setTimeout(() => setMascotQuip(null), 2100);
  };

  return (
    <div
      onPointerMove={(e) => {
        pointerRef.current.targetX = e.clientX / Math.max(1, window.innerWidth);
        pointerRef.current.targetY = e.clientY / Math.max(1, window.innerHeight);
      }}
      onPointerDown={(e) => {
        pointerRef.current.targetX = e.clientX / Math.max(1, window.innerWidth);
        pointerRef.current.targetY = e.clientY / Math.max(1, window.innerHeight);
        if ((e.target as HTMLElement).closest('button') === null) {
          triggerMascotReaction();
        }
      }}
      className="relative w-full h-full overflow-hidden bg-[#06060a] flex items-center"
    >
      {/* Layer 1: Key-art backdrop with subtle camera pan */}
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(157,78,221,0.28),transparent_58%),radial-gradient(ellipse_at_25%_75%,rgba(255,46,76,0.22),transparent_52%)]"
        aria-hidden="true"
      >
        {!imgFailed && (
          <img
            src={BACKDROP_URL}
            alt="মাথা গরম গেম ব্যাকড্রপ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover animate-slow-pan opacity-65"
          />
        )}
      </div>

      {/* Layer 2: Dynamic Ambient Glow Orbs */}
      <div
        className="pointer-events-none absolute -top-24 right-1/4 w-[460px] h-[460px] rounded-full bg-[#9d4edd]/20 blur-[110px] animate-ambient-drift"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 left-1/4 w-[420px] h-[420px] rounded-full bg-[#ff2e4c]/18 blur-[120px] animate-ambient-drift"
        aria-hidden="true"
      />

      {/* Layer 3: Contrast Scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#06060a]/95 via-[#06060a]/72 to-[#06060a]/30"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#06060a] via-transparent to-[#06060a]/55"
        aria-hidden="true"
      />

      {/* Layer 4: Live 2.5D Mascot Stage Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      />

      {/* Mascot Interactive Thought Bubble */}
      {mascotQuip && (
        <div className="pointer-events-none hidden md:flex absolute right-[18%] top-[24%] z-20 px-4 py-2 rounded-xl glass-panel border border-[#22ff88]/45 text-sm font-bold text-[#22ff88] animate-liquid-enter">
          {mascotQuip}
        </div>
      )}

      {/* Top-right Install, Sound & Music Toggles */}
      <div
        style={{
          top: 'max(14px, env(safe-area-inset-top))',
          right: 'max(16px, env(safe-area-inset-right))',
        }}
        className="absolute z-30 flex items-center gap-2"
      >
        <PWAInstallButton />

        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxEnabled ? 'সাউন্ড বন্ধ কর' : 'সাউন্ড চালু কর'}
          title={sfxEnabled ? 'সাউন্ড চালু' : 'সাউন্ড বন্ধ'}
          className="h-10 sm:h-11 px-3 sm:px-3.5 flex items-center gap-2 rounded-xl glass-panel border border-white/15 text-xs font-semibold text-zinc-200 hover:text-white hover:border-[#ff2e4c]/60 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          {sfxEnabled ? <Volume2 className="w-4 h-4 text-[#22ff88]" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
          <span className="hidden sm:inline">{sfxEnabled ? 'সাউন্ড' : 'মিউট'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMusic}
          aria-label={musicEnabled ? 'মিউজিক বন্ধ কর' : 'মিউজিক চালু কর'}
          title={musicEnabled ? 'মিউজিক চালু' : 'মিউজিক বন্ধ'}
          className="h-10 sm:h-11 px-3 sm:px-3.5 flex items-center gap-2 rounded-xl glass-panel border border-white/15 text-xs font-semibold text-zinc-200 hover:text-white hover:border-[#a855f7]/60 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          <Music className={`w-4 h-4 ${musicEnabled ? 'text-[#a855f7]' : 'text-zinc-500'}`} />
          <span className="hidden sm:inline">{musicEnabled ? 'মিউজিক' : 'বন্ধ'}</span>
        </button>
      </div>

      {/* Main Left Content Column: Logo, Subtitle & 5 Frosted-Glass Menu Buttons */}
      <div
        style={{
          paddingLeft: 'max(24px, env(safe-area-inset-left))',
        }}
        className="relative z-20 w-full max-w-xl max-h-full overflow-y-auto pr-6 sm:px-12 md:px-16 py-2 flex flex-col items-start gap-2.5 lg:gap-5 animate-liquid-enter"
      >
        {/* Custom Animated 3D-Metallic Bengali Logo with Light Sweep */}
        <div className="flex flex-col gap-0.5 lg:gap-1.5">
          <svg
            viewBox="0 0 540 144"
            className="w-[215px] sm:w-[270px] lg:w-[465px] h-auto overflow-visible animate-logo-glitch"
            role="img"
            aria-label="মাথা গরম MATHA GOROM"
          >
            <defs>
              <linearGradient id="mgMetal" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor="#e4e4e7" />
                <stop offset="52%" stopColor="#ff4764" />
                <stop offset="82%" stopColor="#ff2e4c" />
                <stop offset="100%" stopColor="#7e22ce" />
              </linearGradient>

              {/* Soft animated light sweep passing across the title */}
              <linearGradient id="mgLightSweep" x1="-100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                <stop offset="45%" stopColor="rgba(255,255,255,0.08)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0.65)" />
                <stop offset="55%" stopColor="rgba(255,255,255,0.08)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                <animate attributeName="x1" values="-100%;180%;-100%" dur="4.8s" repeatCount="indefinite" />
                <animate attributeName="x2" values="0%;280%;0%" dur="4.8s" repeatCount="indefinite" />
              </linearGradient>

              <linearGradient id="mgEdge" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff2e4c" />
                <stop offset="50%" stopColor="#e879f9" />
                <stop offset="100%" stopColor="#22ff88" />
              </linearGradient>

              <filter id="mgMetallicGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#000000" floodOpacity="0.92" />
                <feDropShadow dx="0" dy="0" stdDeviation="11" floodColor="#ff2e4c" floodOpacity="0.52" />
              </filter>
            </defs>

            {/* Spike Crown */}
            <path d="M8 28 L19 7 L30 28 L41 11 L52 28 L63 14 L74 28 Z" fill="url(#mgEdge)" />
            <rect x="8" y="32" width="66" height="3" rx="1.5" fill="#22ff88" />

            {/* 3D Extruded Depth Shadow */}
            <text
              x="10"
              y="103"
              fill="#190814"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="78"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            {/* Metallic Face */}
            <text
              x="6"
              y="98"
              fill="url(#mgMetal)"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.1"
              filter="url(#mgMetallicGlow)"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="78"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            {/* Animated Light Sweep Overlay */}
            <text
              x="6"
              y="98"
              fill="url(#mgLightSweep)"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="78"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            <text
              x="10"
              y="130"
              fill="#d4d4d8"
              fontFamily="'Bricolage Grotesque', sans-serif"
              fontWeight="800"
              fontSize="20"
              letterSpacing="8"
            >
              MATHA GOROM
            </text>
          </svg>

          <p className="text-sm sm:text-base lg:text-xl text-zinc-100 font-semibold tracking-wide">
            তোর ধৈর্যের শেষ পরীক্ষা!
          </p>
          {playerName && (
            <p className="text-xs lg:text-sm text-[#22ff88] font-medium">
              খেলোয়াড়: {playerName}
            </p>
          )}
        </div>

        {/* 5 Frosted-Glass Main Menu Buttons */}
        <nav className="w-full max-w-xs lg:max-w-sm flex flex-col gap-2 lg:gap-2.5" aria-label="মূল মেনু">
          {/* 1. Primary Focus: খেলা শুরু */}
          <button
            type="button"
            onClick={onStart}
            className="w-full py-2.5 lg:py-3.5 px-5 lg:px-6 rounded-xl bg-gradient-to-r from-[#ff2e4c] to-[#c81d5c] hover:from-[#ff4560] hover:to-[#e0286b] active:scale-[0.98] text-white font-bold text-base lg:text-lg border border-white/25 flex items-center justify-between transition-all animate-glow-red cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-3">
              <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-current" />
              <span>খেলা শুরু</span>
            </span>
            <span className="text-xs font-mono-tabular text-white/80">Enter</span>
          </button>

          <div className="grid grid-cols-2 gap-2 lg:gap-2.5">
            {/* 2. লেভেল নির্বাচন */}
            <button
              type="button"
              onClick={onOpenLevelSelect}
              className="py-2 lg:py-3 px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 active:scale-[0.98] border border-white/12 hover:border-[#a855f7]/60 text-zinc-100 font-semibold text-xs lg:text-sm flex items-center gap-2 lg:gap-2.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Grid className="w-4 h-4 text-[#a855f7] shrink-0" />
              <span className="truncate">লেভেল নির্বাচন</span>
            </button>

            {/* 3. আমার রেকর্ড */}
            <button
              type="button"
              onClick={onOpenRecords}
              className="py-2 lg:py-3 px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 active:scale-[0.98] border border-white/12 hover:border-[#22ff88]/60 text-zinc-100 font-semibold text-xs lg:text-sm flex items-center gap-2 lg:gap-2.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 text-[#22ff88] shrink-0" />
              <span className="truncate">আমার রেকর্ড</span>
            </button>

            {/* 4. সেটিংস */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2 lg:py-3 px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 active:scale-[0.98] border border-white/12 hover:border-[#ff2e4c]/60 text-zinc-100 font-semibold text-xs lg:text-sm flex items-center gap-2 lg:gap-2.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-[#ff2e4c] shrink-0" />
              <span className="truncate">সেটিংস</span>
            </button>

            {/* 5. গেম সম্পর্কে */}
            <button
              type="button"
              onClick={onOpenAbout}
              className="py-2 lg:py-3 px-3.5 lg:px-4 rounded-xl glass-panel hover:bg-white/10 active:scale-[0.98] border border-white/12 hover:border-white/35 text-zinc-100 font-semibold text-xs lg:text-sm flex items-center gap-2 lg:gap-2.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Info className="w-4 h-4 text-zinc-300 shrink-0" />
              <span className="truncate">গেম সম্পর্কে</span>
            </button>
          </div>
        </nav>

        {/* Single flat control hint line */}
        <p className="hidden lg:block text-xs text-zinc-400">
          A/D বা তীর: দৌড় · Space/W: লাফ · R: রিস্টার্ট · Esc: বিরতি
        </p>
      </div>
    </div>
  );
}
