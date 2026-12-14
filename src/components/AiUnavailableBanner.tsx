import React from 'react';

interface AiUnavailableBannerProps {
  darkMode: boolean;
  mode: 'scanner' | 'planner' | 'coach';
  onFocusBarcode?: () => void;
  onGenerateOfflinePlan?: () => void;
}

export const AiUnavailableBanner: React.FC<AiUnavailableBannerProps> = ({
  darkMode,
  mode,
  onFocusBarcode,
  onGenerateOfflinePlan,
}) => (
  <div
    className={`p-4 rounded-2xl border space-y-3 ${
      darkMode
        ? 'bg-amber-950/30 border-amber-500/40 text-amber-100'
        : 'bg-amber-50 border-amber-300 text-amber-950'
    }`}
  >
    <div className="space-y-1">
      <p className="font-bold text-sm">Онлайн-функції ШІ зараз недоступні</p>
      <p className={`text-xs leading-relaxed ${darkMode ? 'text-amber-200/80' : 'text-amber-800'}`}>
        Усі базові можливості — пошук за штрих-кодом, каталог готових страв, базовий планувальник раціону, щоденник харчування та графіки прогресу — працюють автономно.
      </p>
    </div>
    {(mode === 'scanner' && onFocusBarcode) || (mode === 'planner' && onGenerateOfflinePlan) ? (
      <div className="flex flex-wrap gap-2">
        {mode === 'scanner' && onFocusBarcode && (
          <button
            type="button"
            onClick={onFocusBarcode}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs transition-all"
          >
            Перейти до бази страв і штрих-кодів
          </button>
        )}
        {mode === 'planner' && onGenerateOfflinePlan && (
          <button
            type="button"
            onClick={onGenerateOfflinePlan}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all"
          >
            Скласти базовий план
          </button>
        )}
      </div>
    ) : null}
  </div>
);
