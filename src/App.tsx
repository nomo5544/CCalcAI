/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  Heart,
  HelpCircle,
  Scale,
  Sparkles,
  User,
  Utensils,
} from 'lucide-react';
import { calculateDailyTargets, safeLoadJson } from './data/products';
import {
  ChatMessage,
  DEFAULT_PROFILE,
  MealItem,
  MealPlan,
  SupportTicket,
  TabId,
  UserProfile,
  WeightEntry,
  getTodayISO,
  sanitizeMeals,
  sanitizeProfile,
  sanitizeWeightHistory,
  toFiniteNumber,
} from './types';
import { DiaryTab } from './components/DiaryTab';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const ScannerTab = lazy(() => import('./components/ScannerTab'));
const WeightTab = lazy(() => import('./components/WeightTab'));
const CoachTab = lazy(() => import('./components/CoachTab'));
const UserTab = lazy(() => import('./components/UserTab'));
const SupportTab = lazy(() => import('./components/SupportTab'));
const AddMealModal = lazy(() => import('./components/AddMealModal'));

const NAV_TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'diary', label: 'Щоденник', icon: Utensils },
  { id: 'scanner', label: 'Штрих-код & Фото', icon: Camera },
  { id: 'weight', label: 'Вага & Графіки', icon: Scale },
  { id: 'coach', label: 'ШІ Дієтолог', icon: Bot },
  { id: 'user', label: 'Користувач', icon: User },
  { id: 'support', label: 'Підтримка', icon: HelpCircle },
];

const WATER_GOAL = 2500;

function TabFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
      <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
      <span>Завантаження розділу...</span>
    </div>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nutriai_theme') !== 'light';
    } catch {
      return true;
    }
  });

  const [activeTab, setActiveTab] = useState<TabId>('diary');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    const savedList = safeLoadJson<unknown[]>(
      'nutriai_profiles',
      [],
      (v) => Array.isArray(v) && v.length > 0
    );
    if (savedList.length > 0) {
      return savedList.map((p, idx) => sanitizeProfile(p, idx));
    }
    const legacy = safeLoadJson<Record<string, unknown> | null>(
      'nutriai_profile',
      null,
      (v) => typeof v === 'object' && v !== null && typeof (v as UserProfile).calorieTarget === 'number'
    );
    if (legacy) {
      return [sanitizeProfile({ ...legacy, id: 'default-user' }, 0)];
    }
    return [DEFAULT_PROFILE];
  });

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      return localStorage.getItem('nutriai_active_profile_id') || 'default-user';
    } catch {
      return 'default-user';
    }
  });

  const profile = useMemo<UserProfile>(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0] || DEFAULT_PROFILE,
    [profiles, activeProfileId]
  );

  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);

  const [meals, setMeals] = useState<MealItem[]>(() => {
    const fallbackMeals: MealItem[] = [
      {
        id: '1',
        date: getTodayISO(),
        category: 'breakfast',
        name: 'Вівсянка з ягодами та горіхами',
        weight: 250,
        calories: 340,
        protein: 12,
        fat: 9,
        carbs: 52,
        time: '08:30',
      },
      {
        id: '2',
        date: getTodayISO(),
        category: 'lunch',
        name: 'Куряче філе з бурим рисом та салатом',
        weight: 350,
        calories: 520,
        protein: 44,
        fat: 12,
        carbs: 58,
        time: '13:45',
      },
    ];
    const loaded = safeLoadJson<unknown>('nutriai_meals', fallbackMeals, (v) => Array.isArray(v));
    const sanitized = sanitizeMeals(loaded);
    return Array.isArray(loaded) ? sanitized : fallbackMeals;
  });

  const [waterIntake, setWaterIntake] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('nutriai_water_' + getTodayISO());
      return saved !== null ? toFiniteNumber(saved, 1500, 0) : 1500;
    } catch {
      return 1500;
    }
  });

  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(() => {
    const fallbackWeights: WeightEntry[] = [
      { date: '2026-12-01', weight: 79.5 },
      { date: '2026-12-05', weight: 79.0 },
      { date: '2026-12-09', weight: 78.5 },
      { date: '2026-12-13', weight: 78.0 },
    ];
    const loaded = safeLoadJson<unknown>('nutriai_weight_history', fallbackWeights, (v) => Array.isArray(v));
    return Array.isArray(loaded) ? sanitizeWeightHistory(loaded) : fallbackWeights;
  });

  const [healthSynced, setHealthSynced] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nutriai_health_synced') === 'true';
    } catch {
      return false;
    }
  });
  const [addActiveToGoal, setAddActiveToGoal] = useState<boolean>(false);
  const [syncedSteps, setSyncedSteps] = useState<number>(8420);
  const [syncedActiveCalories, setSyncedActiveCalories] = useState<number>(420);
  const [staticAiUnavailable, setStaticAiUnavailable] = useState(false);

  const [mealPlan, setMealPlan] = useState<MealPlan | null>(() =>
    safeLoadJson<MealPlan | null>(
      'nutriai_meal_plan',
      null,
      (v) => typeof v === 'object' && v !== null && Array.isArray((v as MealPlan).meals)
    )
  );

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      content:
        'Привіт! Я ваш персональний ШІ-дієтолог NutriAI. Чим можу допомогти сьогодні? Запитайте про калорії, рецепти або тренування!',
    },
  ]);

  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() =>
    safeLoadJson(
      'nutriai_support_tickets',
      [
        {
          id: '1',
          subject: 'Питання щодо синхронізації з Apple Health',
          message: 'Синхронізація пройшла успішно, дякую!',
          status: 'Вирішено',
          date: '2026-12-10',
        },
      ],
      (v) => Array.isArray(v)
    )
  );

  const [addModalCategory, setAddModalCategory] = useState<MealItem['category'] | null>(null);

  // Sync changes to localStorage (skip initial mount write)
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_theme', darkMode ? 'dark' : 'light');
    } catch {}
  }, [darkMode]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_profiles', JSON.stringify(profiles));
      localStorage.setItem('nutriai_profile', JSON.stringify(profile));
    } catch {}
  }, [profiles, profile]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_active_profile_id', activeProfileId);
    } catch {}
  }, [activeProfileId]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_meals', JSON.stringify(meals));
    } catch {}
  }, [meals]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_water_' + selectedDate, waterIntake.toString());
    } catch {}
  }, [waterIntake, selectedDate]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_weight_history', JSON.stringify(weightHistory));
    } catch {}
  }, [weightHistory]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_health_synced', healthSynced.toString());
    } catch {}
  }, [healthSynced]);

  useEffect(() => {
    if (!mountedRef.current || !mealPlan) return;
    try {
      localStorage.setItem('nutriai_meal_plan', JSON.stringify(mealPlan));
    } catch {}
  }, [mealPlan]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_support_tickets', JSON.stringify(supportTickets));
    } catch {}
  }, [supportTickets]);

  useEffect(() => {
    mountedRef.current = true;
    fetch('/api/health', { cache: 'no-store' })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          setStaticAiUnavailable(true);
          return;
        }
        const data = await res.json();
        setStaticAiUnavailable(!res.ok || data?.aiConfigured === false);
      })
      .catch(() => {
        setStaticAiUnavailable(true);
      });
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Load water when selectedDate changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nutriai_water_' + selectedDate);
      if (saved !== null) {
        setWaterIntake(toFiniteNumber(saved, 0, 0));
      } else if (selectedDate !== getTodayISO()) {
        setWaterIntake(0);
      }
    } catch {}
  }, [selectedDate]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const postAiEndpoint = useCallback(async <T,>(endpoint: string, payload: unknown): Promise<T> => {
    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      setStaticAiUnavailable(true);
      throw new Error('AI_UNAVAILABLE');
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      setStaticAiUnavailable(true);
      throw new Error('AI_UNAVAILABLE');
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Помилка запиту до ШІ');
    }
    setStaticAiUnavailable(false);
    return data as T;
  }, []);

  // Memoized nutrition calculations
  const visibleMeals = useMemo(
    () => meals.filter((m) => (m.date || todayISO) === selectedDate),
    [meals, todayISO, selectedDate]
  );

  const macroTotals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let fat = 0;
    let carbs = 0;
    for (const m of visibleMeals) {
      calories += m.calories;
      protein += m.protein;
      fat += m.fat;
      carbs += m.carbs;
    }
    return {
      calories: Math.round(calories),
      protein: Math.round(protein),
      fat: Math.round(fat),
      carbs: Math.round(carbs),
    };
  }, [visibleMeals]);

  const effectiveCalorieTarget =
    profile.calorieTarget + (healthSynced && addActiveToGoal ? syncedActiveCalories : 0);
  const remainingCalories = effectiveCalorieTarget - macroTotals.calories;
  const caloriePercentage = Math.min(
    100,
    Math.round((macroTotals.calories / Math.max(1, effectiveCalorieTarget)) * 100)
  );

  const weeklyDays = useMemo(() => {
    const totalsByDate = new Map<string, number>();
    for (const m of meals) {
      const key = m.date || todayISO;
      totalsByDate.set(key, (totalsByDate.get(key) || 0) + m.calories);
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = d.toISOString().split('T')[0];
      return {
        label: iso.slice(5),
        calories: Math.round(totalsByDate.get(iso) || 0),
      };
    });
  }, [meals, todayISO]);

  // Handlers
  const handleAddMeal = useCallback(
    (meal: Omit<MealItem, 'id' | 'date' | 'time'>) => {
      const item: MealItem = {
        ...meal,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: selectedDate,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMeals((prev) => [item, ...prev]);
    },
    [selectedDate]
  );

  const handleDeleteMeal = useCallback((id: string) => {
    setMeals((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleUpdateWater = useCallback((delta: number) => {
    setWaterIntake((prev) => Math.max(0, prev + delta));
  }, []);

  const handleLogWeight = useCallback(
    (newW: number) => {
      const todayStr = getTodayISO();
      setWeightHistory((prev) =>
        [...prev.filter((w) => w.date !== todayStr), { date: todayStr, weight: newW }].sort((a, b) =>
          a.date.localeCompare(b.date)
        )
      );
      setProfiles((prev) =>
        prev.map((p) => (p.id === profile.id ? { ...p, weight: newW } : p))
      );
      showToast('✅ Вагу успішно записано!');
    },
    [profile.id, showToast]
  );

  const handleDeleteWeight = useCallback((date: string) => {
    setWeightHistory((prev) => prev.filter((w) => w.date !== date));
  }, []);

  const handleSaveProfile = useCallback(
    (fd: FormData) => {
      const weightVal = toFiniteNumber(fd.get('weight'), profile.weight, 20);
      const initialWeightVal = toFiniteNumber(fd.get('initialWeight'), profile.initialWeight, 20);
      const updatedBase = {
        id: profile.id,
        name: String(fd.get('name') || profile.name).trim() || profile.name,
        age: toFiniteNumber(fd.get('age'), profile.age, 10),
        gender: (fd.get('gender') as 'male' | 'female') || profile.gender,
        height: toFiniteNumber(fd.get('height'), profile.height, 100),
        initialWeight: initialWeightVal,
        weight: weightVal,
        targetWeight: toFiniteNumber(fd.get('targetWeight'), profile.targetWeight, 20),
        activityLevel: (fd.get('activityLevel') as UserProfile['activityLevel']) || profile.activityLevel,
        goal: (fd.get('goal') as UserProfile['goal']) || profile.goal,
      };
      const targets = calculateDailyTargets(updatedBase);
      const fullProfile: UserProfile = { ...updatedBase, ...targets };
      setProfiles((prev) => prev.map((p) => (p.id === fullProfile.id ? fullProfile : p)));
      showToast(`🎯 Профіль "${updatedBase.name}" оновлено: ${targets.calorieTarget} ккал/день`);
    },
    [profile, showToast]
  );

  const handleCreateProfile = useCallback(
    (fd: FormData) => {
      const initialW = toFiniteNumber(fd.get('initialWeight'), 70, 20);
      const targetW = toFiniteNumber(fd.get('targetWeight'), 65, 20);
      const newBase = {
        id: `user-${Date.now()}`,
        name: String(fd.get('name') || '').trim() || `Користувач ${profiles.length + 1}`,
        age: toFiniteNumber(fd.get('age'), 25, 10),
        gender: (fd.get('gender') as 'male' | 'female') || 'male',
        height: toFiniteNumber(fd.get('height'), 175, 100),
        initialWeight: initialW,
        weight: initialW,
        targetWeight: targetW,
        activityLevel: (fd.get('activityLevel') as UserProfile['activityLevel']) || 'moderate',
        goal:
          (fd.get('goal') as UserProfile['goal']) ||
          (targetW < initialW ? 'lose' : targetW > initialW ? 'gain' : 'maintain'),
      };
      const targets = calculateDailyTargets(newBase);
      const created: UserProfile = { ...newBase, ...targets };
      setProfiles((prev) => [...prev, created]);
      setActiveProfileId(created.id);
      showToast(`✅ Профіль "${created.name}" створено! Норма: ${targets.calorieTarget} ккал/день`);
    },
    [profiles.length, showToast]
  );

  const handleDeleteProfile = useCallback(
    (id: string) => {
      if (profiles.length <= 1) {
        showToast('⚠️ Має залишатися хоча б один профіль');
        return;
      }
      const remaining = profiles.filter((p) => p.id !== id);
      setProfiles(remaining);
      if (activeProfileId === id && remaining[0]) {
        setActiveProfileId(remaining[0].id);
      }
      showToast('🗑️ Профіль видалено');
    },
    [activeProfileId, profiles, showToast]
  );

  const handleExportHealthData = useCallback(() => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      profile,
      weightHistory,
      meals,
      healthSync: {
        connected: healthSynced,
        stepsToday: syncedSteps,
        activeCaloriesToday: syncedActiveCalories,
      },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutriai-health-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("📥 Дані здоров'я експортовано у JSON");
  }, [healthSynced, meals, profile, showToast, syncedActiveCalories, syncedSteps, weightHistory]);

  const handleAddTicket = useCallback(
    (subject: string, message: string) => {
      setSupportTickets((prev) => [
        {
          id: Date.now().toString(),
          subject,
          message,
          status: 'Надіслано',
          date: getTodayISO(),
        },
        ...prev,
      ]);
      showToast('✅ Звернення збережено!');
    },
    [showToast]
  );

  return (
    <div
      className={`min-h-screen font-sans transition-colors duration-300 ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <OfflineIndicator />

      {toastMessage && (
        <div
          key={toastMessage}
          className="animate-toastIn fixed top-5 right-5 z-50 max-w-sm bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-400/30 backdrop-blur-md"
        >
          <Sparkles className="w-5 h-5 flex-shrink-0 text-emerald-200" />
          <span className="font-medium text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors ${
          darkMode ? 'bg-slate-900/85 border-slate-800' : 'bg-white/85 border-slate-200'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/30 text-white font-bold text-xl">
              🍏
            </div>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
                NutriAI Pro
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">Калькулятор калорій, БЖВ &amp; PWA</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton darkMode={darkMode} />

            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Вкладка користувача, профілі та цілі"
            >
              <User className="w-4 h-4 text-emerald-400" />
              <span className="hidden md:inline">
                {profile.name} • {profile.calorieTarget} ккал
              </span>
            </button>

            <button
              onClick={() => setDarkMode((prev) => !prev)}
              className={`p-2 rounded-xl border transition-all ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Змінити тему"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>

            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                healthSynced
                  ? darkMode
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : darkMode
                    ? 'bg-slate-800 text-slate-300 border-slate-700'
                    : 'bg-white text-slate-700 border-slate-200'
              }`}
              title="Підключення здоров'я"
            >
              <Heart className={`w-4 h-4 ${healthSynced ? 'text-rose-500 fill-rose-500' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav
        className={`border-b sticky top-16 z-30 overflow-x-auto scrollbar-none transition-colors ${
          darkMode ? 'bg-slate-900/75 border-slate-800 backdrop-blur-md' : 'bg-white/85 border-slate-200 backdrop-blur-md'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-2 py-2">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : darkMode
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'diary' && (
          <DiaryTab
            darkMode={darkMode}
            profile={profile}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            visibleMeals={visibleMeals}
            effectiveCalorieTarget={effectiveCalorieTarget}
            totalConsumedCalories={macroTotals.calories}
            totalConsumedProtein={macroTotals.protein}
            totalConsumedFat={macroTotals.fat}
            totalConsumedCarbs={macroTotals.carbs}
            remainingCalories={remainingCalories}
            caloriePercentage={caloriePercentage}
            waterIntake={waterIntake}
            waterGoal={WATER_GOAL}
            healthSynced={healthSynced}
            addActiveToGoal={addActiveToGoal}
            syncedActiveCalories={syncedActiveCalories}
            onUpdateWater={handleUpdateWater}
            onOpenScanner={() => setActiveTab('scanner')}
            onOpenUser={() => setActiveTab('user')}
            onOpenAddModal={(category) => setAddModalCategory(category)}
            onDeleteMeal={handleDeleteMeal}
          />
        )}

        <Suspense fallback={<TabFallback />}>
          {activeTab === 'scanner' && (
            <ScannerTab
              darkMode={darkMode}
              staticAiUnavailable={staticAiUnavailable}
              onPostAi={postAiEndpoint}
              onAddMeal={(meal) => {
                handleAddMeal(meal);
                setActiveTab('diary');
              }}
              onOpenManualMeal={() => setAddModalCategory('lunch')}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'weight' && (
            <WeightTab
              darkMode={darkMode}
              profile={profile}
              effectiveCalorieTarget={effectiveCalorieTarget}
              weightHistory={weightHistory}
              weeklyDays={weeklyDays}
              onLogWeight={handleLogWeight}
              onDeleteWeight={handleDeleteWeight}
            />
          )}

          {activeTab === 'coach' && (
            <CoachTab
              darkMode={darkMode}
              profile={profile}
              todayCalories={macroTotals.calories}
              staticAiUnavailable={staticAiUnavailable}
              chatMessages={chatMessages}
              onSetChatMessages={setChatMessages}
              onPostAi={postAiEndpoint}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'user' && (
            <UserTab
              darkMode={darkMode}
              profiles={profiles}
              profile={profile}
              mealPlan={mealPlan}
              healthSynced={healthSynced}
              addActiveToGoal={addActiveToGoal}
              syncedSteps={syncedSteps}
              syncedActiveCalories={syncedActiveCalories}
              staticAiUnavailable={staticAiUnavailable}
              onSelectProfile={setActiveProfileId}
              onCreateProfile={handleCreateProfile}
              onSaveProfile={handleSaveProfile}
              onDeleteProfile={handleDeleteProfile}
              onToggleHealthSync={() => {
                setHealthSynced((prev) => {
                  const next = !prev;
                  showToast(
                    next ? "🚀 Інтеграцію з трекерами здоров'я ввімкнено!" : '🔌 Синхронізацію вимкнено'
                  );
                  return next;
                });
              }}
              onSetAddActiveToGoal={setAddActiveToGoal}
              onSetSyncedSteps={setSyncedSteps}
              onSetSyncedActiveCalories={setSyncedActiveCalories}
              onExportHealthData={handleExportHealthData}
              onSetMealPlan={setMealPlan}
              onPostAi={postAiEndpoint}
              onAddMeal={handleAddMeal}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'support' && (
            <SupportTab
              darkMode={darkMode}
              supportTickets={supportTickets}
              onAddTicket={handleAddTicket}
            />
          )}

          {addModalCategory && (
            <AddMealModal
              darkMode={darkMode}
              initialCategory={addModalCategory}
              onClose={() => setAddModalCategory(null)}
              onAdd={(meal) => {
                handleAddMeal(meal);
                setAddModalCategory(null);
                showToast('✅ Страву успішно додано!');
              }}
            />
          )}
        </Suspense>
      </main>
    </div>
  );
}
