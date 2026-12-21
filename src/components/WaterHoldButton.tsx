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
  const [pendingAmount, setPendingAmount] = useState(0);
  const [justCommitted, setJustCommitted] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const amountRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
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
      const nextStart = amountRef.current + STEP_ML;
      amountRef.current = nextStart;
      setIsHolding(true);
      setJustCommitted(false);
      setPendingAmount(nextStart);

      intervalRef.current = window.setInterval(() => {
        if (!holdingRef.current) return;
        amountRef.current += STEP_ML;
        setPendingAmount(amountRef.current);
      }, STEP_INTERVAL_MS);
    },
    [clearTimers]
  );

  const finishHold = useCallback((pointerId?: number, target?: HTMLElement | null) => {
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

    setIsHolding(false);
    setPendingAmount(amountRef.current);
  }, []);

  const handleConfirmWater = useCallback(() => {
    if (isHolding || pendingAmount <= 0) return;
    const toAdd = pendingAmount;
    amountRef.current = 0;
    onAddWater(toAdd);
    setJustCommitted(true);

    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setJustCommitted(false);
      setPendingAmount(0);
    }, 850);
  }, [isHolding, onAddWater, pendingAmount]);

  const handleDecrease = useCallback(() => {
    if (isHolding) return;
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (justCommitted) {
      setJustCommitted(false);
      setPendingAmount(0);
      amountRef.current = 0;
      onAddWater(-STEP_ML);
      return;
    }
    if (amountRef.current > 0) {
      const next = Math.max(0, amountRef.current - STEP_ML);
      amountRef.current = next;
      setPendingAmount(next);
    } else {
      onAddWater(-STEP_ML);
    }
  }, [isHolding, justCommitted, onAddWater]);

  const isReadyToConfirm = !isHolding && !justCommitted && pendingAmount > 0;

  return (
    <div className="inline-flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={handleDecrease}
        disabled={isHolding}
        className={`w-12 h-9 rounded-xl font-bold text-2xl leading-none flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer disabled:opacity-50 ${
          darkMode
            ? 'bg-slate-800 hover:bg-slate-700 text-white'
            : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
        }`}
        title="Зменшити на 50 мл"
        aria-label="Зменшити воду на 50 мл"
      >
        <span className="-mt-0.5">−</span>
      </button>

      {/* Wider active confirm button displaying the droplet, fill wave animation, and accumulated ml */}
      <button
        type="button"
        onClick={handleConfirmWater}
        disabled={!isReadyToConfirm}
        aria-live="polite"
        aria-label={
          isReadyToConfirm
            ? `Додати ${pendingAmount} мл у спожиту за сьогодні`
            : `Набрано ${pendingAmount} мл води`
        }
        title={isReadyToConfirm ? 'Натисніть, щоб додати у спожиту за сьогодні' : undefined}
        className={`relative overflow-hidden h-9 min-w-[140px] sm:min-w-[156px] px-4 rounded-xl border flex items-center justify-center gap-2 select-none transition-all ${
          isHolding
            ? darkMode
              ? 'bg-sky-500/20 border-sky-400 ring-2 ring-sky-400/35 shadow-md shadow-sky-500/25 cursor-default'
              : 'bg-sky-100 border-sky-400 ring-2 ring-sky-300/60 shadow-md shadow-sky-400/25 cursor-default'
            : isReadyToConfirm
              ? 'bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 active:scale-95 border-sky-300 text-white shadow-lg shadow-sky-500/35 ring-2 ring-sky-400/45 cursor-pointer'
              : justCommitted
                ? darkMode
                  ? 'bg-emerald-500/25 border-emerald-400/80 shadow-md shadow-emerald-500/20 cursor-default'
                  : 'bg-emerald-100 border-emerald-400 shadow-sm cursor-default'
                : darkMode
                  ? 'bg-sky-500/10 border-sky-500/30 cursor-default'
                  : 'bg-sky-50 border-sky-200 cursor-default'
        }`}
      >
        {isHolding && (
          <span
            key={`fill-${pendingAmount}`}
            className="animate-waterFill absolute inset-0 bg-cyan-400/35 pointer-events-none"
          />
        )}
        <Droplet
          className={`w-4 h-4 relative z-10 flex-shrink-0 ${
            isHolding
              ? 'text-sky-400 fill-sky-400 animate-bounce'
              : isReadyToConfirm
                ? 'text-white fill-white'
                : justCommitted
                  ? 'text-emerald-400 fill-emerald-400'
                  : darkMode
                    ? 'text-sky-400/90 fill-sky-400/60'
                    : 'text-sky-500 fill-sky-400/70'
          }`}
        />
        <span
          key={isHolding ? `val-${pendingAmount}` : isReadyToConfirm ? `ready-${pendingAmount}` : justCommitted ? 'done' : 'idle'}
          className={`relative z-10 tabular-nums whitespace-nowrap leading-none ${
            isHolding
              ? `animate-waterTick text-sm sm:text-base font-black ${
                  darkMode ? 'text-sky-300' : 'text-sky-600'
                }`
              : isReadyToConfirm
                ? 'animate-waterTick text-sm sm:text-base font-black text-white'
                : justCommitted
                  ? `text-sm font-black ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`
                  : `text-xs sm:text-sm font-bold ${darkMode ? 'text-sky-400/90' : 'text-sky-600'}`
          }`}
        >
          {justCommitted
            ? `+${pendingAmount} мл ✓`
            : isHolding || isReadyToConfirm
              ? `+${pendingAmount} мл`
              : '0 мл'}
        </span>
      </button>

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
        aria-label="Набрати воду — утримуйте для додавання по 50 мл щосекунди"
        title="Натисніть і утримуйте (+50 мл щосекунди)"
      >
        <span className="-mt-0.5">+</span>
      </button>
    </div>
  );
};
