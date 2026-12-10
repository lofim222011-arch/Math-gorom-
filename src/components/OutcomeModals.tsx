import { useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Trophy,
  ArrowRight,
  Infinity as InfinityIcon,
  Zap,
  Sparkles,
  Flame,
  Eye,
  Skull,
  RefreshCw,
} from 'lucide-react';
import { drawMascotCharacter } from '../game/character';
import type { DeathEventPayload, PlayerProgress, PrankPresentationStyle } from '../game/types';

interface DeathTrollOverlayProps {
  death: DeathEventPayload;
  deathsThisLevel: number;
  onRespawn: () => void;
}

const PRESENTATION_ACCENTS: Record<
  PrankPresentationStyle,
  { border: string; glow: string; badgeBg: string; badgeText: string; tagBn: string }
> = {
  glitch_shift: {
    border: 'border-[#a855f7]/70 animate-glitch-shake',
    glow: 'bg-[#a855f7]/30',
    badgeBg: 'bg-[#a855f7]/15 border-[#a855f7]/45',
    badgeText: 'text-[#d8b4fe]',
    tagBn: 'সিস্টেম গ্লিচ · স্ট্র্যাটেজি বদলেছে',
  },
  fake_restart: {
    border: 'border-[#f59e0b]/65 animate-liquid-enter',
    glow: 'bg-[#f59e0b]/25',
    badgeBg: 'bg-[#f59e0b]/15 border-[#f59e0b]/45',
    badgeText: 'text-[#fcd34d]',
    tagBn: 'রিস্টার্ট হচ্ছে... নাহ! নতুন ফাঁদ',
  },
  character_mock: {
    border: 'border-[#ff2e4c]/65 animate-liquid-enter',
    glow: 'bg-[#ff2e4c]/28',
    badgeBg: 'bg-[#ff2e4c]/15 border-[#ff2e4c]/45',
    badgeText: 'text-[#ff8fa3]',
    tagBn: 'শয়তানের হাসি · নতুন চক্রান্ত',
  },
  fake_victory_troll: {
    border: 'border-[#22ff88]/60 animate-liquid-enter',
    glow: 'bg-[#22ff88]/25',
    badgeBg: 'bg-[#22ff88]/15 border-[#22ff88]/45',
    badgeText: 'text-[#22ff88]',
    tagBn: 'জিতে গেলি নাকি...?!',
  },
  mysterious_countdown: {
    border: 'border-[#38bdf8]/65 animate-liquid-enter',
    glow: 'bg-[#38bdf8]/25',
    badgeBg: 'bg-[#38bdf8]/15 border-[#38bdf8]/45',
    badgeText: 'text-[#7dd3fc]',
    tagBn: 'গোপন কাউন্টডাউন · নতুন চ্যালেঞ্জ',
  },
  title_hijack: {
    border: 'border-[#f43f5e]/70 animate-glitch-shake',
    glow: 'bg-[#f43f5e]/28',
    badgeBg: 'bg-[#f43f5e]/15 border-[#f43f5e]/45',
    badgeText: 'text-[#fda4af]',
    tagBn: 'লেভেল শিরোনাম হাইজ্যাক!',
  },
  devil_card_flip: {
    border: 'border-[#c026d3]/65 animate-liquid-enter',
    glow: 'bg-[#c026d3]/28',
    badgeBg: 'bg-[#c026d3]/15 border-[#c026d3]/45',
    badgeText: 'text-[#f0abfc]',
    tagBn: 'ডেভিল কার্ড উল্টেছে!',
  },
  surprise_reveal: {
    border: 'border-[#ff2e4c]/60 animate-liquid-enter',
    glow: 'bg-[#ff2e4c]/25',
    badgeBg: 'bg-white/10 border-white/25',
    badgeText: 'text-zinc-200',
    tagBn: 'পরের চেষ্টা আরও ভয়ংকর',
  },
};

