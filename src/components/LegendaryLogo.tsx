import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';

type IntroStage =
  | 'darkness'
  | 'energy_gather'
  | 'assemble'
  | 'light_sweep'
  | 'energy_impact'
  | 'subtitle'
  | 'idle';

interface LegendaryLogoProps {
  externalPulseKey?: number;
  skipIntro?: boolean;
  onEnergyPulse?: () => void;
  onRevealComplete?: () => void;
  onLogoInteract?: () => void;
}

const SPARK_MOTES = [
  { left: '10%', top: '26%', delay: '0s', dur: '4.6s', col: '#ff2e4c', size: 3 },
  { left: '24%', top: '12%', delay: '0.8s', dur: '5.2s', col: '#e4e4e7', size: 2.5 },
  { left: '42%', top: '20%', delay: '1.7s', dur: '4.9s', col: '#a855f7', size: 3 },
  { left: '58%', top: '14%', delay: '0.4s', dur: '5.5s', col: '#ff4d6d', size: 2.5 },
  { left: '74%', top: '24%', delay: '1.3s', dur: '4.4s', col: '#22ff88', size: 2.5 },
  { left: '88%', top: '18%', delay: '2.1s', dur: '5.1s', col: '#ff2e4c', size: 3 },
  { left: '34%', top: '76%', delay: '1.1s', dur: '5.3s', col: '#c084fc', size: 2.5 },
  { left: '66%', top: '74%', delay: '2.4s', dur: '4.8s', col: '#ff2e4c', size: 2.5 },
];

