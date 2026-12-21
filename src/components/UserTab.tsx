import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { buildOfflineMealPlan } from '../data/mealPlanner';
import {
  MealItem,
  MealPlan,
  MealSection,
  UserProfile,
  toFiniteNumber,
} from '../types';
import { AiUnavailableBanner } from './AiUnavailableBanner';
import ModalPortal from './ModalPortal';

interface UserTabProps {
  darkMode: boolean;
  profiles: UserProfile[];
  profile: UserProfile;
  mealSections: MealSection[];
  mealPlan: MealPlan | null;
  healthSynced: boolean;
  addActiveToGoal: boolean;
  syncedSteps: number;
  syncedActiveCalories: number;
  staticAiUnavailable: boolean;
  onSelectProfile: (id: string) => void;
  onCreateProfile: (form: FormData) => void;
  onSaveProfile: (form: FormData) => void;
  onDeleteProfile: (id: string) => void;
  onSetAddActiveToGoal: (val: boolean) => void;
  onSetSyncedSteps: (val: number) => void;
  onSetSyncedActiveCalories: (val: number) => void;
  onExportHealthData: () => void;
  onSetMealPlan: (plan: MealPlan) => void;
  onPostAi: <T>(endpoint: string, payload: unknown) => Promise<T>;
  onAddMeal: (meal: Omit<MealItem, 'id' | 'date' | 'time'>) => void;
  onShowToast: (msg: string) => void;
}

