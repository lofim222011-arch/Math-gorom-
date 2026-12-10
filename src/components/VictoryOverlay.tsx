import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Crown,
  Home,
  Loader2,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { drawMascotCharacter } from '../game/character';
import type { GraphicsSettings, VictoryClearPayload, VoiceLanguageMode } from '../game/types';
import { VICTORY_STYLE_META, formatVictoryTime } from '../game/victorySystem';
import {
  victoryTrollAI,
  type VictoryAISessionSnapshot,
} from '../game/victoryTrollBrain';

interface VictoryOverlayProps {
  data: VictoryClearPayload;
  playerName: string;
  totalDeaths: number;
  worldNameBn: string;
  difficultyNameBn: string;
  graphics: GraphicsSettings;
  voiceEnabled: boolean;
  voiceVolume: number;
  voiceLanguage: VoiceLanguageMode;
  onReplay: () => void;
  onNextLevel: () => void;
  onHome: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
  isStar: boolean;
}

export function VictoryOverlay({
  data,
  playerName,
  totalDeaths,
  worldNameBn,
  difficultyNameBn,
  graphics,
  voiceEnabled,
  voiceVolume,
  voiceLanguage,
  onReplay,
  onNextLevel,
  onHome,
}: VictoryOverlayProps) {
  const styleMeta = VICTORY_STYLE_META[data.victoryStyle];
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mascotCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [aiSnap, setAiSnap] = useState<VictoryAISessionSnapshot | null>(null);

  const particleBudget = useMemo(() => {
    if (graphics.performanceMode || graphics.particleQuality === 'low') return 26;
    if (graphics.particleQuality === 'medium') return 52;
    return 84;
  }, [graphics.performanceMode, graphics.particleQuality]);

  // Launch VictoryTrollAI brain session for real dynamic Bengali text & speech generation
  useEffect(() => {
    const unsub = victoryTrollAI.subscribe((snap) => {
      setAiSnap(snap);
    });

    void victoryTrollAI.beginVictorySession({
      victoryStyle: data.victoryStyle,
      voiceEnabled,
      voiceVolume,
      voiceLanguage,
      context: {
        playerName,
        levelId: data.levelId,
        levelTitle: data.levelTitle,
        worldNameBn,
        difficultyNameBn,
        completionTimeSec: data.timeTakenSec,
        deathsThisLevel: data.deathsThisLevel,
        totalDeaths,
        secretsFound: data.secretsFound,
        trapTypesEncountered: data.trapTypesEncountered,
        isNewBestTime: data.isNewBestTime,
        previousBestTimeSec: data.previousBestTimeSec,
      },
    });

    return () => {
      unsub();
      victoryTrollAI.dispose();
    };
  }, [
    data,
    playerName,
    totalDeaths,
    worldNameBn,
    difficultyNameBn,
    voiceEnabled,
    voiceVolume,
    voiceLanguage,
  ]);

  // Keyboard shortcuts (Space/Enter -> Next Level, R -> Replay)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (document.activeElement?.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) {
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        victoryTrollAI.dispose();
        onNextLevel();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        victoryTrollAI.dispose();
        onReplay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNextLevel, onReplay]);

  // Lightweight GPU-friendly confetti backdrop canvas
  useEffect(() => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const maxFpsMs = graphics.performanceMode || graphics.particleQuality === 'low' ? 32 : 16;

    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = styleMeta.confettiPalette;
    const pieces: ConfettiPiece[] = Array.from({ length: particleBudget }, (_, idx) => {
      const w = window.innerWidth;
      const fromLeft = idx % 2 === 0;
      return {
        x: fromLeft ? w * (0.1 + Math.random() * 0.35) : w * (0.55 + Math.random() * 0.35),
        y: -20 - Math.random() * 240,
        vx: (Math.random() - 0.5) * 95,
        vy: 85 + Math.random() * 145,
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        color: palette[idx % palette.length],
        isStar: idx % 5 === 0,
      };
    });

    if (prefersReduced) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const p of pieces) {
        ctx.save();
        ctx.translate(p.x, Math.abs(p.y) % window.innerHeight);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      return () => window.removeEventListener('resize', resize);
    }

    let rafId = 0;
    let lastTs = performance.now();
    let lastDraw = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < maxFpsMs) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      lastDraw = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.x += p.vx * dt + Math.sin(now * 0.002 + i) * 14 * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        if (p.y > h + 24) {
          p.y = -18;
          p.x = Math.random() * w;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.85;
        if (p.isStar) {
          ctx.beginPath();
          const r = p.w * 0.65;
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.35, 0);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.35, r * 0.35);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.35, r * 0.35);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.35, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [particleBudget, styleMeta, graphics.performanceMode, graphics.particleQuality]);

  // Animated Victory Mascot stage synced directly to VictoryTrollAI emotion & speech waveform
  useEffect(() => {
    const canvas = mascotCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    let prev = start;
    const allowBloom = graphics.bloom && !graphics.performanceMode;

    const drawFrame = (now: number) => {
      const elapsed = (now - start) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;

      const { emotionFrame, mouthOpen } = victoryTrollAI.sampleAnimationFrame(dt, elapsed);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const auraGrad = ctx.createRadialGradient(w * 0.5, h * 0.82, 4, w * 0.5, h * 0.82, 46);
      auraGrad.addColorStop(0, styleMeta.glowRgba);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.82, 46, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(w * 0.5, h * 0.84);
      ctx.scale(2.15, 2.15);
      drawMascotCharacter(ctx, {
        x: 0,
        y: 0,
        time: elapsed,
        facing: 1,
        animState: emotionFrame.animState,
        runCycle: elapsed * 4,
        scaleX: 1,
        scaleY: 1,
        gravityScale: 1,
        leanAngle: 0,
        controlsReversed: false,
        allowBloom,
        eyeMood: emotionFrame.eyeMood,
        headTilt: emotionFrame.headTilt,
        reactTimer: emotionFrame.reactTimer,
        energyPulse: emotionFrame.energyPulse,
        isSurprised: emotionFrame.isSurprised,
        mouthOpen,
        victoryStyle: data.victoryStyle,
        victoryTime: elapsed,
      });
      ctx.restore();

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [data.victoryStyle, graphics.bloom, graphics.performanceMode, styleMeta.glowRgba]);

  const isThinking = !aiSnap || aiSnap.status === 'thinking';
  const generated = aiSnap?.generated ?? null;
  const speech = aiSnap?.speech ?? victoryTrollAI.speechGenerator.getState();
  const isMuted = aiSnap?.muted ?? false;

  const speechStatusLabel = (() => {
    if (isThinking) return null;
    if (isMuted || speech.status === 'muted') return 'ভয়েস মিউট করা';
    if (speech.status === 'generating') return 'বাংলা ভয়েস তৈরি হচ্ছে...';
    if (speech.status === 'playing') {
      return speech.engineUsed === 'gemini_tts' ? 'AI বাংলা ভয়েসে বলছে' : 'বাংলা ভয়েসে বলছে';
    }
    if (speech.status === 'ready' && speech.isAudioVerified) {
      return 'ভয়েস প্রস্তুত — আবার শুনতে ক্লিক কর';
    }
    if (speech.status === 'unavailable') {
      return speech.errorMessage || 'বাংলা ভয়েস অডিও অনুপলব্ধ';
    }
    return null;
  })();

  return (
    <div className="fixed inset-0 z-40 bg-[#05050a]/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-hidden">
      <canvas
        ref={confettiCanvasRef}
        className="pointer-events-none fixed inset-0 z-0 w-full h-full"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-75"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${styleMeta.glowRgba} 0%, rgba(255, 46, 76, 0.14) 36%, rgba(5, 5, 10, 0) 70%)`,
        }}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full max-w-2xl rounded-2xl glass-panel border px-5 py-4 sm:px-7 sm:py-5 animate-liquid-enter overflow-hidden ${
          styleMeta.isRare ? 'border-[#facc15]/75' : 'border-[#facc15]/45'
        }`}
      >
        <div
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full blur-3xl opacity-65"
          style={{ background: styleMeta.primaryGold }}
          aria-hidden="true"
        />

        {/* Header Context */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <span className="text-zinc-300 font-semibold">
            লেভেল <strong className="text-[#22ff88]">{data.levelId}</strong> · {worldNameBn} ·{' '}
            <span className="text-zinc-400">{difficultyNameBn}</span>
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-bold"
            style={{ color: styleMeta.isRare ? '#fde047' : styleMeta.emeraldAccent }}
          >
            {styleMeta.isRare ? <Crown className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{styleMeta.titleBn}</span>
          </span>
        </div>

        {/* 3D Animated VICTORY! Header */}
        <div className="relative text-center mt-1">
          <h2 className="font-display font-black tracking-[0.08em] text-4xl sm:text-5xl leading-none uppercase victory-3d-text animate-victory-slam animate-victory-shimmer">
            VICTORY!
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-amber-200/90 mt-1">
            {styleMeta.subtitleBn} — <span className="text-white">{playerName || 'বীর'}</span>
          </p>
        </div>

        {/* Center Stage: Live Lip-Synced Character + Dynamic Victory Troll AI Message + Metrics */}
        <div className="relative mt-3 flex flex-col sm:flex-row items-center gap-3.5 sm:gap-5">
          {/* Mascot Canvas Stage */}
          <div className="relative shrink-0 w-28 h-28 sm:w-32 sm:h-32 rounded-2xl glass-subcard border border-white/12 flex items-center justify-center overflow-hidden">
            <canvas
              ref={mascotCanvasRef}
              width={132}
              height={132}
              className="w-full h-full block"
              aria-label="বিজয়ী ক্যারেক্টার অ্যানিমেশন"
            />
          </div>

          {/* Right Column: AI Dialogue Card + Voice Controls + Tabular Stats */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-2.5 text-center sm:text-left">
            <div
              className={`rounded-xl px-4 py-3 border transition-colors duration-300 ${
                generated?.source === 'gemini_ai'
                  ? 'bg-[#ff2e4c]/12 border-[#ff2e4c]/45'
                  : 'bg-white/6 border-white/14'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#ff8fa3]">
                  মাথা গরম AI রিয়্যাকশন
                </span>

                {/* Voice Replay & Mute Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isThinking || speech.status === 'generating'}
                    onClick={() => void victoryTrollAI.replayVoice()}
                    aria-label="ভয়েস আবার শুনুন"
                    className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-45 text-[11px] font-semibold text-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>আবার শুনুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => victoryTrollAI.toggleMute()}
                    aria-label={isMuted ? 'ভয়েস চালু কর' : 'ভয়েস মিউট কর'}
                    className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-zinc-200 transition-colors cursor-pointer"
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#22ff88]" />
                    )}
                  </button>
                </div>
              </div>

              {isThinking ? (
                <div className="flex items-center justify-center sm:justify-start gap-2 py-1.5 text-sm text-zinc-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#facc15]" />
                  <span>মাথা গরম তোর পারফরম্যান্স দেখে নতুন কিছু ভাবছে...</span>
                </div>
              ) : (
                <>
                  <p className="text-base sm:text-lg font-bold text-white leading-snug text-balance animate-victory-roast">
                    “{generated?.message}”
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-[11px]">
                    {speechStatusLabel && (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          speech.status === 'playing'
                            ? 'text-[#22ff88]'
                            : speech.status === 'unavailable'
                              ? 'text-amber-300/90'
                              : 'text-zinc-400'
                        }`}
                      >
                        {speech.status === 'generating' && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>{speechStatusLabel}</span>
                      </span>
                    )}
                    {generated?.source === 'offline_fallback' && generated.unavailableReason && (
                      <span className="text-amber-300/85">{generated.unavailableReason}</span>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Clean Tabular Metrics */}
            <div className="grid grid-cols-3 gap-2 pt-0.5 text-center sm:text-left font-mono-tabular">
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-1 text-[11px] text-zinc-400">
                  <Timer className="w-3 h-3 text-[#facc15]" />
                  <span>সময়</span>
                </div>
                <div className="flex items-baseline justify-center sm:justify-start gap-1.5 mt-0.5">
                  <span className="text-base sm:text-lg font-bold text-white">
                    {formatVictoryTime(data.timeTakenSec)}
                  </span>
                  {data.isNewBestTime && (
                    <span className="text-[10px] font-bold text-[#facc15]">নতুন রেকর্ড!</span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-zinc-400">চেষ্টা / মৃত্যু</div>
                <div className="flex items-baseline justify-center sm:justify-start gap-1.5 mt-0.5">
                  <span
                    className={`text-base sm:text-lg font-bold ${
                      data.isZeroDeath ? 'text-[#22ff88]' : 'text-[#ff5c77]'
                    }`}
                  >
                    {data.attemptsCount ?? data.deathsThisLevel + 1} / {data.deathsThisLevel}
                  </span>
                  {data.isZeroDeath && (
                    <span className="text-[10px] font-bold text-[#22ff88]">নিখুঁত!</span>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-center sm:justify-start gap-1 text-[11px] text-zinc-400">
                  <Trophy className="w-3 h-3 text-[#22ff88]" />
                  <span>সেরা রেকর্ড</span>
                </div>
                <div className="text-base sm:text-lg font-bold text-[#22ff88] mt-0.5">
                  {data.previousBestTimeSec !== null
                    ? formatVictoryTime(Math.min(data.previousBestTimeSec, data.timeTakenSec))
                    : formatVictoryTime(data.timeTakenSec)}{' '}
                  <span className="text-[11px] text-zinc-400 font-normal">
                    ({data.bestDeaths} মৃত্যু)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Immediate Action Buttons */}
        <div className="relative mt-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              victoryTrollAI.dispose();
              onHome();
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl glass-subcard hover:bg-white/10 border border-white/15 text-zinc-200 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>হোম</span>
          </button>

          <button
            type="button"
            onClick={() => {
              victoryTrollAI.dispose();
              onReplay();
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl glass-subcard hover:bg-white/12 border border-[#facc15]/35 text-amber-200 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>আবার খেল</span>
          </button>

          <button
            type="button"
            onClick={() => {
              victoryTrollAI.dispose();
              onNextLevel();
            }}
            className="flex-1 sm:flex-initial min-w-[168px] min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#22ff88] via-[#4ade80] to-[#facc15] hover:brightness-110 active:scale-[0.98] text-[#07070c] font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(34,255,136,0.35)] transition-all cursor-pointer whitespace-nowrap"
          >
            <span>পরের লেভেল ({data.levelId + 1})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