export function DeathTrollOverlay({
  death,
  deathsThisLevel,
  onRespawn,
}: DeathTrollOverlayProps) {
  const style: PrankPresentationStyle = death.presentationStyle ?? 'surprise_reveal';
  const [phaseStep, setPhaseStep] = useState(0);

  useEffect(() => {
    setPhaseStep(0);
    const t1 = window.setTimeout(() => setPhaseStep(1), 280);
    const t2 = window.setTimeout(() => setPhaseStep(2), 620);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [death]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (document.activeElement?.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onRespawn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onRespawn]);

  const theme = PRESENTATION_ACCENTS[style];
  const isFakeWinFlipped = style === 'fake_victory_troll' && phaseStep >= 1;
  const countdownNum = Math.max(1, 3 - phaseStep);
  const progressPct = style === 'fake_restart' ? (phaseStep === 0 ? 37 : phaseStep === 1 ? 99 : 0) : 100;

  return (
    <div
      onClick={onRespawn}
      className="fixed inset-0 z-30 bg-black/58 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          onRespawn();
        }}
        className={`relative w-full max-w-md rounded-2xl glass-panel border p-5 sm:p-6 text-center overflow-hidden transition-all duration-200 ${
          isFakeWinFlipped ? 'border-[#ff2e4c]/80 animate-glitch-shake' : theme.border
        }`}
      >
        <div
          className={`pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-60 h-24 rounded-full blur-2xl transition-colors duration-200 ${
            isFakeWinFlipped ? 'bg-[#ff2e4c]/30' : theme.glow
          }`}
          aria-hidden="true"
        />

        {/* Presentation Style Header Strip */}
        <div className="relative flex items-center justify-between gap-2 text-[11px] font-mono-tabular mb-2">
          <span className="text-[#ff5c77] font-bold">
            মৃত্যু #{deathsThisLevel}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${
              isFakeWinFlipped
                ? 'bg-[#ff2e4c]/20 border-[#ff2e4c]/50 text-[#ff8fa3]'
                : `${theme.badgeBg} ${theme.badgeText}`
            }`}
          >
            {style === 'glitch_shift' && <Zap className="w-3 h-3" />}
            {style === 'fake_restart' && <RefreshCw className="w-3 h-3 animate-spin" />}
            {style === 'character_mock' && <Skull className="w-3 h-3" />}
            {style === 'fake_victory_troll' && (
              isFakeWinFlipped ? <Flame className="w-3 h-3" /> : <Trophy className="w-3 h-3" />
            )}
            {style === 'mysterious_countdown' && <Eye className="w-3 h-3" />}
            {(style === 'title_hijack' || style === 'devil_card_flip' || style === 'surprise_reveal') && (
              <Sparkles className="w-3 h-3" />
            )}
            <span>
              {isFakeWinFlipped
                ? 'হাহা! মিথ্যে বিজয়! 😈'
                : style === 'mysterious_countdown'
                  ? `নতুন ফাঁদ ${countdownNum}...`
                  : theme.tagBn}
            </span>
          </span>
        </div>

        {/* Fake Restart Mini Progress Bar (purely theatrical, non-blocking) */}
        {style === 'fake_restart' && (
          <div className="relative mb-3 px-2">
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  phaseStep >= 2 ? 'bg-[#ff2e4c]' : 'bg-[#f59e0b]'
                }`}
                style={{ width: `${phaseStep >= 2 ? 100 : progressPct}%` }}
              />
            </div>
            <p className="text-[10px] font-mono-tabular text-amber-300/90 mt-1">
              {phaseStep >= 2
                ? 'ত্রুটি নয়—তোর জন্য নতুন চক্রান্ত লোড হয়েছে!'
                : `ম্যাপ রিসেট হচ্ছে... ${progressPct}%`}
            </p>
          </div>
        )}

        {/* Title Hijack Twist */}
        {style === 'title_hijack' && death.evolvedTitleOverride && (
          <div className="relative mb-2 py-1 px-2.5 rounded-lg bg-[#ff2e4c]/12 border border-[#ff2e4c]/35 text-[11px] font-bold text-[#fda4af]">
            পরের নাম বদল: {death.evolvedTitleOverride}
          </div>
        )}

        {/* Main Personalized Troll Line */}
        <h3 className="relative text-xl sm:text-2xl font-bold text-white mt-1 leading-snug text-balance">
          {style === 'fake_victory_troll' && phaseStep === 0
            ? 'অভিনন্দন! তুই জিতে... আরে না!'
            : death.trollMessage}
        </h3>

        {/* Next Evolved Prank Strategy Reveal */}
        {death.prankCategoryBn && (
          <div className="relative mt-3 pt-2.5 border-t border-white/10 flex flex-col items-center gap-0.5">
            <p className="text-[11px] text-zinc-300">
              পরের চাল: <strong className="text-[#d8b4fe]">{death.prankVariationTitle}</strong>{' '}
              <span className="text-zinc-500">({death.prankCategoryBn})</span>
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onRespawn}
          className="relative mt-4 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#ff2e4c] to-[#d91b5c] hover:from-[#ff4560] hover:to-[#eb286b] active:scale-[0.98] text-white font-bold text-sm border border-white/15 transition-all cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4" />
          <span>আবার চেষ্টা কর (Space)</span>
        </button>
      </div>
    </div>
  );
}