export function LegendaryLogo({
  externalPulseKey = 0,
  skipIntro = false,
  onEnergyPulse,
  onRevealComplete,
  onLogoInteract,
}: LegendaryLogoProps) {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [stage, setStage] = useState<IntroStage>(
    skipIntro || reducedMotion ? 'idle' : 'darkness'
  );
  const [sweepKey, setSweepKey] = useState(0);
  const [impactKey, setImpactKey] = useState(0);
  const [tapGlitchKey, setTapGlitchKey] = useState(0);

  const onPulseRef = useRef(onEnergyPulse);
  const onCompleteRef = useRef(onRevealComplete);
  onPulseRef.current = onEnergyPulse;
  onCompleteRef.current = onRevealComplete;

  // Staged 5.5s Cinematic Intro Sequence
  useEffect(() => {
    if (skipIntro || reducedMotion) {
      setStage('idle');
      onCompleteRef.current?.();
      return;
    }

    const timers: number[] = [];
    timers.push(window.setTimeout(() => setStage('energy_gather'), 280));
    timers.push(window.setTimeout(() => setStage('assemble'), 1150));
    timers.push(
      window.setTimeout(() => {
        setStage('light_sweep');
        setSweepKey((k) => k + 1);
      }, 2550)
    );
    timers.push(
      window.setTimeout(() => {
        setStage('energy_impact');
        setImpactKey((k) => k + 1);
        onPulseRef.current?.();
      }, 3550)
    );
    timers.push(window.setTimeout(() => setStage('subtitle'), 4200));
    timers.push(
      window.setTimeout(() => {
        setStage('idle');
        onCompleteRef.current?.();
      }, 5300)
    );

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [skipIntro, reducedMotion]);

  // Trigger synchronized crimson sweep + energy pulse when character is tapped
  useEffect(() => {
    if (externalPulseKey <= 0) return;
    setSweepKey((k) => k + 1);
    setImpactKey((k) => k + 1);
  }, [externalPulseKey]);

  const titleVisible =
    stage === 'assemble' ||
    stage === 'light_sweep' ||
    stage === 'energy_impact' ||
    stage === 'subtitle' ||
    stage === 'idle';

  const subtitleVisible = stage === 'subtitle' || stage === 'idle';
  const showGatheringEnergy = stage === 'darkness' || stage === 'energy_gather';

  const handleTapLogo = () => {
    soundEngine.unlock();
    soundEngine.playLogoGlitch();
    setSweepKey((k) => k + 1);
    setImpactKey((k) => k + 1);
    setTapGlitchKey((k) => k + 1);
    onLogoInteract?.();
  };

  return (
    <div className="relative w-fit select-none">
      {/* Stage 1 & 2: Energy Formation Converging Arcs (non-blocking) */}
      {showGatheringEnergy && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full border border-[#ff2e4c]/65 animate-energy-gather" />
          <div className="absolute w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[radial-gradient(circle,rgba(255,46,76,0.5)_0%,rgba(168,85,247,0.28)_48%,transparent_72%)] animate-energy-core-charge" />
        </div>
      )}

      {/* Stage 5 & Sync Pulse: Controlled Radial Energy Impact Ring */}
      {impactKey > 0 && (
        <div
          key={`impact-${impactKey}`}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[78%] h-[78%] rounded-full border-2 border-[#ff2e4c]/75 animate-energy-impact-ring z-20"
        />
      )}

      {/* Tiny Ambient Floating Particles around Completed Logo */}
      {titleVisible && (
        <div aria-hidden="true" className="pointer-events-none absolute -inset-3 overflow-hidden z-10">
          {SPARK_MOTES.map((m, idx) => (
            <span
              key={idx}
              style={{
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                backgroundColor: m.col,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
              className="absolute rounded-full opacity-0 animate-logo-mote"
            />
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleTapLogo();
        }}
        aria-label="মাথা গরম লোগো"
        className="relative text-left w-fit rounded-xl focus-visible:outline-2 focus-visible:outline-[#ff2e4c] cursor-pointer group"
      >
        {/* Dramatic Crimson Light Sweep Slash across Logo */}
        {sweepKey > 0 && (
          <div
            key={`sweep-${sweepKey}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-8 w-28 bg-gradient-to-r from-transparent via-[#ff2e4c]/65 to-transparent animate-crimson-sweep z-30"
          />
        )}

        <div
          className={`transition-all duration-700 ease-out ${
            titleVisible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-2 scale-[1.06]'
          }`}
        >
          <svg
            key={`svg-${tapGlitchKey}`}
            viewBox="0 0 560 154"
            className={`w-[clamp(185px,29vw,460px)] h-auto overflow-visible ${
              tapGlitchKey > 0
                ? 'animate-logo-tap-glitch'
                : stage === 'idle'
                  ? 'animate-logo-idle-breath'
                  : ''
            }`}
            role="img"
            aria-label="মাথা গরম MATHA GOROM"
          >
            <defs>
              {/* Deep Crimson & Ruby-Red Metallic Gradient */}
              <linearGradient id="mgRubyMetal" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff1f2" />
                <stop offset="16%" stopColor="#fda4af" />
                <stop offset="34%" stopColor="#ff2e4c" />
                <stop offset="62%" stopColor="#be123c" />
                <stop offset="86%" stopColor="#881337" />
                <stop offset="100%" stopColor="#4c0519" />
              </linearGradient>

              {/* Specular Top Silver Bevel Highlight */}
              <linearGradient id="mgSilverBevel" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f4f4f5" stopOpacity="0.95" />
                <stop offset="35%" stopColor="#fda4af" stopOpacity="0.85" />
                <stop offset="65%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#e879f9" stopOpacity="0.8" />
              </linearGradient>

              {/* Metallic Crest & Horn Crown Gradient */}
              <linearGradient id="mgCrestMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor="#ff2e4c" />
                <stop offset="75%" stopColor="#9f1239" />
                <stop offset="100%" stopColor="#581c87" />
              </linearGradient>

              {/* Subtitle Brushed Chrome Gradient */}
              <linearGradient id="mgSubtitleChrome" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a1a1aa" />
                <stop offset="28%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#fda4af" />
                <stop offset="80%" stopColor="#e4e4e7" />
                <stop offset="100%" stopColor="#a1a1aa" />
              </linearGradient>

              {/* Slow Ambient Specular Light Reflection Sweep */}
              <linearGradient id="mgSpecularSweep" x1="-100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                <stop offset="42%" stopColor="rgba(255,46,76,0.08)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0.68)" />
                <stop offset="58%" stopColor="rgba(255,46,76,0.1)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                <animate
                  attributeName="x1"
                  values="-120%;200%;-120%"
                  dur="6.5s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="x2"
                  values="-20%;300%;-20%"
                  dur="6.5s"
                  repeatCount="indefinite"
                />
              </linearGradient>

              <filter id="mgPremiumDrop" x="-15%" y="-15%" width="130%" height="135%">
                <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#000000" floodOpacity="0.92" />
                <feDropShadow dx="0" dy="0" stdDeviation="8" floodColor="#ff2e4c" floodOpacity="0.45" />
              </filter>
            </defs>

            {/* Custom Metallic Devil-Crown Emblem + Bevel Trim */}
            <g transform="translate(8, 2)">
              <path
                d="M2 27 L14 6 L26 23 L38 4 L50 23 L62 6 L74 27 L67 31 L9 31 Z"
                fill="#16060f"
                stroke="#ff2e4c"
                strokeWidth="1.2"
              />
              <path
                d="M5 26 L15 9 L26 24 L38 7 L50 24 L61 9 L71 26 Z"
                fill="url(#mgCrestMetal)"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="0.7"
              />
              {/* Metallic Bevel Base Bar */}
              <rect x="2" y="33" width="72" height="3.2" rx="1.6" fill="#270a18" />
              <rect x="4" y="33.5" width="44" height="2" rx="1" fill="#ff2e4c" />
              <rect x="50" y="33.5" width="22" height="2" rx="1" fill="#22ff88" />
            </g>

            {/* Multi-Layer 3D Extrusion Depth Stack (authentic metallic block depth) */}
            {[6, 4.5, 3, 1.5].map((d, idx) => (
              <text
                key={idx}
                x={10 + d * 0.7}
                y={104 + d}
                fill={idx === 0 ? '#090308' : idx === 1 ? '#260614' : idx === 2 ? '#450a22' : '#6b0f2d'}
                stroke={idx === 0 ? '#050205' : 'none'}
                strokeWidth={idx === 0 ? '3.5' : '0'}
                fontFamily="'Hind Siliguri', sans-serif"
                fontWeight="700"
                fontSize="80"
                letterSpacing="-1"
              >
                মাথা গরম
              </text>
            ))}

            {/* Primary 3D Metallic Ruby-Crimson Face + Silver Bevel Stroke */}
            <text
              x="9"
              y="102"
              fill="url(#mgRubyMetal)"
              stroke="url(#mgSilverBevel)"
              strokeWidth="1.35"
              filter="url(#mgPremiumDrop)"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="80"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            {/* Inner Top Specular Bevel Highlight Edge */}
            <text
              x="9"
              y="100.8"
              fill="none"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="0.65"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="80"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            {/* Ambient Specular Light Reflection Sweep */}
            <text
              x="9"
              y="102"
              fill="url(#mgSpecularSweep)"
              fontFamily="'Hind Siliguri', sans-serif"
              fontWeight="700"
              fontSize="80"
              letterSpacing="-1"
            >
              মাথা গরম
            </text>

            {/* Stage 6: Subtitle Reveal — MATHA GOROM */}
            <g
              style={{
                transition: 'opacity 600ms cubic-bezier(0.16, 1, 0.3, 1), transform 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                opacity: subtitleVisible ? 1 : 0,
                transform: subtitleVisible ? 'translateY(0px)' : 'translateY(8px)',
              }}
            >
              {/* Metallic Accent Wing Lines flanking subtitle */}
              <rect x="11" y="128" width="26" height="2" rx="1" fill="#ff2e4c" />
              <rect x="40" y="128.5" width="8" height="1" rx="0.5" fill="#e4e4e7" />
              <text
                x="56"
                y="135"
                fill="url(#mgSubtitleChrome)"
                fontFamily="'Bricolage Grotesque', sans-serif"
                fontWeight="800"
                fontSize="20"
                letterSpacing="8"
              >
                MATHA GOROM
              </text>
              <rect x="330" y="128" width="52" height="2" rx="1" fill="url(#mgSilverBevel)" opacity="0.7" />
            </g>
          </svg>
        </div>
      </button>
    </div>
  );
}
