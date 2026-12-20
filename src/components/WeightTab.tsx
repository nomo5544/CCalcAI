import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, ExternalLink, Trash2, Utensils } from 'lucide-react';
import {
  CATEGORY_LABELS,
  MealItem,
  MealSection,
  UserProfile,
  WeightEntry,
  getTodayISO,
} from '../types';
import { WeeklyCaloriesChart, WeightProgressChart } from './ProgressCharts';

interface WeightTabProps {
  darkMode: boolean;
  profile: UserProfile;
  effectiveCalorieTarget: number;
  weightHistory: WeightEntry[];
  weeklyDays: { label: string; calories: number }[];
  meals: MealItem[];
  mealSections: MealSection[];
  onLogWeight: (weight: number) => void;
  onDeleteWeight: (date: string) => void;
  onDeleteMeal: (id: string) => void;
  onOpenDate: (date: string) => void;
}

const WeightTab: React.FC<WeightTabProps> = ({
  darkMode,
  profile,
  effectiveCalorieTarget,
  weightHistory,
  weeklyDays,
  meals,
  mealSections,
  onLogWeight,
  onDeleteWeight,
  onDeleteMeal,
  onOpenDate,
}) => {
  const todayISO = getTodayISO();
  const [expandedDate, setExpandedDate] = useState<string | null>(todayISO);

  const reversedHistory = useMemo(
    () => [...weightHistory].sort((a, b) => b.date.localeCompare(a.date)),
    [weightHistory]
  );

  const categoryLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...CATEGORY_LABELS };
    for (const s of mealSections) {
      map[s.id] = s.title;
    }
    return map;
  }, [mealSections]);

  const nutritionHistory = useMemo(() => {
    const byDate = new Map<
      string,
      {
        date: string;
        calories: number;
        protein: number;
        fat: number;
        carbs: number;
        items: MealItem[];
      }
    >();

    for (const m of meals) {
      const dateKey = m.date || todayISO;
      let group = byDate.get(dateKey);
      if (!group) {
        group = { date: dateKey, calories: 0, protein: 0, fat: 0, carbs: 0, items: [] };
        byDate.set(dateKey, group);
      }
      group.calories += m.calories;
      group.protein += m.protein;
      group.fat += m.fat;
      group.carbs += m.carbs;
      group.items.push(m);
    }

    return Array.from(byDate.values())
      .map((g) => ({
        ...g,
        calories: Math.round(g.calories),
        protein: Math.round(g.protein),
        fat: Math.round(g.fat),
        carbs: Math.round(g.carbs),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [meals, todayISO]);

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">Прогрес</h2>
          <p className="text-slate-400 text-sm mt-1">
            Динаміка ваги, тижневий баланс та повна історія харчування і спожитих калорій.
          </p>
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

      {/* Nutrition & Consumed Calories History */}
      <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Історія харчування та калорій</h3>
              <p className="text-xs text-slate-400">Усі записані дні з деталізацією страв та БЖВ</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            Днів у записі: {nutritionHistory.length}
          </span>
        </div>

        {nutritionHistory.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm border-2 border-dashed border-slate-800/60 rounded-2xl">
            Історія харчування поки порожня. Додайте першу страву у щоденнику.
          </div>
        ) : (
          <div className="space-y-3">
            {nutritionHistory.map((day) => {
              const isExpanded = expandedDate === day.date;
              const pct = Math.min(100, Math.round((day.calories / Math.max(1, effectiveCalorieTarget)) * 100));
              const isOver = day.calories > effectiveCalorieTarget;

              return (
                <div
                  key={day.date}
                  className={`rounded-2xl border overflow-hidden transition-all ${
                    darkMode ? 'bg-slate-800/40 border-slate-700/70' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedDate(isExpanded ? null : day.date)}
                    className="w-full p-4 text-left flex flex-col gap-2.5 hover:bg-slate-700/15 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-emerald-400" />
                        <span className="font-bold text-sm">
                          {day.date}
                          {day.date === todayISO && (
                            <span className="ml-2 text-xs font-semibold text-emerald-400">(Сьогодні)</span>
                          )}
                        </span>
                        <span className="text-xs text-slate-400">• {day.items.length} страв</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`font-extrabold text-sm ${isOver ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {day.calories} / {effectiveCalorieTarget} ккал
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    <div className="w-full bg-slate-700/30 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${isOver ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        Білки: <strong className="text-blue-400">{day.protein}г</strong> • Жири:{' '}
                        <strong className="text-amber-400">{day.fat}г</strong> • Вуглеводи:{' '}
                        <strong className="text-emerald-400">{day.carbs}г</strong>
                      </span>
                      <span>{pct}% денної норми</span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-700/40 space-y-2">
                      {day.items.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                            darkMode ? 'bg-slate-900/60 border-slate-700/60' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">{item.name}</p>
                            <p className="text-slate-400 mt-0.5">
                              {categoryLabelMap[item.category] || 'Прийом їжі'} • {item.time} • {item.weight}г • Б:{' '}
                              {item.protein}г Ж: {item.fat}г В: {item.carbs}г
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="font-bold text-emerald-400 whitespace-nowrap">
                              {item.calories} ккал
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteMeal(item.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                              aria-label="Видалити страву"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenDate(day.date)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 text-xs font-bold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Відкрити у щоденнику
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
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