interface LevelClearOverlayProps {
  levelId: number;
  worldNameBn: string;
  difficultyNameBn: string;
  roastMessage: string;
  deathsThisLevel: number;
  secretsFound: number;
  onNextLevel: () => void;
}

export function LevelClearOverlay({
  levelId,
  worldNameBn,
  difficultyNameBn,
  roastMessage,
  deathsThisLevel,
  secretsFound,
  onNextLevel,
}: LevelClearOverlayProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (document.activeElement?.tagName === 'BUTTON') return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onNextLevel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNextLevel]);

  return (
    <div className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-md rounded-2xl glass-panel border border-[#22ff88]/50 p-6 sm:p-7 text-center animate-liquid-enter overflow-hidden">
        <div
          className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-56 h-24 rounded-full bg-[#22ff88]/20 blur-2xl"
          aria-hidden="true"
        />
        <p className="relative text-xs font-mono-tabular text-[#22ff88] font-bold">
          লেভেল {levelId} সম্পন্ন · {worldNameBn} · {difficultyNameBn}
        </p>
        <h3 className="relative text-xl sm:text-2xl font-bold text-white mt-2 leading-snug text-balance">
          {roastMessage}
        </h3>
        <p className="relative text-xs text-zinc-400 font-mono-tabular mt-2">
          মৃত্যু: {deathsThisLevel}
          {secretsFound > 0 ? ` · গোপন পথ: ${secretsFound}` : ''}
        </p>
        <button
          type="button"
          onClick={onNextLevel}
          className="relative mt-5 inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#22ff88] hover:bg-[#4aff9e] active:scale-[0.98] text-[#08080c] font-extrabold text-base transition-all cursor-pointer whitespace-nowrap"
        >
          <span>পরের লেভেল ({levelId + 1})</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

interface FakeVictoryOverlayProps {
  onStartPhase2: () => void;
}

export function FakeVictoryOverlay({ onStartPhase2 }: FakeVictoryOverlayProps) {
  const [glitched, setGlitched] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setGlitched(true), 2100);
    const t2 = window.setTimeout(() => onStartPhase2(), 4600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onStartPhase2]);

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/90 backdrop-blur-lg flex items-center justify-center p-5 text-center">
      <div
        className={`w-full max-w-lg rounded-2xl p-8 border transition-colors duration-300 ${
          glitched
            ? 'glass-panel border-[#ff2e4c] animate-glitch-shake'
            : 'glass-panel border-[#22ff88]/60 animate-liquid-enter'
        }`}
      >
        {!glitched ? (
          <>
            <Trophy className="w-12 h-12 text-[#22ff88] mx-auto" />
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-4 text-balance">
              অভিনন্দন! তুই প্রায় জিতে গেছিস...
            </h2>
            <p className="text-sm text-[#22ff88] mt-2">
              সব লেভেল শেষ করার জন্য প্রস্তুত হ...
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#ff2e4c] text-balance">
              হা হা! এত সহজে ছেড়ে দেব ভেবেছিলি?
            </h2>
            <p className="text-base text-zinc-200 mt-3">
              আসল শেষ পরীক্ষা এখনো বাকি! প্রস্তুত থাক...
            </p>
          </>
        )}
      </div>
    </div>
  );
}

