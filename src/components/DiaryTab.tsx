import React, { useMemo } from 'react';
import { Barcode, Camera, Droplet, Flame, Plus, Smartphone, Trash2 } from 'lucide-react';
import { MealItem, UserProfile } from '../types';

interface DiaryTabProps {
  darkMode: boolean;
  profile: UserProfile;
  selectedDate: string;
  onDateChange: (date: string) => void;
  visibleMeals: MealItem[];
  effectiveCalorieTarget: number;
  totalConsumedCalories: number;
  totalConsumedProtein: number;
  totalConsumedFat: number;
  totalConsumedCarbs: number;
  remainingCalories: number;
  caloriePercentage: number;
  waterIntake: number;
  waterGoal: number;
  healthSynced: boolean;
  addActiveToGoal: boolean;
  syncedActiveCalories: number;
  onUpdateWater: (delta: number) => void;
  onOpenScanner: () => void;
  onOpenUser: () => void;
  onOpenAddModal: (category: MealItem['category']) => void;
  onDeleteMeal: (id: string) => void;
}

const MEAL_SECTIONS: { key: MealItem['category']; title: string; desc: string }[] = [
  { key: 'breakfast', title: '🍳 Сніданок', desc: 'Енергія на весь ранок' },
  { key: 'lunch', title: '🍲 Обід', desc: 'Основний прийом їжі' },
  { key: 'dinner', title: '🥗 Вечеря', desc: 'Легкі протеїни та овочі' },
  { key: 'snack', title: '🍎 Перекус', desc: 'Протягом дня' },
];

