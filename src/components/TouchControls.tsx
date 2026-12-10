import { useCallback, useEffect, useRef, useState } from 'react';

interface TouchControlsProps {
  opacity: number;
  hapticsEnabled: boolean;
  onAxisChange: (axisX: number) => void;
  onJumpChange: (pressed: boolean) => void;
}

const JOYSTICK_RADIUS = 52; // outer ring half-size minus knob padding

export function TouchControls({
  opacity,
  hapticsEnabled,
  onAxisChange,
  onJumpChange,
}: TouchControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [jumpPressed, setJumpPressed] = useState(false);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const jumpPointerIdRef = useRef<number | null>(null);
  const lastHapticDirRef = useRef<number>(0);

  const onAxisChangeRef = useRef(onAxisChange);
  onAxisChangeRef.current = onAxisChange;
  const onJumpChangeRef = useRef(onJumpChange);
  onJumpChangeRef.current = onJumpChange;

  const resetAllTouchInputs = useCallback(() => {
    joyPointerIdRef.current = null;
    jumpPointerIdRef.current = null;
    lastHapticDirRef.current = 0;
    setKnob({ x: 0, y: 0, active: false });
    setJumpPressed(false);
    onAxisChangeRef.current(0);
    onJumpChangeRef.current(false);
  }, []);

  useEffect(() => {
    const handleGlobalRelease = () => {
      resetAllTouchInputs();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        resetAllTouchInputs();
      }
    };
    window.addEventListener('blur', handleGlobalRelease);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleGlobalRelease);
      document.removeEventListener('visibilitychange', handleVisibility);
      resetAllTouchInputs();
    };
  }, [resetAllTouchInputs]);

  const triggerHaptic = (ms: number) => {
    if (!hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore unsupported browsers
      }
    }
  };

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOYSTICK_RADIUS, dist);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist * 0.45; // subtle vertical give, primary horizontal

    setKnob({ x: kx, y: ky, active: true });

    // Normalize horizontal axis with small 0.14 deadzone
    const rawNorm = kx / JOYSTICK_RADIUS;
    const absNorm = Math.abs(rawNorm);
    const axisX =
      absNorm < 0.14 ? 0 : Math.sign(rawNorm) * ((absNorm - 0.14) / (1 - 0.14));

    const dir = Math.abs(axisX) > 0.2 ? Math.sign(axisX) : 0;
    if (dir !== 0 && dir !== lastHapticDirRef.current) {
      triggerHaptic(8);
      lastHapticDirRef.current = dir;
    } else if (dir === 0) {
      lastHapticDirRef.current = 0;
    }

    onAxisChange(axisX);
  };

  const releaseJoystick = (pointerId?: number) => {
    if (pointerId !== undefined && joyPointerIdRef.current !== pointerId) return;
    joyPointerIdRef.current = null;
    lastHapticDirRef.current = 0;
    setKnob({ x: 0, y: 0, active: false });
    onAxisChange(0);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (joyPointerIdRef.current !== null && joyPointerIdRef.current !== e.pointerId) {
      releaseJoystick();
    }
    joyPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if browser disallows capture
    }
    triggerHaptic(10);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    releaseJoystick(e.pointerId);
  };

  const releaseJump = (pointerId?: number) => {
    if (pointerId !== undefined && jumpPointerIdRef.current !== pointerId) return;
    jumpPointerIdRef.current = null;
    setJumpPressed(false);
    onJumpChange(false);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (jumpPointerIdRef.current !== null && jumpPointerIdRef.current !== e.pointerId) {
      releaseJump();
    }
    jumpPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if browser disallows capture
    }
    setJumpPressed(true);
    triggerHaptic(14);
    onJumpChange(true);
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (jumpPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    releaseJump(e.pointerId);
  };

  const activeDir = knob.x < -10 ? 'left' : knob.x > 10 ? 'right' : 'neutral';

  return (
    <div
      style={{
        opacity,
        paddingLeft: 'max(16px, env(safe-area-inset-left))',
        paddingRight: 'max(16px, env(safe-area-inset-right))',
        paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
      }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between"
    >
      {/* BOTTOM-LEFT: Floating Frosted-Glass Virtual Joystick */}
      <div
        ref={joyBaseRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        onLostPointerCapture={handleJoyUp}
        role="slider"
        aria-label="মুভমেন্ট জয়স্টিক"
        aria-valuetext={activeDir}
        className={`pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 rounded-full flex items-center justify-center touch-none transition-shadow duration-150 ${
          knob.active
            ? 'bg-[#141422]/65 border-2 border-[#a855f7]/75 shadow-[0_0_28px_rgba(168,85,247,0.38),inset_0_1px_0_rgba(255,255,255,0.18)]'
            : 'bg-[#10101a]/48 border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)]'
        } backdrop-blur-md`}
      >
        {/* Inner directional track & left/right chevron cues */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
        <span
          className={`pointer-events-none absolute left-3 text-xs font-bold transition-colors ${
            activeDir === 'left' ? 'text-[#22ff88]' : 'text-zinc-500'
          }`}
        >
          ◀
        </span>
        <span
          className={`pointer-events-none absolute right-3 text-xs font-bold transition-colors ${
            activeDir === 'right' ? 'text-[#22ff88]' : 'text-zinc-500'
          }`}
        >
          ▶
        </span>

        {/* Animated Joystick Knob */}
        <div
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0) scale(${knob.active ? 1.06 : 1})`,
            transition: knob.active
              ? 'box-shadow 120ms ease'
              : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`pointer-events-none w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center border ${
            knob.active
              ? 'bg-gradient-to-br from-[#a855f7] to-[#ff2e4c] border-white/45 shadow-[0_0_22px_rgba(255,46,76,0.65)]'
              : 'bg-gradient-to-br from-[#27273b]/90 to-[#141420]/95 border-white/25 shadow-[0_6px_18px_rgba(0,0,0,0.65)]'
          }`}
        >
          <div className="w-5 h-5 rounded-full bg-white/25 border border-white/30" />
        </div>
      </div>

      {/* BOTTOM-RIGHT: Large Circular Jump Button */}
      <button
        type="button"
        aria-label="লাফ দাও"
        onPointerDown={handleJumpDown}
        onPointerUp={handleJumpUp}
        onPointerCancel={handleJumpUp}
        onLostPointerCapture={handleJumpUp}
        style={{
          transform: jumpPressed ? 'scale(0.91)' : 'scale(1)',
        }}
        className={`pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center touch-none backdrop-blur-md transition-all duration-100 cursor-pointer ${
          jumpPressed
            ? 'bg-gradient-to-br from-[#22ff88]/85 to-[#0ea568]/90 border-2 border-white/60 shadow-[0_0_34px_rgba(34,255,136,0.72)]'
            : 'bg-gradient-to-br from-[#9d4edd]/45 to-[#181428]/75 border-2 border-[#a855f7]/65 shadow-[0_12px_32px_rgba(0,0,0,0.65),0_0_24px_rgba(168,85,247,0.3)]'
        }`}
      >
        {/* Minimal Jumping Character / Upward Jump Icon */}
        <svg
          viewBox="0 0 48 48"
          className="w-11 h-11 sm:w-12 sm:h-12 pointer-events-none"
          aria-hidden="true"
        >
          {/* Upward motion arc */}
          <path
            d="M14 15 L24 6 L34 15"
            fill="none"
            stroke={jumpPressed ? '#08080c' : '#22ff88'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Stylized jumping silhouette */}
          <circle
            cx="24"
            cy="21"
            r="4.2"
            fill={jumpPressed ? '#08080c' : '#ffffff'}
          />
          <path
            d="M17 29 L24 25 L31 29 M24 25 L24 33 L18 40 M24 33 L30 38"
            fill="none"
            stroke={jumpPressed ? '#08080c' : '#ffffff'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className={`text-[11px] font-bold tracking-wide -mt-1 ${
            jumpPressed ? 'text-[#08080c]' : 'text-zinc-200'
          }`}
        >
          লাফ
        </span>
      </button>
    </div>
  );
}
