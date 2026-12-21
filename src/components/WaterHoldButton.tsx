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
    <div className="inline-flex items-center gap-2">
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
        className={`w-12 h-9 select-none touch-none rounded-xl font-bold text-2xl leading-none text-white flex items-center justify-center shadow-lg transition-transform cursor-pointer flex-shrink-0 ${
          isHolding
            ? 'bg-sky-600 scale-95 ring-2 ring-sky-400/40 shadow-sky-500/35'
            : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 shadow-sky-500/25'
        }`}
        aria-label="Додати воду — утримуйте для додавання по 50 мл щосекунди"
        title="Натисніть і утримуйте (+50 мл щосекунди)"
      >
        <span className="-mt-0.5">+</span>
      </button>

      {/* Sibling button-like indicator displaying the symbol, fill wave, and animated counter */}
      <div
        aria-live="polite"
        className={`relative overflow-hidden h-9 min-w-[96px] px-3 rounded-xl border flex items-center justify-center gap-1.5 select-none transition-all ${
          isHolding
            ? darkMode
              ? 'bg-sky-500/20 border-sky-400 ring-2 ring-sky-400/35 shadow-md shadow-sky-500/25'
              : 'bg-sky-100 border-sky-400 ring-2 ring-sky-300/60 shadow-md shadow-sky-400/25'
            : justCommitted
              ? darkMode
                ? 'bg-sky-500/25 border-sky-400/80 shadow-md shadow-sky-500/20'
                : 'bg-sky-100 border-sky-400 shadow-sm'
              : darkMode
                ? 'bg-sky-500/10 border-sky-500/30'
                : 'bg-sky-50 border-sky-200'
        }`}
      >
        {isHolding && (
          <span
            key={`fill-${holdAmount}`}
            className="animate-waterFill absolute inset-0 bg-cyan-400/35 pointer-events-none"
          />
        )}
        <Droplet
          className={`w-4 h-4 relative z-10 flex-shrink-0 ${
            isHolding
              ? 'text-sky-400 fill-sky-400 animate-bounce'
              : justCommitted
                ? 'text-sky-400 fill-sky-400'
                : darkMode
                  ? 'text-sky-400/90 fill-sky-400/60'
                  : 'text-sky-500 fill-sky-400/70'
          }`}
        />
        <span
          key={showOverlay ? `val-${holdAmount}` : 'idle'}
          className={`relative z-10 tabular-nums whitespace-nowrap leading-none ${
            isHolding || justCommitted
              ? `animate-waterTick text-sm sm:text-base font-black ${
                  darkMode ? 'text-sky-300' : 'text-sky-600'
                }`
              : `text-xs sm:text-sm font-bold ${darkMode ? 'text-sky-400/90' : 'text-sky-600'}`
          }`}
        >
          {isHolding || justCommitted ? `+${holdAmount} мл` : '0 мл'}
        </span>
      </div>
    </div>
  );
};