const UserTab: React.FC<UserTabProps> = ({
  darkMode,
  profiles,
  profile,
  mealSections,
  mealPlan,
  healthSynced,
  addActiveToGoal,
  syncedSteps,
  syncedActiveCalories,
  staticAiUnavailable,
  onSelectProfile,
  onCreateProfile,
  onSaveProfile,
  onDeleteProfile,
  onSetAddActiveToGoal,
  onSetSyncedSteps,
  onSetSyncedActiveCalories,
  onExportHealthData,
  onSetMealPlan,
  onPostAi,
  onAddMeal,
  onShowToast,
}) => {
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [plannerGoal, setPlannerGoal] = useState('Схуднення та рельєф');
  const [plannerDiet, setPlannerDiet] = useState('Збалансована');
  const goalSelectRef = useRef<HTMLSelectElement | null>(null);

  const focusGoalSelector = () => {
    goalSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      goalSelectRef.current?.focus();
    }, 250);
  };

  const generateMealPlan = async () => {
    setIsGeneratingPlan(true);
    try {
      const data = await onPostAi<MealPlan>('/api/meal-planner', {
        calorieTarget: profile.calorieTarget,
        dietType: plannerDiet,
        goal: plannerGoal,
        preferences: 'Збалансовані продукти, доступні в Україні',
      });
      onSetMealPlan(data);
      onShowToast('🥗 План харчування успішно згенеровано ШІ!');
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : 'Помилка генерації плану';
      if (raw === 'AI_UNAVAILABLE') {
        const plan = buildOfflineMealPlan(profile.calorieTarget, plannerDiet);
        onSetMealPlan(plan);
        onShowToast('📋 Складено базовий план раціону під вашу норму!');
      } else {
        onShowToast('❌ ' + raw);
      }
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const generateOfflineMealPlan = () => {
    const plan = buildOfflineMealPlan(profile.calorieTarget, plannerDiet);
    onSetMealPlan(plan);
    onShowToast('📋 Базовий план раціону складено під вашу норму!');
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight">Кабінет користувача</h2>
        <p className="text-slate-400 text-sm mt-1">
          Керуйте профілями, параметрами ваги та планом раціону.
        </p>
      </div>

      {/* 1. Saved Profiles Switcher */}
      <div
        className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-lg">Профілі користувачів ({profiles.length})</h3>
          <span className="text-xs text-slate-400">Оберіть профіль або створіть новий</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((p) => {
            const isCurrent = p.id === profile.id;
            return (
              <div
                key={p.id}
                onClick={() => onSelectProfile(p.id)}
                className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                  isCurrent
                    ? darkMode
                      ? 'bg-emerald-950/35 border-emerald-500 shadow-lg shadow-emerald-500/10'
                      : 'bg-emerald-50 border-emerald-500 shadow-md'
                    : darkMode
                      ? 'bg-slate-800/40 border-slate-700/70 hover:border-slate-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                        isCurrent ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {(p.name || 'К').slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-bold text-sm">{p.name}</p>
                      <p className="text-xs text-slate-400">
                        {p.age} р. • {p.height} см
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold text-center">
                  <div className={`p-1.5 rounded-lg ${darkMode ? 'bg-slate-800/80' : 'bg-white'}`}>
                    <span className="text-slate-400 block">Старт</span>
                    <span>{p.initialWeight} кг</span>
                  </div>
                  <div className={`p-1.5 rounded-lg ${darkMode ? 'bg-slate-800/80' : 'bg-white'}`}>
                    <span className="text-slate-400 block">Зараз</span>
                    <span className="text-emerald-400">{p.weight} кг</span>
                  </div>
                  <div className={`p-1.5 rounded-lg ${darkMode ? 'bg-slate-800/80' : 'bg-white'}`}>
                    <span className="text-slate-400 block">Ціль</span>
                    <span className="text-teal-400">{p.targetWeight} кг</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-700/40">
                  <span className="font-bold text-emerald-400">{p.calorieTarget} ккал/день</span>
                  <span className="text-slate-400">{isCurrent ? 'Активний' : 'Обрати'}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowNewProfileForm(!showNewProfileForm)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-bold transition-all ${
              showNewProfileForm
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : darkMode
                  ? 'bg-slate-800 border-slate-700 text-emerald-400 hover:bg-slate-700'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{showNewProfileForm ? 'Сховати форму' : 'Створити новий профіль'}</span>
          </button>
        </div>

        {showNewProfileForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onCreateProfile(new FormData(e.currentTarget));
              e.currentTarget.reset();
              setShowNewProfileForm(false);
            }}
            className={`p-5 rounded-2xl border space-y-4 ${
              darkMode ? 'bg-slate-800/50 border-emerald-500/40' : 'bg-emerald-50/50 border-emerald-300'
            }`}
          >
            <h4 className="font-bold text-base flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-emerald-400" />
              <span>Створити новий профіль</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Ім&apos;я профілю</label>
                <input
                  name="name"
                  required
                  placeholder="Наприклад: Марія"
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Вік (років)</label>
                <input
                  type="number"
                  name="age"
                  min={10}
                  max={110}
                  defaultValue={25}
                  required
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Стать</label>
                <select
                  name="gender"
                  defaultValue="female"
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                >
                  <option value="female">Жіноча</option>
                  <option value="male">Чоловіча</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Зріст (см)</label>
                <input
                  type="number"
                  name="height"
                  min={100}
                  max={230}
                  defaultValue={170}
                  required
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Початкова вага (кг)</label>
                <input
                  type="number"
                  step="0.1"
                  name="initialWeight"
                  min={25}
                  max={300}
                  defaultValue={68}
                  required
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Ціль ваги (кг)</label>
                <input
                  type="number"
                  step="0.1"
                  name="targetWeight"
                  min={25}
                  max={300}
                  defaultValue={62}
                  required
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Мета</label>
                <select
                  name="goal"
                  defaultValue="lose"
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                >
                  <option value="lose">Схуднення</option>
                  <option value="maintain">Підтримка ваги</option>
                  <option value="gain">Набір маси</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Рівень активності</label>
                <select
                  name="activityLevel"
                  defaultValue="moderate"
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'
                  }`}
                >
                  <option value="sedentary">Сидячий спосіб життя</option>
                  <option value="light">Легка активність (1-3 трен./тиждень)</option>
                  <option value="moderate">Помірна активність (3-5 трен./тиждень)</option>
                  <option value="active">Висока активність (щоденні трен.)</option>
                  <option value="very_active">Дуже висока активність / спорт</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewProfileForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-600 text-xs font-semibold"
              >
                Скасувати
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                Створити профіль
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 2. Edit Active Profile Details */}
      <div
        className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Параметри активного профілю: {profile.name}</h3>
              <p className="text-xs text-slate-400">
                Денна норма: <strong className="text-emerald-400">{profile.calorieTarget} ккал</strong> • Б:{' '}
                {profile.proteinTarget}г • Ж: {profile.fatTarget}г • В: {profile.carbsTarget}г
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={focusGoalSelector}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
              darkMode
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            Змінити ціль
          </button>
        </div>

        <form
          key={profile.id}
          onSubmit={(e) => {
            e.preventDefault();
            onSaveProfile(new FormData(e.currentTarget));
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Ім&apos;я</label>
              <input
                name="name"
                defaultValue={profile.name}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Вік (років)</label>
              <input
                type="number"
                name="age"
                min={10}
                max={110}
                defaultValue={profile.age}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Стать</label>
              <select
                name="gender"
                defaultValue={profile.gender}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <option value="male">Чоловіча</option>
                <option value="female">Жіноча</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Зріст (см)</label>
              <input
                type="number"
                name="height"
                min={100}
                max={230}
                defaultValue={profile.height}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Початкова вага (кг)</label>
              <input
                type="number"
                step="0.1"
                name="initialWeight"
                min={25}
                max={300}
                defaultValue={profile.initialWeight}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Поточна вага (кг)</label>
              <input
                type="number"
                step="0.1"
                name="weight"
                min={25}
                max={300}
                defaultValue={profile.weight}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Ціль ваги (кг)</label>
              <input
                type="number"
                step="0.1"
                name="targetWeight"
                min={25}
                max={300}
                defaultValue={profile.targetWeight}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Мета</label>
              <select
                ref={goalSelectRef}
                name="goal"
                defaultValue={profile.goal}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <option value="lose">Схуднення</option>
                <option value="maintain">Підтримка ваги</option>
                <option value="gain">Набір маси</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Рівень активності</label>
              <select
                name="activityLevel"
                defaultValue={profile.activityLevel}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <option value="sedentary">Сидячий спосіб життя</option>
                <option value="light">Легка активність (1-3 тренування/тиждень)</option>
                <option value="moderate">Помірна активність (3-5 тренувань/тиждень)</option>
                <option value="active">Висока активність (щоденні тренування)</option>
                <option value="very_active">Дуже висока активність / спорт</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={profiles.length <= 1}
              onClick={() => setConfirmDeleteOpen(true)}
              title={profiles.length <= 1 ? 'Має залишатися хоча б один профіль' : 'Видалити активний профіль'}
              className={`px-4 py-2.5 rounded-xl border font-bold text-sm flex items-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                darkMode
                  ? 'border-rose-500/40 text-rose-400 hover:bg-rose-500/15'
                  : 'border-rose-300 text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>Видалити</span>
            </button>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
            >
              Зберегти
            </button>
          </div>
        </form>
      </div>

      {/* 3. Health Sync Metrics (toggled from main menu) & Export */}
      <div
        className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        {healthSynced && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center font-bold text-lg">
                ❤️
              </div>
              <div>
                <h3 className="font-bold text-base">Apple Health &amp; Google Fit</h3>
                <p className="text-xs text-emerald-400">Активна синхронізація</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                className={`p-4 rounded-2xl border ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <label className="text-xs text-slate-400 font-semibold block mb-1">Кроки сьогодні</label>
                <input
                  type="number"
                  value={syncedSteps}
                  onChange={(e) => onSetSyncedSteps(toFiniteNumber(e.target.value, 0, 0))}
                  className="w-full bg-transparent text-2xl font-extrabold text-emerald-400 outline-none"
                />
              </div>
              <div
                className={`p-4 rounded-2xl border ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <label className="text-xs text-slate-400 font-semibold block mb-1">Активні калорії (ккал)</label>
                <input
                  type="number"
                  value={syncedActiveCalories}
                  onChange={(e) => onSetSyncedActiveCalories(toFiniteNumber(e.target.value, 0, 0))}
                  className="w-full bg-transparent text-2xl font-extrabold text-amber-400 outline-none"
                />
              </div>
              <div
                className={`p-4 rounded-2xl border ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-xs text-slate-400 font-semibold block mb-1">Сон</span>
                <span className="text-2xl font-extrabold text-blue-400">7.5 год</span>
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
              <input
                type="checkbox"
                checked={addActiveToGoal}
                onChange={(e) => onSetAddActiveToGoal(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span className="text-sm font-medium">Додавати спалені активні калорії до денної норми харчування</span>
            </label>
          </div>
        )}

        <div className={`flex flex-wrap items-center justify-between gap-4 ${healthSynced ? 'pt-4 border-t border-slate-800' : ''}`}>
          <p className="text-xs text-slate-400">
            Експортуйте історію харчування та ваги для резервної копії або передачі у додатки здоров&apos;я.
          </p>
          <button
            onClick={onExportHealthData}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Експортувати JSON
          </button>
        </div>
      </div>

      {/* 4. Meal Planner */}
      <div
        className={`p-6 rounded-3xl border shadow-xl space-y-6 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h3 className="text-2xl font-extrabold tracking-tight">План раціону</h3>
            <p className="text-slate-400 text-sm mt-1">
              Меню з рецептами під норму активного профілю ({profile.calorieTarget} ккал).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={plannerGoal}
              onChange={(e) => setPlannerGoal(e.target.value)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="Схуднення та рельєф">Схуднення та рельєф</option>
              <option value="Набір м'язової маси">Набір м&apos;язової маси</option>
              <option value="Здорове збалансоване харчування">Здорове харчування</option>
            </select>
            <select
              value={plannerDiet}
              onChange={(e) => setPlannerDiet(e.target.value)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="Збалансована">Збалансована</option>
              <option value="Високобілкова">Високобілкова</option>
              <option value="Середземноморська">Середземноморська</option>
              <option value="Вегетаріанська">Вегетаріанська</option>
            </select>

            <button
              onClick={generateMealPlan}
              disabled={isGeneratingPlan}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/30 disabled:opacity-50"
            >
              {isGeneratingPlan ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{mealPlan ? 'Оновити (ШІ)' : 'Створити (ШІ)'}</span>
            </button>
            <button
              onClick={generateOfflineMealPlan}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl border font-bold text-xs transition-all ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-teal-400" />
              <span>Базовий план (без ШІ)</span>
            </button>
          </div>
        </div>

        {staticAiUnavailable && (
          <AiUnavailableBanner
            darkMode={darkMode}
            mode="planner"
            onGenerateOfflinePlan={generateOfflineMealPlan}
          />
        )}

        {isGeneratingPlan && (
          <div className="p-10 rounded-2xl border bg-emerald-500/5 border-emerald-500/20 text-center space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
            <h4 className="font-bold text-base">ШІ створює ваше меню...</h4>
          </div>
        )}

        {mealPlan && !isGeneratingPlan && (
          <div className="space-y-5">
            <div
              className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
                darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div>
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Денна ціль плану</span>
                <h4 className="text-lg font-extrabold">{mealPlan.totalCalories} ккал</h4>
              </div>
              <div className="flex gap-5 text-xs font-semibold">
                <div>
                  Білки: <span className="text-blue-400">{mealPlan.totalProtein}г</span>
                </div>
                <div>
                  Жири: <span className="text-amber-400">{mealPlan.totalFat}г</span>
                </div>
                <div>
                  Вуглеводи: <span className="text-emerald-400">{mealPlan.totalCarbs}г</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mealPlan.meals.map((meal, idx) => (
                <div
                  key={idx}
                  className={`p-5 rounded-2xl border flex flex-col justify-between ${
                    darkMode ? 'bg-slate-800/40 border-slate-700/70' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400">
                        {meal.type}
                      </span>
                      <span className="font-bold text-emerald-400 text-sm">{meal.calories} ккал</span>
                    </div>
                    <h5 className="text-base font-bold mb-1.5">{meal.title}</h5>
                    <div className="flex gap-3 text-xs font-semibold text-slate-400 mb-3">
                      <span>Білки: {meal.protein}г</span>
                      <span>Жири: {meal.fat}г</span>
                      <span>Вуглеводи: {meal.carbs}г</span>
                    </div>
                    <p
                      className={`text-xs p-3 rounded-xl border leading-relaxed ${
                        darkMode
                          ? 'text-slate-300 bg-slate-900/50 border-slate-700/50'
                          : 'text-slate-700 bg-white border-slate-200'
                      }`}
                    >
                      <strong>Рецепт:</strong> {meal.recipe}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      const preferred =
                        idx === 0 ? 'breakfast' : idx === 1 ? 'lunch' : idx === 2 ? 'dinner' : 'snack';
                      const targetCat = mealSections.some((s) => s.id === preferred)
                        ? preferred
                        : mealSections[idx]?.id || mealSections[0]?.id || preferred;
                      onAddMeal({
                        category: targetCat,
                        name: meal.title,
                        weight: 300,
                        calories: meal.calories,
                        protein: meal.protein,
                        fat: meal.fat,
                        carbs: meal.carbs,
                      });
                      onShowToast(`✅ Страву "${meal.title}" додано до щоденника!`);
                    }}
                    className="mt-4 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Додати до щоденника
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!mealPlan && !isGeneratingPlan && (
          <div
            className={`p-8 rounded-2xl border text-center space-y-3 ${
              darkMode ? 'bg-slate-800/30 border-slate-700/60' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <Calendar className="w-10 h-10 text-emerald-500 mx-auto" />
            <h4 className="text-base font-bold">Створіть свій персональний план</h4>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={generateMealPlan}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/30"
              >
                Згенерувати план (ШІ)
              </button>
              <button
                onClick={generateOfflineMealPlan}
                className={`px-5 py-2.5 rounded-xl border font-bold text-xs ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
              >
                Базовий план (без ШІ)
              </button>
            </div>
          </div>
        )}
      </div>

      {confirmDeleteOpen && (
        <ModalPortal onClose={() => setConfirmDeleteOpen(false)}>
          <div
            className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
            onClick={() => setConfirmDeleteOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`animate-scaleIn my-auto w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-6 rounded-3xl border shadow-2xl space-y-4 ${
                darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-base">Видалити профіль «{profile.name}»?</h4>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Цю дію не можна скасувати. Усі налаштування та цілі цього профілю буде видалено.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className={`px-4 py-2 rounded-xl border text-xs font-semibold ${
                  darkMode
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProfile(profile.id);
                  setConfirmDeleteOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/25"
              >
                Так, видалити
              </button>
            </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default UserTab;