interface FinalVictoryModalProps {
  playerName: string;
  progress: PlayerProgress;
  runDeaths: number;
  onContinueInfinite: () => void;
  onPlayAgain: () => void;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export function FinalVictoryModal({
  playerName,
  progress,
  runDeaths,
  onContinueInfinite,
  onPlayAgain,
  onLevelSelect,
  onMainMenu,
}: FinalVictoryModalProps) {
  const mascotRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = mascotRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const renderMascot = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const glow = ctx.createRadialGradient(54, 82, 4, 54, 82, 40);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.38)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(54, 82, 40, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(54, 84);
      ctx.scale(1.9, 1.9);
      drawMascotCharacter(ctx, {
        x: 0,
        y: 0,
        time: t,
        facing: 1,
        animState: 'victory',
        runCycle: t * 4,
        scaleX: 1,
        scaleY: 1,
        gravityScale: 1,
        leanAngle: 0,
        controlsReversed: false,
        allowBloom: true,
        eyeMood: 'victory',
        energyPulse: 0.72,
        victoryStyle: 'legendary_victory',
        victoryTime: t,
      });
      ctx.restore();
      rafId = window.requestAnimationFrame(renderMascot);
    };
    rafId = window.requestAnimationFrame(renderMascot);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[#06060a]/88 backdrop-blur-lg flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg rounded-2xl glass-panel border border-[#facc15]/60 p-5 sm:p-7 text-center animate-liquid-enter overflow-hidden">
        <div
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-36 rounded-full bg-[#facc15]/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col items-center">
          <h2 className="font-display font-black tracking-[0.08em] text-3xl sm:text-4xl uppercase victory-3d-text animate-victory-slam animate-victory-shimmer">
            VICTORY!
          </h2>
          <canvas
            ref={mascotRef}
            width={108}
            height={102}
            className="mt-1 block"
            aria-label="চূড়ান্ত বিজয়ী হিরো"
          />
        </div>

        <h3 className="relative text-xl sm:text-2xl font-extrabold text-white mt-1 text-balance">
          বস জয় করলি, <span className="text-[#22ff88]">{playerName}</span>!
        </h3>
        <p className="relative text-sm text-zinc-300 mt-1.5">
          অবিশ্বাস্য! প্রথম ২০টি লেভেলের সব ফাঁদ পেরিয়েছিস—কিন্তু আসল{' '}
          <strong className="text-[#a855f7]">অনন্ত জগৎ (লেভেল ২১+)</strong> এখন তোর জন্য অপেক্ষা করছে!
        </p>

        <div className="relative mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl glass-subcard p-3 border border-white/10">
            <p className="text-xs text-zinc-400">এই রানের মৃত্যু</p>
            <p className="text-xl font-bold font-mono-tabular text-[#ff2e4c] mt-1">{runDeaths}</p>
          </div>
          <div className="rounded-xl glass-subcard p-3 border border-white/10">
            <p className="text-xs text-zinc-400">মোট মৃত্যু</p>
            <p className="text-xl font-bold font-mono-tabular text-white mt-1">{progress.totalDeaths}</p>
          </div>
          <div className="rounded-xl glass-subcard p-3 border border-white/10">
            <p className="text-xs text-zinc-400">ফাঁদ ট্রিগার</p>
            <p className="text-xl font-bold font-mono-tabular text-[#a855f7] mt-1">
              {progress.totalTrollsTriggered}
            </p>
          </div>
        </div>

        <div className="relative mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onContinueInfinite}
            className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#22ff88] via-[#4ade80] to-[#facc15] hover:brightness-110 active:scale-[0.98] text-[#08080c] font-extrabold text-base flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <InfinityIcon className="w-5 h-5" />
            <span>অনন্ত মোড চালাও (লেভেল ২১+)</span>
          </button>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onLevelSelect}
              className="flex-1 py-3 px-4 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              ওয়ার্ল্ড ম্যাপ
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 py-3 px-4 rounded-xl glass-subcard hover:bg-white/10 border border-white/10 text-zinc-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              লেভেল ১ থেকে
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-3 px-4 rounded-xl bg-transparent hover:bg-white/5 text-zinc-400 hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              মেনু
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