export const DiaryTab: React.FC<DiaryTabProps> = ({
  darkMode,
  profile,
  selectedDate,
  onDateChange,
  visibleMeals,
  effectiveCalorieTarget,
  totalConsumedCalories,
  totalConsumedProtein,
  totalConsumedFat,
  totalConsumedCarbs,
  remainingCalories,
  caloriePercentage,
  waterIntake,
  waterGoal,
  healthSynced,
  addActiveToGoal,
  syncedActiveCalories,
  onUpdateWater,
  onOpenScanner,
  onOpenUser,
  onOpenAddModal,
  onDeleteMeal,
}) => {
  const mealsByCategory = useMemo(() => {
    const grouped: Record<MealItem['category'], MealItem[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const m of visibleMeals) {
      grouped[m.category].push(m);
    }
    return grouped;
  }, [visibleMeals]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Home Screen Compact Quick Widget */}
      <div
        className={`p-4 sm:p-5 rounded-3xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ${
          darkMode
            ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border-emerald-500/20'
            : 'bg-gradient-to-r from-white to-emerald-50 border-emerald-200'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Віджет головного екрана
              </span>
              <span className="text-xs text-slate-400">• {selectedDate}</span>
            </div>
            <p className="text-sm font-semibold mt-0.5">
              Залишок:{' '}
              <span className={remainingCalories >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {remainingCalories} ккал
              </span>
              <span className="text-slate-400 mx-2">|</span>
              <span>
                Б: {totalConsumedProtein}г • Ж: {totalConsumedFat}г • В: {totalConsumedCarbs}г
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onUpdateWater(250)}
            className="px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <Droplet className="w-3.5 h-3.5 fill-sky-400" /> +250 мл ({waterIntake} мл)
          </button>
          <button
            onClick={onOpenScanner}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <Barcode className="w-3.5 h-3.5" /> Штрих-код
          </button>
          <button
            onClick={onOpenScanner}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <Camera className="w-3.5 h-3.5" /> Фото їжі
          </button>
        </div>
      </div>

      {/* Main Calorie Balance Card */}
      <div
        className={`p-6 sm:p-8 rounded-3xl border shadow-xl relative overflow-hidden ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
          <div className="flex items-center gap-6">
            <div className="relative w-36 h-36 flex items-center justify-center flex-shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r="60"
                  stroke={darkMode ? '#334155' : '#e2e8f0'}
                  strokeWidth="12"
                  fill="transparent"
                />
                <circle
                  cx="72"
                  cy="72"
                  r="60"
                  stroke={remainingCalories >= 0 ? '#10b981' : '#f43f5e'}
                  strokeWidth="12"
                  strokeDasharray={377}
                  strokeDashoffset={377 - (377 * caloriePercentage) / 100}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center text-center">
                <Flame className="w-5 h-5 text-emerald-500 mb-0.5" />
                <span className="text-2xl font-black">{totalConsumedCalories}</span>
                <span className="text-xs text-slate-400 font-medium">з {effectiveCalorieTarget} ккал</span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400">
                  {profile.goal === 'lose' ? 'Схуднення' : profile.goal === 'gain' ? 'Набір маси' : 'Підтримка ваги'}
                </span>
                <button
                  onClick={onOpenUser}
                  className="text-xs text-slate-400 hover:text-emerald-400 underline"
                >
                  Змінити ціль
                </button>
              </div>
              <h2 className="text-2xl font-bold">Щоденний баланс</h2>
              <p className="text-sm text-slate-400 mt-1">
                Залишилося:{' '}
                <strong className={remainingCalories >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {remainingCalories} ккал
                </strong>
              </p>
              {healthSynced && addActiveToGoal && (
                <p className="text-xs text-teal-400 mt-1">+ {syncedActiveCalories} ккал активності враховано</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full md:w-auto">
            {[
              { label: 'Білки', current: totalConsumedProtein, target: profile.proteinTarget, color: 'from-blue-500 to-indigo-500' },
              { label: 'Жири', current: totalConsumedFat, target: profile.fatTarget, color: 'from-amber-500 to-orange-500' },
              { label: 'Вуглеводи', current: totalConsumedCarbs, target: profile.carbsTarget, color: 'from-emerald-500 to-teal-500' },
            ].map((macro, idx) => {
              const percent = Math.min(100, Math.round((macro.current / Math.max(1, macro.target)) * 100));
              return (
                <div
                  key={idx}
                  className={`p-3.5 sm:p-4 rounded-2xl border ${
                    darkMode ? 'bg-slate-800/60 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                  } flex flex-col justify-between`}
                >
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 mb-2">
                    <span className="text-xs font-semibold text-slate-400">{macro.label}</span>
                    <span className="text-xs font-bold">
                      {macro.current}г / {macro.target}г
                    </span>
                  </div>
                  <div className="w-full bg-slate-700/30 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${macro.color} rounded-full transition-all duration-500`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Droplet className="w-5 h-5 text-sky-400 fill-sky-400" />
            <span className="font-bold text-sm">Вода:</span>
            <span className="text-sm font-semibold text-sky-400">
              {waterIntake} / {waterGoal} мл
            </span>
            <div className="flex gap-1.5 ml-2">
              <button
                onClick={() => onUpdateWater(-250)}
                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center"
              >
                -
              </button>
              <button
                onClick={() => onUpdateWater(250)}
                className="px-2.5 py-1 rounded-lg bg-sky-500/25 text-sky-300 hover:bg-sky-500/35 font-bold text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 250 мл
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenScanner}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-95"
            >
              <Camera className="w-4 h-4" /> <span>Камера / Штрих-код</span>
            </button>
            <button
              onClick={() => onOpenAddModal('breakfast')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-semibold text-sm ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Plus className="w-4 h-4" /> <span>Вручну</span>
            </button>
          </div>
        </div>
      </div>

      {/* Meals by Category */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold">Прийоми їжі</h3>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-medium ${
              darkMode ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MEAL_SECTIONS.map((section) => {
            const items = mealsByCategory[section.key];
            const sectionCalories = items.reduce((acc, m) => acc + m.calories, 0);

            return (
              <div
                key={section.key}
                className={`p-6 rounded-3xl border ${
                  darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
                } flex flex-col justify-between shadow-lg`}
              >
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h4 className="font-bold text-lg">{section.title}</h4>
                      <p className="text-xs text-slate-400">{section.desc}</p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400">
                      {sectionCalories} ккал
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <div className="text-center py-6 text-slate-500 text-sm border-2 border-dashed border-slate-800/60 rounded-2xl">
                      Ще немає страв у цьому прийомі
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                            darkMode ? 'bg-slate-800/50 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div>
                            <h5 className="font-semibold text-sm">{item.name}</h5>
                            <div className="flex items-center gap-2.5 mt-1 text-xs text-slate-400">
                              <span className="font-semibold text-emerald-400/90">{item.weight} г</span>
                              <span>•</span>
                              <span>Б: {item.protein}г</span>
                              <span>Ж: {item.fat}г</span>
                              <span>В: {item.carbs}г</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-emerald-400 text-sm">{item.calories} ккал</span>
                            <button
                              onClick={() => onDeleteMeal(item.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                              aria-label="Видалити страву"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onOpenAddModal(section.key)}
                  className={`mt-4 w-full py-2.5 rounded-xl border border-dashed text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    darkMode
                      ? 'border-slate-700 text-slate-400 hover:text-white hover:border-slate-600 hover:bg-slate-800/40'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Plus className="w-4 h-4" /> Додати страву
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
