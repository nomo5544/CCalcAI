import React, { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { UserProfile, WeightEntry } from '../types';
import { WeeklyCaloriesChart, WeightProgressChart } from './ProgressCharts';

interface WeightTabProps {
  darkMode: boolean;
  profile: UserProfile;
  effectiveCalorieTarget: number;
  weightHistory: WeightEntry[];
  weeklyDays: { label: string; calories: number }[];
  onLogWeight: (weight: number) => void;
  onDeleteWeight: (date: string) => void;
}

const WeightTab: React.FC<WeightTabProps> = ({
  darkMode,
  profile,
  effectiveCalorieTarget,
  weightHistory,
  weeklyDays,
  onLogWeight,
  onDeleteWeight,
}) => {
  const reversedHistory = useMemo(
    () => [...weightHistory].sort((a, b) => b.date.localeCompare(a.date)),
    [weightHistory]
  );

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">Вага та Графіки прогресу</h2>
          <p className="text-slate-400 text-sm mt-1">Динаміка ваги та виконання тижневої норми калорій.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className={`px-4 py-2 rounded-2xl border text-sm font-semibold ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            Поточна: <strong className="text-emerald-400">{profile.weight} кг</strong>
          </div>
          <div className={`px-4 py-2 rounded-2xl border text-sm font-semibold ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            Ціль: <strong className="text-teal-400">{profile.targetWeight} кг</strong>
          </div>
        </div>
      </div>

      <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Графік динаміки ваги (кг)</h3>
          <span className="text-xs font-semibold text-emerald-400">
            До цілі: {(profile.weight - profile.targetWeight).toFixed(1)} кг
          </span>
        </div>
        <WeightProgressChart entries={weightHistory} targetWeight={profile.targetWeight} darkMode={darkMode} />
      </div>

      <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-lg">Споживання калорій за останні 7 днів</h3>
        <WeeklyCaloriesChart days={weeklyDays} target={effectiveCalorieTarget} darkMode={darkMode} />
      </div>

      <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-lg mb-4">Записати поточну вагу</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const newW = Number(formData.get('weight'));
            if (!Number.isFinite(newW) || newW <= 0) return;
            onLogWeight(Math.round(newW * 10) / 10);
          }}
          className="flex gap-4"
        >
          <input
            type="number"
            step="0.1"
            min={20}
            max={350}
            name="weight"
            key={profile.weight}
            defaultValue={profile.weight}
            className={`flex-1 px-4 py-3 rounded-2xl border font-bold text-lg ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          />
          <button
            type="submit"
            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
          >
            Записати
          </button>
        </form>
      </div>

      <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-lg">Історія зважувань</h3>
        <div className="space-y-3">
          {reversedHistory.map((entry, idx, arr) => {
            const prev = arr[idx + 1];
            const diff = prev ? (entry.weight - prev.weight).toFixed(1) : '0.0';
            return (
              <div
                key={entry.date}
                className={`p-4 rounded-2xl border flex items-center justify-between ${
                  darkMode ? 'bg-slate-800/50 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    ⚖️
                  </div>
                  <div>
                    <span className="font-bold text-base">{entry.weight} кг</span>
                    <span className="text-xs text-slate-400 block">{entry.date}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400">
                    {Number(diff) > 0 ? `+${diff}` : diff} кг
                  </span>
                  <button
                    onClick={() => onDeleteWeight(entry.date)}
                    className="p-1.5 text-slate-500 hover:text-rose-400"
                    aria-label="Видалити запис ваги"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default WeightTab;
