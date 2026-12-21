/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChefHat,
  Heart,
  Info,
  Menu,
  Moon,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { ProductItem, calculateDailyTargets, safeLoadJson } from './data/products';
import {
  APP_VERSION,
  ChatMessage,
  DEFAULT_MEAL_SECTIONS,
  DEFAULT_PROFILE,
  MealItem,
  MealPlan,
  MealSection,
  TabId,
  UserProfile,
  WeightEntry,
  getTodayISO,
  sanitizeCustomProducts,
  sanitizeMealSections,
  sanitizeMeals,
  sanitizeProfile,
  sanitizeWeightHistory,
  toFiniteNumber,
  toLocalISO,
} from './types';
import { DiaryTab } from './components/DiaryTab';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import AboutModal from './components/AboutModal';

const ScannerTab = lazy(() => import('./components/ScannerTab'));
const WeightTab = lazy(() => import('./components/WeightTab'));
const CoachTab = lazy(() => import('./components/CoachTab'));
const UserTab = lazy(() => import('./components/UserTab'));
const AddMealModal = lazy(() => import('./components/AddMealModal'));

const NAV_TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'diary', label: 'Щоденник', icon: Utensils },
  { id: 'scanner', label: 'Кухня', icon: ChefHat },
  { id: 'weight', label: 'Прогрес', icon: TrendingUp },
  { id: 'coach', label: 'ШІ Дієтолог', icon: Bot },
];

const WATER_GOAL = 2500;
const WATER_STORAGE_PREFIX = 'nutriai_water_';

