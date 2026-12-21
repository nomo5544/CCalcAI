import React, { useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { APP_VERSION } from '../types';
import { checkAndApplyAppUpdate } from '../utils/appUpdate';
import ModalPortal from './ModalPortal';

interface AboutModalProps {
  darkMode: boolean;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const AboutModal: React.FC<AboutModalProps> = ({ darkMode, onClose, onShowToast }) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);

  const handleUpdate = async () => {
    setIsUpdating(true);
    setStatusText('Перевіряємо наявність оновлень...');
    const result = await checkAndApplyAppUpdate();
    setStatusText(result.message);
    onShowToast(result.updated ? `🔄 ${result.message}` : `⚠️ ${result.message}`);
    if (!result.updated) {
      setIsUpdating(false);
    }
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`animate-scaleIn my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-6 sm:p-7 rounded-3xl border shadow-2xl space-y-5 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/30 text-2xl">
              🍏
            </div>
            <div>
              <h3 className="text-xl font-extrabold tracking-tight">NutriAI Pro</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className={`text-sm leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
          Зручний щоденник харчування та калькулятор калорій і БЖВ з підтримкою декількох профілів,
          офлайн-скануванням штрих-кодів, трекером води, історією спожитих калорій, динамікою ваги
          та базовим планом раціону.
        </p>

        <div
          className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs leading-relaxed ${
            darkMode
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <WifiOff className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            Усі основні функції програми працюють без доступу до інтернету. З&apos;єднання потрібне лише
            для звернень до ШІ та зовнішньої бази штрих-кодів. Усі дані зберігаються локально на вашому пристрої.
          </span>
        </div>

        {statusText && (
          <p className={`text-xs font-medium text-center ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            {statusText}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-700/40">
          <span className="text-xs font-semibold text-slate-400 leading-tight">Версія {APP_VERSION}</span>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={isUpdating}
            className={`shrink-0 whitespace-nowrap py-1.5 px-3 sm:py-2 sm:px-4 rounded-xl bg-transparent border font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-60 transition-all ${
              darkMode
                ? 'border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10'
                : 'border-emerald-600/50 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
            <span>{isUpdating ? 'Оновлення...' : 'Оновити'}</span>
          </button>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default AboutModal;
