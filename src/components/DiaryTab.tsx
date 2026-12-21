import React, { useMemo, useState } from 'react';
import { Droplet, Flame, Pencil, Plus, X } from 'lucide-react';
import { MealItem, MealSection, UserProfile } from '../types';
import { WaterHoldButton } from './WaterHoldButton';
import EditSectionModal from './EditSectionModal';

interface DiaryTabProps {
  darkMode: boolean;
  profile: UserProfile;
  selectedDate: string;
  onDateChange: (date: string) => void;
  mealSections: MealSection[];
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
  onOpenAddModal: (category: string) => void;
  onUpdateMeal: (meal: MealItem) => void;
  onDeleteMeal: (id: string) => void;
  onAddMealSection: (title: string, desc: string) => void;
  onDeleteMealSection: (id: string) => void;
}

const SECTION_EMOJIS = ['🍳', '🍲', '🥗', '🍎', '☕', '🥪', '💪', '🌙', '🥤', '🍰'];
const ORPHAN_SECTION_ID = '__orphaned__';

export const DiaryTab: React.FC<DiaryTabProps> = ({
  darkMode,
  profile,
  selectedDate,
  onDateChange,
  mealSections,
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
  onOpenAddModal,
  onUpdateMeal,
  onDeleteMeal,
  onAddMealSection,
  onDeleteMealSection,
}) => {
  const [showAddCardForm, setShowAddCardForm] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [newCardEmoji, setNewCardEmoji] = useState('🍽️');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);

  const { mealsByCategory, orphanedMeals } = useMemo(() => {
    const grouped: Record<string, MealItem[]> = {};
    const sectionIds = new Set<string>();
    for (const section of mealSections) {
      grouped[section.id] = [];
      sectionIds.add(section.id);
    }
    const orphans: MealItem[] = [];
    for (const m of visibleMeals) {
      if (sectionIds.has(m.category)) {
        grouped[m.category].push(m);
      } else {
        orphans.push(m);
      }
    }
    return { mealsByCategory: grouped, orphanedMeals: orphans };
  }, [mealSections, visibleMeals]);

  const activeEditingSection = useMemo<MealSection | null>(() => {
    if (!editingSectionId) return null;
    if (editingSectionId === ORPHAN_SECTION_ID) {
      return {
        id: ORPHAN_SECTION_ID,
        title: '📦 Інші страви',
        desc: 'Збережені записи з видалених карток',
      };
    }
    return mealSections.find((s) => s.id === editingSectionId) || null;
  }, [editingSectionId, mealSections]);

  const activeEditingItems = useMemo<MealItem[]>(() => {
    if (!editingSectionId) return [];
    if (editingSectionId === ORPHAN_SECTION_ID) return orphanedMeals;
    return mealsByCategory[editingSectionId] || [];
  }, [editingSectionId, mealsByCategory, orphanedMeals]);

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCardTitle.trim();
    if (!clean) return;
    const finalTitle = `${newCardEmoji} ${clean}`;
    onAddMealSection(finalTitle, newCardDesc.trim() || 'Прийом їжі');
    setNewCardTitle('');
    setNewCardDesc('');
    setShowAddCardForm(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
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
              <h2 className="text-2xl font-bold">Денний баланс</h2>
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
          <div className="flex flex-wrap items-center gap-3">
            <Droplet className="w-5 h-5 text-sky-400 fill-sky-400" />
            <span className="font-bold text-sm">Вода:</span>
            <span className="text-sm font-semibold text-sky-400 tabular-nums">
              {waterIntake} / {waterGoal} мл
            </span>
            <div className="flex flex-wrap items-center gap-2 ml-1">
              <WaterHoldButton darkMode={darkMode} onAddWater={onUpdateWater} />
              <button
                type="button"
                onClick={() => onUpdateWater(-50)}
                className={`w-12 h-9 rounded-xl font-bold text-2xl leading-none flex items-center justify-center transition-colors flex-shrink-0 ${
                  darkMode
                    ? 'bg-slate-800 hover:bg-slate-700 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
                title="Зменшити на 50 мл"
                aria-label="Зменшити воду на 50 мл"
              >
                <span className="-mt-0.5">−</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Meals by Dynamic Section Cards */}
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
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
          {mealSections.map((section) => {
            const items = mealsByCategory[section.id] || [];
            const sectionCalories = items.reduce((acc, m) => acc + m.calories, 0);

            return (
              <div
                key={section.id}
                className={`p-6 rounded-3xl border ${
                  darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
                } flex flex-col justify-between shadow-lg`}
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-4">
                    <div className="min-w-0">
                      <h4 className="font-bold text-lg truncate">{section.title}</h4>
                      {section.desc && <p className="text-xs text-slate-400">{section.desc}</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400">
                        {sectionCalories} ккал
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingSectionId(section.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          darkMode
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:border-emerald-500/50'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-emerald-400'
                        }`}
                        title="Редагувати картку"
                        aria-label={`Редагувати картку ${section.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Редагувати</span>
                      </button>
                    </div>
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
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                            darkMode ? 'bg-slate-800/50 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <h5 className="font-semibold text-sm truncate">{item.name}</h5>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
                              <span className="font-semibold text-emerald-400/90">{item.weight} г</span>
                              <span>•</span>
                              <span>Б: {item.protein}г</span>
                              <span>Ж: {item.fat}г</span>
                              <span>В: {item.carbs}г</span>
                            </div>
                          </div>
                          <span className="font-bold text-emerald-400 text-sm whitespace-nowrap flex-shrink-0">
                            {item.calories} ккал
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onOpenAddModal(section.id)}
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

          {orphanedMeals.length > 0 && (
            <div
              className={`p-6 rounded-3xl border ${
                darkMode ? 'bg-slate-900/80 border-slate-700/80' : 'bg-white border-slate-300'
              } flex flex-col justify-between shadow-lg`}
            >
              <div>
                <div className="flex justify-between items-center gap-2 mb-4">
                  <div>
                    <h4 className="font-bold text-lg">📦 Інші страви</h4>
                    <p className="text-xs text-slate-400">Збережені записи з видалених карток</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-500/20 text-slate-300">
                      {orphanedMeals.reduce((acc, m) => acc + m.calories, 0)} ккал
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingSectionId(ORPHAN_SECTION_ID)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:border-emerald-500/50'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-emerald-400'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Редагувати</span>
                    </button>
                  </div>
                </div>
                <div className="space-y-3">
                  {orphanedMeals.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                        darkMode ? 'bg-slate-800/50 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <h5 className="font-semibold text-sm truncate">{item.name}</h5>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
                          <span className="font-semibold text-emerald-400/90">{item.weight} г</span>
                          <span>•</span>
                          <span>Б: {item.protein}г</span>
                          <span>Ж: {item.fat}г</span>
                          <span>В: {item.carbs}г</span>
                        </div>
                      </div>
                      <span className="font-bold text-emerald-400 text-sm whitespace-nowrap flex-shrink-0">
                        {item.calories} ккал
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {mealSections.length === 0 && (
            <div className="md:col-span-2 p-10 rounded-3xl border-2 border-dashed border-slate-700/60 text-center">
              <p className="text-slate-400 text-sm">У вас поки немає жодної картки прийому їжі.</p>
            </div>
          )}
        </div>

        {/* Add Meal Card Form & Button placed below the cards */}
        {showAddCardForm && (
          <form
            onSubmit={handleCreateCard}
            className={`p-5 rounded-3xl border space-y-4 animate-scaleIn ${
              darkMode ? 'bg-slate-900 border-emerald-500/40' : 'bg-emerald-50/60 border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-base">Нова картка прийому їжі</h4>
              <button
                type="button"
                onClick={() => setShowAddCardForm(false)}
                className="p-1 text-slate-400 hover:text-white"
                aria-label="Закрити форму"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 block">Іконка</label>
              <div className="flex flex-wrap gap-1.5">
                {SECTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setNewCardEmoji(emoji)}
                    className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition-all ${
                      newCardEmoji === emoji
                        ? 'bg-emerald-600 border-emerald-400 scale-105'
                        : darkMode
                          ? 'bg-slate-800 border-slate-700 hover:border-slate-500'
                          : 'bg-white border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Назва картки</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  placeholder="Напр.: Другий сніданок, Після тренування"
                  value={newCardTitle}
                  onChange={(e) => setNewCardTitle(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Короткий опис (необов&apos;язково)</label>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Напр.: Легкий білковий перекус"
                  value={newCardDesc}
                  onChange={(e) => setNewCardDesc(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCardForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-600 text-xs font-semibold"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={!newCardTitle.trim()}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs disabled:opacity-50"
              >
                Створити картку
              </button>
            </div>
          </form>
        )}

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setShowAddCardForm((prev) => !prev)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-bold transition-all ${
              showAddCardForm
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : darkMode
                  ? 'bg-slate-900 border-slate-700 text-emerald-400 hover:bg-slate-800'
                  : 'bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            {showAddCardForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAddCardForm ? 'Скасувати' : 'Додати картку'}</span>
          </button>
        </div>
      </div>

      {activeEditingSection && (
        <EditSectionModal
          darkMode={darkMode}
          section={activeEditingSection}
          items={activeEditingItems}
          allowDeleteSection={activeEditingSection.id !== ORPHAN_SECTION_ID}
          onClose={() => setEditingSectionId(null)}
          onAddMeal={() =>
            onOpenAddModal(
              activeEditingSection.id === ORPHAN_SECTION_ID
                ? mealSections[0]?.id || 'breakfast'
                : activeEditingSection.id
            )
          }
          onUpdateMeal={onUpdateMeal}
          onDeleteMeal={onDeleteMeal}
          onDeleteSection={() => onDeleteMealSection(activeEditingSection.id)}
        />
      )}
    </div>
  );
};