function loadInitialWaterMap(): Record<string, number> {
  const today = getTodayISO();
  const savedMap = safeLoadJson<Record<string, number> | null>(
    'nutriai_water_by_date',
    null,
    (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
  );
  if (savedMap) {
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(savedMap)) {
      if (typeof k === 'string' && Number.isFinite(Number(v))) {
        clean[k] = Math.max(0, Number(v));
      }
    }
    return clean;
  }

  // Migrate legacy per-date keys (nutriai_water_YYYY-MM-DD)
  const migrated: Record<string, number> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(WATER_STORAGE_PREFIX) && key !== 'nutriai_water_by_date') {
        const dateKey = key.slice(WATER_STORAGE_PREFIX.length);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
          migrated[dateKey] = toFiniteNumber(localStorage.getItem(key), 0, 0);
        }
      }
    }
  } catch {}
  if (migrated[today] === undefined) {
    migrated[today] = 1500;
  }
  return migrated;
}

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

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

  const [mealSections, setMealSections] = useState<MealSection[]>(() => {
    const loaded = safeLoadJson<unknown>(
      'nutriai_meal_sections',
      DEFAULT_MEAL_SECTIONS,
      (v) => Array.isArray(v)
    );
    return Array.isArray(loaded) ? sanitizeMealSections(loaded) : DEFAULT_MEAL_SECTIONS;
  });

  const [customProducts, setCustomProducts] = useState<ProductItem[]>(() => {
    const loaded = safeLoadJson<unknown>('nutriai_custom_products', [], (v) => Array.isArray(v));
    return sanitizeCustomProducts(loaded);
  });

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

  const [waterByDate, setWaterByDate] = useState<Record<string, number>>(loadInitialWaterMap);
  const waterIntake = waterByDate[selectedDate] ?? 0;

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

  const [addModalCategory, setAddModalCategory] = useState<string | null>(null);

  // Close menu on outside click / Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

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
      localStorage.setItem('nutriai_meal_sections', JSON.stringify(mealSections));
    } catch {}
  }, [mealSections]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_custom_products', JSON.stringify(customProducts));
    } catch {}
  }, [customProducts]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_meals', JSON.stringify(meals));
    } catch {}
  }, [meals]);

  useEffect(() => {
    if (!mountedRef.current) return;
    try {
      localStorage.setItem('nutriai_water_by_date', JSON.stringify(waterByDate));
    } catch {}
  }, [waterByDate]);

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
    mountedRef.current = true;
    const checkAiAvailability = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStaticAiUnavailable(true);
        return;
      }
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
    };

    checkAiAvailability();
    window.addEventListener('online', checkAiAvailability);
    window.addEventListener('offline', checkAiAvailability);

    return () => {
      window.removeEventListener('online', checkAiAvailability);
      window.removeEventListener('offline', checkAiAvailability);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStaticAiUnavailable(true);
      throw new Error('AI_UNAVAILABLE');
    }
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
      const iso = toLocalISO(d);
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

  const handleUpdateMeal = useCallback(
    (updated: MealItem) => {
      setMeals((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      showToast('✅ Страву оновлено!');
    },
    [showToast]
  );

  const handleDeleteMeal = useCallback((id: string) => {
    setMeals((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleAddMealSection = useCallback(
    (title: string, desc: string) => {
      const id = `section-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setMealSections((prev) => [...prev, { id, title, desc }]);
      showToast(`✅ Картку "${title}" додано`);
    },
    [showToast]
  );

  const handleDeleteMealSection = useCallback(
    (id: string) => {
      setMealSections((prev) => prev.filter((s) => s.id !== id));
      showToast('🗑️ Картку видалено');
    },
    [showToast]
  );

  const handleSaveCustomProduct = useCallback(
    (item: ProductItem) => {
      const normalized: ProductItem = { ...item, isCustom: true };
      setCustomProducts((prev) => {
        const exists = prev.some((p) => p.barcode === normalized.barcode);
        if (exists) {
          return prev.map((p) => (p.barcode === normalized.barcode ? normalized : p));
        }
        return [normalized, ...prev];
      });
      showToast(
        normalized.kind === 'dish'
          ? `✅ «${normalized.name}» збережено як готову страву`
          : `✅ «${normalized.name}» збережено як інгредієнт`
      );
    },
    [showToast]
  );

  const handleDeleteCustomProduct = useCallback(
    (barcode: string) => {
      setCustomProducts((prev) => prev.filter((p) => p.barcode !== barcode));
      showToast('🗑️ Видалено зі збережених');
    },
    [showToast]
  );

  const handleUpdateWater = useCallback(
    (delta: number) => {
      setWaterByDate((prev) => ({
        ...prev,
        [selectedDate]: Math.max(0, (prev[selectedDate] ?? 0) + delta),
      }));
    },
    [selectedDate]
  );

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
      version: APP_VERSION,
      profile,
      weightHistory,
      mealSections,
      meals,
      waterByDate,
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
  }, [healthSynced, mealSections, meals, profile, showToast, syncedActiveCalories, syncedSteps, waterByDate, weightHistory]);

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
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/30 text-white font-bold text-xl flex-shrink-0">
              🍏
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent truncate">
                NutriAI Pro
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">Калькулятор калорій, БЖВ &amp; PWA</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <PWAInstallButton darkMode={darkMode} />

            {/* Profile button showing only the user's name */}
            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all max-w-[140px] sm:max-w-[200px] ${
                activeTab === 'user'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title={profile.name}
            >
              <User className={`w-4 h-4 flex-shrink-0 ${activeTab === 'user' ? 'text-white' : 'text-emerald-400'}`} />
              <span className="truncate">{profile.name}</span>
            </button>

            {/* Hamburger Menu (User, Theme, About) */}
            <div className="relative" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`p-2 rounded-xl border transition-all ${
                  menuOpen
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                }`}
                aria-label="Меню"
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {menuOpen && (
                <div
                  className={`animate-scaleIn absolute right-0 mt-2 w-60 rounded-2xl border shadow-2xl p-2 z-50 space-y-1 ${
                    darkMode ? 'bg-slate-900 border-slate-700/80 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('user');
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      activeTab === 'user'
                        ? 'bg-emerald-600 text-white'
                        : darkMode
                          ? 'hover:bg-slate-800 text-slate-200'
                          : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <User className="w-4 h-4 text-emerald-400" />
                    <span>Користувач</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDarkMode((prev) => !prev);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      darkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-500" />
                    )}
                    <span>Тема</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHealthSynced((prev) => {
                        const next = !prev;
                        showToast(
                          next ? "🚀 Інтеграцію з Apple Health / Google Fit увімкнено!" : '🔌 Синхронізацію вимкнено'
                        );
                        return next;
                      });
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      darkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Heart
                        className={`w-4 h-4 flex-shrink-0 ${
                          healthSynced ? 'text-rose-500 fill-rose-500' : 'text-rose-400'
                        }`}
                      />
                      <span className="truncate">Apple &amp; Google</span>
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        healthSynced ? 'bg-emerald-400' : 'bg-slate-500/50'
                      }`}
                      title={healthSynced ? 'Підключено' : 'Не підключено'}
                    />
                  </button>

                  <div className={`my-1 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`} />

                  <button
                    type="button"
                    onClick={() => {
                      setAboutOpen(true);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      darkMode ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <Info className="w-4 h-4 text-teal-400" />
                    <span>Про програму</span>
                  </button>
                </div>
              )}
            </div>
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
            mealSections={mealSections}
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
            onOpenAddModal={(category) => setAddModalCategory(category)}
            onUpdateMeal={handleUpdateMeal}
            onDeleteMeal={handleDeleteMeal}
            onAddMealSection={handleAddMealSection}
            onDeleteMealSection={handleDeleteMealSection}
          />
        )}

        <Suspense fallback={<TabFallback />}>
          {activeTab === 'scanner' && (
            <ScannerTab
              darkMode={darkMode}
              mealSections={mealSections}
              customProducts={customProducts}
              staticAiUnavailable={staticAiUnavailable}
              onPostAi={postAiEndpoint}
              onAddMeal={(meal) => {
                handleAddMeal(meal);
                setActiveTab('diary');
              }}
              onSaveCustomProduct={handleSaveCustomProduct}
              onDeleteCustomProduct={handleDeleteCustomProduct}
              onOpenManualMeal={() => setAddModalCategory(mealSections[0]?.id || 'breakfast')}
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
              meals={meals}
              mealSections={mealSections}
              onLogWeight={handleLogWeight}
              onDeleteWeight={handleDeleteWeight}
              onDeleteMeal={handleDeleteMeal}
              onOpenDate={(date) => {
                setSelectedDate(date);
                setActiveTab('diary');
              }}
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
              mealSections={mealSections}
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

          {addModalCategory && (
            <AddMealModal
              darkMode={darkMode}
              mealSections={mealSections}
              customProducts={customProducts}
              initialCategory={addModalCategory}
              onClose={() => setAddModalCategory(null)}
              onOpenCamera={() => {
                setAddModalCategory(null);
                setActiveTab('scanner');
              }}
              onAdd={(meal) => {
                handleAddMeal(meal);
                setAddModalCategory(null);
                showToast('✅ Страву успішно додано!');
              }}
            />
          )}

        </Suspense>

        {aboutOpen && (
          <AboutModal
            darkMode={darkMode}
            onClose={() => setAboutOpen(false)}
            onShowToast={showToast}
          />
        )}
      </main>
    </div>
  );
}
