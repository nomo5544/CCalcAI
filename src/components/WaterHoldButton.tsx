import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Droplet } from 'lucide-react';

interface WaterHoldButtonProps {
  darkMode: boolean;
  onAddWater: (amountMl: number) => void;
}

const STEP_ML = 50;
const STEP_INTERVAL_MS = 1000;

export const WaterHoldButton: React.FC<WaterHoldButtonProps> = ({ darkMode, onAddWater }) => {
  const [isHolding, setIsHolding] = useState(false);
  const [holdAmount, setHoldAmount] = useState(0);
  const [showOverlay, setShowOverlay] = useState(false);
  const [justCommitted, setJustCommitted] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const amountRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const startHold = useCallback(
    (pointerId?: number, target?: HTMLElement | null) => {
      if (holdingRef.current) return;
      clearTimers();

      if (pointerId !== undefined && target) {
        try {
          target.setPointerCapture(pointerId);
        } catch {}
      }

      holdingRef.current = true;
      amountRef.current = STEP_ML;
      setIsHolding(true);
      setJustCommitted(false);
      setHoldAmount(STEP_ML);
      setShowOverlay(true);

      intervalRef.current = window.setInterval(() => {
        if (!holdingRef.current) return;
        amountRef.current += STEP_ML;
        setHoldAmount(amountRef.current);
      }, STEP_INTERVAL_MS);
    },
    [clearTimers]
  );

  const finishHold = useCallback(
    (pointerId?: number, target?: HTMLElement | null) => {
      if (!holdingRef.current) return;
      holdingRef.current = false;

      if (pointerId !== undefined && target) {
        try {
          if (target.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {}
      }

      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      const committed = amountRef.current;
      amountRef.current = 0;
      setIsHolding(false);

      if (committed > 0) {
        onAddWater(committed);
        setJustCommitted(true);
      }

      hideTimerRef.current = window.setTimeout(() => {
        setShowOverlay(false);
        setJustCommitted(false);
      }, 1100);
    },
    [onAddWater]
  );

  return (
    <>
      <button
        type="button"
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          startHold(e.pointerId, e.currentTarget);
        }}
        onPointerUp={(e) => finishHold(e.pointerId, e.currentTarget)}
        onPointerCancel={(e) => finishHold(e.pointerId, e.currentTarget)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            finishHold();
          }
        }}
        onBlur={() => finishHold()}
        className={`relative overflow-hidden select-none touch-none px-4 py-2 rounded-xl font-bold text-xs sm:text-sm text-white flex items-center gap-1.5 shadow-lg transition-transform cursor-pointer ${
          isHolding
            ? 'bg-sky-600 scale-95 ring-4 ring-sky-400/40 shadow-sky-500/40'
            : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 shadow-sky-500/25'
        }`}
        aria-label="Пити воду — утримуйте для додавання по 50 мл щосекунди"
        title="Натисніть і утримуйте (+50 мл щосекунди)"
      >
        {isHolding && (
          <span
            key={holdAmount}
            className="animate-waterFill absolute inset-0 bg-cyan-300/35 pointer-events-none"
          />
        )}
        <Droplet className={`w-4 h-4 relative z-10 ${isHolding ? 'fill-white animate-pulse' : 'fill-white/80'}`} />
        <span className="relative z-10">
          {isHolding ? `+${holdAmount} мл` : 'Пити воду'}
        </span>
      </button>

      {/* Large animated light-blue counter overlay (pointer-events-none so hold release is never blocked) */}
      {showOverlay && (
        <div
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-6"
          aria-live="polite"
        >
          <div
            className={`animate-scaleIn px-8 py-6 rounded-3xl border shadow-2xl backdrop-blur-md text-center min-w-[230px] ${
              darkMode
                ? 'bg-slate-900/85 border-sky-400/40 shadow-sky-500/20'
                : 'bg-white/90 border-sky-300 shadow-sky-400/25'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Droplet className={`w-4 h-4 fill-sky-400 ${isHolding ? 'animate-bounce' : ''}`} />
              <span>{justCommitted ? 'Додано!' : 'Додавання води'}</span>
            </div>

            <div
              key={holdAmount}
              className="animate-waterTick flex items-baseline justify-center gap-1.5 tabular-nums"
            >
              <span className="text-5xl sm:text-6xl font-black tracking-tight text-sky-400 drop-shadow-[0_0_18px_rgba(56,189,248,0.45)]">
                +{holdAmount}
              </span>
              <span className="text-2xl font-extrabold text-sky-300">мл</span>
            </div>

            <p className={`text-xs mt-2 font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {isHolding ? '+50 мл щосекунди • відпустіть для збереження' : 'Збережено у щоденнику'}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
