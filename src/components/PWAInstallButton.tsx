import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import ModalPortal from './ModalPortal';

export const PWAInstallButton: React.FC<{ darkMode?: boolean }> = ({ darkMode = true }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          onClick={install}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 transition-all"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Встановити</span>
        </button>
      ) : (
        <button
          onClick={() => setShowGuide(true)}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-emerald-400 hover:bg-slate-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
          }`}
          title="Встановити як мобільний додаток (PWA)"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Додаток (PWA)</span>
        </button>
      )}

      {showGuide && (
        <ModalPortal onClose={() => setShowGuide(false)}>
          <div
            className="fixed inset-0 z-50 h-[100dvh] w-screen flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain"
            onClick={() => setShowGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`animate-scaleIn my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl border p-6 shadow-2xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}
            >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-500" />
                <h3 className="text-lg font-bold">Встановити NutriAI на телефон</h3>
              </div>
              <button onClick={() => setShowGuide(false)} className="p-1.5 rounded-xl text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-sm text-slate-300 bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50">
                <p className="font-semibold text-emerald-400">Для iPhone / iPad (Safari):</p>
                <p>1. Натисніть кнопку <strong>Поділитися</strong> (квадрат зі стрілкою внизу екрана).</p>
                <p>2. Прокрутіть вниз і виберіть <strong>На початковий екран</strong> (Add to Home Screen).</p>
                <p>3. Натисніть <strong>Додати</strong> — іконка з&apos;явиться на головному екрані.</p>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 space-y-1.5">
                  <p className="font-semibold text-emerald-400">Android (Chrome / Edge):</p>
                  <p className="text-slate-300">Відкрийте меню браузера (⋮) та натисніть <strong>Встановити додаток</strong> або <strong>Додати на головний екран</strong>.</p>
                </div>
                <div className="bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 space-y-1.5">
                  <p className="font-semibold text-teal-400">iPhone / iPad (Safari):</p>
                  <p className="text-slate-300">Натисніть <strong>Поділитися</strong> → <strong>На початковий екран</strong>.</p>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-all"
            >
              Зрозуміло
            </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg">
      <span className="h-2 w-2 rounded-full bg-slate-950 animate-pulse" />
      <span>Офлайн-режим: працює база штрих-кодів та щоденник</span>
    </div>
  );
};
