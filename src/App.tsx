/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Flame, Utensils, Camera, Barcode, Calendar, Scale, Bot, Settings,
  HelpCircle, Plus, Trash2, RefreshCw, Droplet, Heart,
  Sparkles, Send, Search, Download, X, Minus, CheckCircle2, Smartphone, User, UserPlus
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PRODUCTS_DB, ProductItem, safeLoadJson, calculateDailyTargets } from "./data/products";
import { WeightProgressChart, WeeklyCaloriesChart } from "./components/ProgressCharts";
import { PWAInstallButton, OfflineIndicator } from "./components/PWAInstallButton";

interface MealItem {
  id: string;
  date?: string;
  category: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  name: string;
  weight: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  time: string;
}

interface WeightEntry {
  date: string;
  weight: number;
  bodyFat?: number;
}

interface UserProfile {
  id: string;
  name: string;
  age: number;
  gender: 'male' | 'female';
  height: number;
  initialWeight: number;
  weight: number;
  targetWeight: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'lose' | 'maintain' | 'gain';
  calorieTarget: number;
  proteinTarget: number;
  fatTarget: number;
  carbsTarget: number;
}

interface MealPlan {
  totalCalories: number;
  totalProtein: number;
  totalFat: number;
  totalCarbs: number;
  meals: {
    type: string;
    title: string;
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
    recipe: string;
  }[];
}

interface AiFoodResult {
  name: string;
  weightGrams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  ingredients?: string[];
  advice?: string;
}

const getTodayISO = () => new Date().toISOString().split('T')[0];

const CATEGORY_LABELS: Record<MealItem['category'], string> = {
  breakfast: 'Сніданок',
  lunch: 'Обід',
  dinner: 'Вечеря',
  snack: 'Перекус',
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nutriai_theme') !== 'light';
    } catch {
      return true;
    }
  });

  const [activeTab, setActiveTab] = useState<'diary' | 'scanner' | 'weight' | 'coach' | 'user' | 'support'>('diary');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);

  const defaultProfile: UserProfile = {
    id: 'default-user',
    name: "Олег",
    age: 28,
    gender: "male",
    height: 180,
    initialWeight: 79.5,
    weight: 78,
    targetWeight: 74,
    activityLevel: "moderate",
    goal: "lose",
    calorieTarget: 2200,
    proteinTarget: 150,
    fatTarget: 70,
    carbsTarget: 220,
  };

  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    const savedList = safeLoadJson<UserProfile[]>(
      'nutriai_profiles',
      [],
      (v) => Array.isArray(v) && v.length > 0
    );
    if (savedList.length > 0) {
      return savedList.map((p, idx) => ({
        ...defaultProfile,
        ...p,
        id: p.id || `profile-${idx + 1}`,
        initialWeight: typeof p.initialWeight === 'number' ? p.initialWeight : p.weight,
      }));
    }
    const legacy = safeLoadJson<Partial<UserProfile> | null>(
      'nutriai_profile',
      null,
      (v) => typeof v === 'object' && v !== null && typeof (v as UserProfile).calorieTarget === 'number'
    );
    if (legacy) {
      return [{
        ...defaultProfile,
        ...legacy,
        id: 'default-user',
        initialWeight: typeof legacy.initialWeight === 'number' ? legacy.initialWeight : (legacy.weight || defaultProfile.initialWeight),
      }];
    }
    return [defaultProfile];
  });

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      return localStorage.getItem('nutriai_active_profile_id') || 'default-user';
    } catch {
      return 'default-user';
    }
  });

  const profile: UserProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0] || defaultProfile;

  const setProfile = (updatedProfile: UserProfile) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === updatedProfile.id ? updatedProfile : p))
    );
  };

  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [meals, setMeals] = useState<MealItem[]>(() =>
    safeLoadJson<MealItem[]>(
      'nutriai_meals',
      [
        { id: '1', date: getTodayISO(), category: 'breakfast', name: 'Вівсянка з ягодами та горіхами', weight: 250, calories: 340, protein: 12, fat: 9, carbs: 52, time: '08:30' },
        { id: '2', date: getTodayISO(), category: 'lunch', name: 'Куряче філе з бурим рисом та салатом', weight: 350, calories: 520, protein: 44, fat: 12, carbs: 58, time: '13:45' }
      ],
      (v) => Array.isArray(v)
    )
  );

  const [waterIntake, setWaterIntake] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('nutriai_water_' + getTodayISO());
      const num = saved ? Number(saved) : 1500;
      return Number.isFinite(num) ? num : 1500;
    } catch {
      return 1500;
    }
  });
  const waterGoal = 2500;

  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(() =>
    safeLoadJson<WeightEntry[]>(
      'nutriai_weight_history',
      [
        { date: '2026-12-01', weight: 79.5 },
        { date: '2026-12-05', weight: 79.0 },
        { date: '2026-12-09', weight: 78.5 },
        { date: '2026-12-13', weight: 78.0 },
      ],
      (v) => Array.isArray(v)
    )
  );

  // Health Apps Sync State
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

  // AI Photo Scanner State + Editable Weight
  const [scanningImage, setScanningImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AiFoodResult | null>(null);
  const [aiAdjustedWeight, setAiAdjustedWeight] = useState<number>(200);
  const [aiMealCategory, setAiMealCategory] = useState<MealItem['category']>('lunch');
  const [foodDescription, setFoodDescription] = useState("");

  // Live Camera Stream State
  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState<'food' | 'barcode'>('food');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [barcodeDetectorSupported, setBarcodeDetectorSupported] = useState(false);

  // Simple Barcode & Dish Scanner State + Editable Weight
  const [barcodeQuery, setBarcodeQuery] = useState("");
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'dish' | 'product'>('all');
  const [isSearchingBarcode, setIsSearchingBarcode] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<ProductItem | null>(null);
  const [scannedWeight, setScannedWeight] = useState<number>(100);
  const [scannedCategory, setScannedCategory] = useState<MealItem['category']>('snack');
  const [staticAiUnavailable, setStaticAiUnavailable] = useState(false);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);

  // Meal Planner State
  const [mealPlan, setMealPlan] = useState<MealPlan | null>(() =>
    safeLoadJson<MealPlan | null>('nutriai_meal_plan', null, (v) => typeof v === 'object' && v !== null && Array.isArray((v as MealPlan).meals))
  );
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [plannerGoal, setPlannerGoal] = useState("Схуднення та рельєф");
  const [plannerDiet, setPlannerDiet] = useState("Збалансована");

  // AI Coach Chat State
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model'; content: string }[]>([
    { role: 'model', content: 'Привіт! Я ваш персональний ШІ-дієтолог NutriAI. Чим можу допомогти сьогодні? Запитайте про калорії, рецепти або тренування!' }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);

  // Support Tickets State
  const [supportTickets, setSupportTickets] = useState<{ id: string; subject: string; message: string; status: string; date: string }[]>(() =>
    safeLoadJson('nutriai_support_tickets', [
      { id: '1', subject: 'Питання щодо синхронізації з Apple Health', message: 'Синхронізація пройшла успішно, дякую!', status: 'Вирішено', date: '2026-12-10' }
    ], (v) => Array.isArray(v))
  );
  const [newSubject, setNewSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");

  // Manual Add Meal Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMealCategory, setNewMealCategory] = useState<MealItem['category']>('breakfast');
  const [newMealName, setNewMealName] = useState("");
  const [newMealWeight, setNewMealWeight] = useState(200);
  const [newMealCalories, setNewMealCalories] = useState(300);
  const [newMealProtein, setNewMealProtein] = useState(15);
  const [newMealFat, setNewMealFat] = useState(10);
  const [newMealCarbs, setNewMealCarbs] = useState(35);

  // Sync to localStorage
  useEffect(() => {
    try { localStorage.setItem('nutriai_theme', darkMode ? 'dark' : 'light'); } catch {}
  }, [darkMode]);
  useEffect(() => {
    try {
      localStorage.setItem('nutriai_profiles', JSON.stringify(profiles));
      localStorage.setItem('nutriai_profile', JSON.stringify(profile));
    } catch {}
  }, [profiles, profile]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_active_profile_id', activeProfileId); } catch {}
  }, [activeProfileId]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_meals', JSON.stringify(meals)); } catch {}
  }, [meals]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_water_' + selectedDate, waterIntake.toString()); } catch {}
  }, [waterIntake, selectedDate]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_weight_history', JSON.stringify(weightHistory)); } catch {}
  }, [weightHistory]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_health_synced', healthSynced.toString()); } catch {}
  }, [healthSynced]);
  useEffect(() => {
    try { if (mealPlan) localStorage.setItem('nutriai_meal_plan', JSON.stringify(mealPlan)); } catch {}
  }, [mealPlan]);
  useEffect(() => {
    try { localStorage.setItem('nutriai_support_tickets', JSON.stringify(supportTickets)); } catch {}
  }, [supportTickets]);

  // Load water for selectedDate
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nutriai_water_' + selectedDate);
      if (saved !== null) {
        const num = Number(saved);
        if (Number.isFinite(num)) setWaterIntake(num);
      } else if (selectedDate !== getTodayISO()) {
        setWaterIntake(0);
      }
    } catch {}
  }, [selectedDate]);

  // Attach cameraStream reliably once modal & <video> element are mounted
  useEffect(() => {
    if (showLiveCamera && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [showLiveCamera, cameraStream]);

  // Real-time BarcodeDetector loop when scanning barcode via camera
  useEffect(() => {
    if (!showLiveCamera || cameraMode !== 'barcode' || !cameraStream) return;

    const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      setBarcodeDetectorSupported(false);
      return;
    }
    setBarcodeDetectorSupported(true);

    let active = true;
    let detector: any = null;
    try {
      detector = new BarcodeDetectorCtor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
    } catch {
      setBarcodeDetectorSupported(false);
      return;
    }

    const interval = setInterval(async () => {
      if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          const detectedCode = String(codes[0].rawValue);
          active = false;
          stopCamera();
          setBarcodeQuery(detectedCode);
          handleBarcodeSearch(detectedCode);
        }
      } catch {
        // Ignore single frame detection error
      }
    }, 450);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [showLiveCamera, cameraMode, cameraStream]);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraStream]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Safe JSON fetch helper (detects static GitHub Pages hosting cleanly without JSON errors)
  const postAiEndpoint = async (endpoint: string, payload: unknown) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      setStaticAiUnavailable(true);
      throw new Error(
        "ШІ-сервер недоступний у статичному режимі (GitHub Pages). Скористайтесь офлайн-базою страв, сканером штрих-кодів або базовим планом раціону."
      );
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Помилка запиту до ШІ");
    }
    setStaticAiUnavailable(false);
    return data;
  };

  // Filter meals by selectedDate (legacy meals without date belong to today)
  const todayISO = getTodayISO();
  const visibleMeals = meals.filter((m) => (m.date || todayISO) === selectedDate);

  const effectiveCalorieTarget = profile.calorieTarget + (healthSynced && addActiveToGoal ? syncedActiveCalories : 0);
  const totalConsumedCalories = visibleMeals.reduce((acc, m) => acc + m.calories, 0);
  const totalConsumedProtein = Math.round(visibleMeals.reduce((acc, m) => acc + m.protein, 0));
  const totalConsumedFat = Math.round(visibleMeals.reduce((acc, m) => acc + m.fat, 0));
  const totalConsumedCarbs = Math.round(visibleMeals.reduce((acc, m) => acc + m.carbs, 0));

  const remainingCalories = effectiveCalorieTarget - totalConsumedCalories;
  const caloriePercentage = Math.min(100, Math.round((totalConsumedCalories / Math.max(1, effectiveCalorieTarget)) * 100));

  // Build last 7 days calorie data for chart
  const weeklyDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().split('T')[0];
    const daySum = meals
      .filter((m) => (m.date || todayISO) === iso)
      .reduce((acc, m) => acc + m.calories, 0);
    return {
      label: iso.slice(5),
      calories: daySum,
    };
  });

  // Start live camera stream
  const startCamera = async (mode: 'food' | 'barcode') => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("⚠️ Браузер не підтримує прямий доступ до камери. Використайте кнопку 'Камера телефону' нижче.");
      return;
    }
    setCameraMode(mode);
    setShowLiveCamera(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      setCameraStream(stream);
    } catch {
      showToast("⚠️ Камера заблокована браузером. Скористайтеся кнопкою 'Зробити фото (Камера телефону)' нижче.");
      setShowLiveCamera(false);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setShowLiveCamera(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      stopCamera();
      setScanningImage(dataUrl);
      if (cameraMode === 'food') {
        analyzeFoodWithAI(dataUrl, "");
      } else {
        analyzeFoodWithAI(dataUrl, "На фото продукт або етикетка зі штрих-кодом. Визнач назву продукту, приблизну вагу, калорії та БЖВ.");
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setScanningImage(base64);
      analyzeFoodWithAI(base64, "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const analyzeFoodWithAI = async (imageBase64?: string, desc?: string) => {
    setIsAnalyzing(true);
    setAiAnalysisResult(null);
    try {
      const data: AiFoodResult = await postAiEndpoint("/api/analyze-food", {
        imageBase64,
        description: desc,
      });
      setAiAnalysisResult(data);
      setAiAdjustedWeight(Math.max(1, Math.round(data.weightGrams || 200)));
      showToast("✨ ШІ успішно розпізнав страву!");
    } catch (err: any) {
      showToast("❌ " + (err.message || "Помилка аналізу"));
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Recalculated AI nutrition based on adjusted weight
  const getAdjustedAiMacros = () => {
    if (!aiAnalysisResult) return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    const baseWeight = Math.max(1, aiAnalysisResult.weightGrams || 100);
    const factor = Math.max(0, aiAdjustedWeight) / baseWeight;
    return {
      calories: Math.round((aiAnalysisResult.calories || 0) * factor),
      protein: Math.round((aiAnalysisResult.protein || 0) * factor * 10) / 10,
      fat: Math.round((aiAnalysisResult.fat || 0) * factor * 10) / 10,
      carbs: Math.round((aiAnalysisResult.carbs || 0) * factor * 10) / 10,
    };
  };

  const addAiResultToDiary = () => {
    if (!aiAnalysisResult) return;
    const scaled = getAdjustedAiMacros();
    const newMeal: MealItem = {
      id: Date.now().toString(),
      date: selectedDate,
      category: aiMealCategory,
      name: aiAnalysisResult.name || 'Страва з фото',
      weight: Math.max(1, aiAdjustedWeight),
      calories: scaled.calories,
      protein: scaled.protein,
      fat: scaled.fat,
      carbs: scaled.carbs,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([newMeal, ...meals]);
    showToast(`✅ "${newMeal.name}" (${newMeal.weight}г) додано до щоденника!`);
    setActiveTab('diary');
    setAiAnalysisResult(null);
    setScanningImage(null);
  };

  // Simple, reliable Barcode / Product Lookup (Local DB + OpenFoodFacts API, NO AI required!)
  const handleBarcodeSearch = async (query: string) => {
    const clean = query.trim();
    if (!clean) return;

    // 1. Check local database first (instant, works offline)
    const lower = clean.toLowerCase();
    const localMatch = PRODUCTS_DB.find(
      (p) => p.barcode === clean || p.name.toLowerCase().includes(lower) || (p.brand && p.brand.toLowerCase().includes(lower))
    );
    if (localMatch) {
      setScannedProduct(localMatch);
      setScannedWeight(localMatch.defaultWeight);
      showToast(`📦 Знайдено: ${localMatch.name}`);
      return;
    }

    // 2. If numeric barcode (8-14 digits), query OpenFoodFacts public database directly from browser
    if (/^\d{8,14}$/.test(clean)) {
      setIsSearchingBarcode(true);
      try {
        const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json`);
        if (resp.ok) {
          const json = await resp.json();
          if (json.status === 1 && json.product) {
            const p = json.product;
            const n = p.nutriments || {};
            const kcal100 = Number(n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)) || 0;
            const foundProduct: ProductItem = {
              barcode: clean,
              name: p.product_name_uk || p.product_name || p.generic_name || `Продукт #${clean}`,
              brand: p.brands || undefined,
              caloriesPer100g: Math.round(kcal100),
              proteinPer100g: Math.round((Number(n.proteins_100g) || 0) * 10) / 10,
              fatPer100g: Math.round((Number(n.fat_100g) || 0) * 10) / 10,
              carbsPer100g: Math.round((Number(n.carbohydrates_100g) || 0) * 10) / 10,
              defaultWeight: 100,
            };
            setScannedProduct(foundProduct);
            setScannedWeight(100);
            showToast(`📦 Знайдено в OpenFoodFacts: ${foundProduct.name}`);
            return;
          }
        }
        showToast("⚠️ Товар з цим штрих-кодом не знайдено. Можете обрати зі списку або додати вручну.");
      } catch {
        showToast("⚠️ Немає зв'язку з базою OpenFoodFacts. Оберіть продукт із локального списку.");
      } finally {
        setIsSearchingBarcode(false);
      }
      return;
    }

    showToast("⚠️ Продукт не знайдено в базі. Спробуйте іншу назву або введіть штрих-код.");
  };

  // Filtered quick-list suggestions (supports products + cooked dishes offline)
  const filteredProducts = PRODUCTS_DB.filter((p) => {
    if (catalogFilter !== 'all' && (p.kind || 'product') !== catalogFilter) return false;
    if (!barcodeQuery.trim()) return true;
    const q = barcodeQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.barcode.includes(barcodeQuery.trim()) ||
      (p.brand && p.brand.toLowerCase().includes(q))
    );
  }).slice(0, barcodeQuery.trim() ? 25 : 10);

  const getScannedMacros = () => {
    if (!scannedProduct) return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    const factor = Math.max(0, scannedWeight) / 100;
    return {
      calories: Math.round(scannedProduct.caloriesPer100g * factor),
      protein: Math.round(scannedProduct.proteinPer100g * factor * 10) / 10,
      fat: Math.round(scannedProduct.fatPer100g * factor * 10) / 10,
      carbs: Math.round(scannedProduct.carbsPer100g * factor * 10) / 10,
    };
  };

  const addScannedToDiary = () => {
    if (!scannedProduct) return;
    const scaled = getScannedMacros();
    const newMeal: MealItem = {
      id: Date.now().toString(),
      date: selectedDate,
      category: scannedCategory,
      name: scannedProduct.brand ? `${scannedProduct.name} (${scannedProduct.brand})` : scannedProduct.name,
      weight: Math.max(1, scannedWeight),
      calories: scaled.calories,
      protein: scaled.protein,
      fat: scaled.fat,
      carbs: scaled.carbs,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([newMeal, ...meals]);
    showToast(`✅ "${scannedProduct.name}" (${newMeal.weight}г) додано!`);
    setActiveTab('diary');
    setScannedProduct(null);
    setBarcodeQuery("");
  };

  const generateMealPlan = async () => {
    setIsGeneratingPlan(true);
    try {
      const data = await postAiEndpoint("/api/meal-planner", {
        calorieTarget: profile.calorieTarget,
        dietType: plannerDiet,
        goal: plannerGoal,
        preferences: "Збалансовані продукти, доступні в Україні"
      });
      setMealPlan(data);
      showToast("🥗 План харчування успішно згенеровано ШІ!");
    } catch (err: any) {
      showToast("❌ " + err.message);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  // Offline rule-based meal plan scaled to user's calorie target (no AI required)
  const generateOfflineMealPlan = () => {
    const target = Math.max(1200, profile.calorieTarget || 2000);
    const scale = target / 2000;
    const isVeg = plannerDiet === "Вегетаріанська";
    const isHighProtein = plannerDiet === "Високобілкова";
    const isMed = plannerDiet === "Середземноморська";

    const templateMeals = isVeg
      ? [
          { type: "Сніданок", title: "Вівсянка на молоці з горіхами та бананом", calories: 480, protein: 16, fat: 15, carbs: 70, recipe: "Зваріть вівсяні пластівці 8 хвилин, додайте нарізаний банан і жменю мигдалю." },
          { type: "Обід", title: "Кіноа з нутом, авокадо та свіжим салатом", calories: 640, protein: 24, fat: 22, carbs: 86, recipe: "Відваріть кіноа, змішайте з вареним нутом, нарізаним авокадо, огірком і оливковою олією." },
          { type: "Вечеря", title: "Сирники запечені зі сметаною та ягодами", calories: 520, protein: 32, fat: 18, carbs: 56, recipe: "Змішайте кисломолочний сир з яйцем і невеликою кількістю борошна, запікайте 20 хв при 180°C." },
          { type: "Перекус", title: "Грецький йогурт з яблуком та насінням чіа", calories: 360, protein: 18, fat: 10, carbs: 48, recipe: "Змішайте йогурт 2% з нарізаним яблуком та чайною ложкою насіння." },
        ]
      : isMed
        ? [
            { type: "Сніданок", title: "Омлет з 2 яєць зі шпинатом, томатами та цільнозерновим хлібом", calories: 470, protein: 26, fat: 22, carbs: 40, recipe: "Підсмажте шпинат з томатами 2 хв, залийте збитими яйцями, подавайте з тостом." },
            { type: "Обід", title: "Запечена скумбрія або лосось з рисом басматі та овочами", calories: 670, protein: 42, fat: 26, carbs: 64, recipe: "Запечіть рибу з лимоном і травами 20 хв, подавайте з відвареним рисом та салатом." },
            { type: "Вечеря", title: "Салат з тунцем, оливками, авокадо та зеленню", calories: 500, protein: 38, fat: 24, carbs: 30, recipe: "Поєднайте тунець у власному соку з міксом салату, авокадо, томатами та лимонним соком." },
            { type: "Перекус", title: "Грецький йогурт з мигдалем та ягодами", calories: 360, protein: 19, fat: 16, carbs: 34, recipe: "Додайте 20 г мигдалю до порції грецького йогурту." },
          ]
        : isHighProtein
          ? [
              { type: "Сніданок", title: "Сир кисломолочний 5% з грецьким йогуртом та ягодами", calories: 460, protein: 42, fat: 12, carbs: 44, recipe: "Змішайте 200 г сиру з йогуртом та жменею ягід або бананом." },
              { type: "Обід", title: "Куряче філе гриль з гречкою та овочевим салатом", calories: 680, protein: 58, fat: 14, carbs: 76, recipe: "Підсмажте замариноване куряче філе без зайвої олії, подавайте з гречкою та свіжими овочами." },
              { type: "Вечеря", title: "Тунець у власному соку з яйцем та зеленим салатом", calories: 500, protein: 48, fat: 16, carbs: 38, recipe: "Змішайте консервований тунець з вареним яйцем, огірком і цільнозерновим тостом." },
              { type: "Перекус", title: "Протеїновий батончик або кефір з бананом", calories: 360, protein: 28, fat: 10, carbs: 38, recipe: "Швидкий перекус для добору денної норми білка." },
            ]
          : [
              { type: "Сніданок", title: "Вівсянка з яйцем пашот або ягодами та горіхами", calories: 480, protein: 18, fat: 14, carbs: 68, recipe: "Запарьте або зваріть вівсяні пластівці, додайте ягоди або горіхи." },
              { type: "Обід", title: "Гречка відварена з курячим філе та овочевим салатом", calories: 670, protein: 48, fat: 15, carbs: 82, recipe: "Відваріть гречку, запечіть або обсмажте куряче філе зі спеціями, додайте салат зі свіжих овочів." },
              { type: "Вечеря", title: "Сир кисломолочний 5% або запечена риба з овочами", calories: 500, protein: 38, fat: 16, carbs: 46, recipe: "Легка білкова вечеря за 2-3 години до сну." },
              { type: "Перекус", title: "Яблуко з грецьким йогуртом та мигдалем", calories: 350, protein: 14, fat: 14, carbs: 42, recipe: "Наріжте яблуко та поєднайте з йогуртом і 15 г горіхів." },
            ];

    const scaledMeals = templateMeals.map((m) => ({
      ...m,
      calories: Math.round(m.calories * scale),
      protein: Math.round(m.protein * scale),
      fat: Math.round(m.fat * scale),
      carbs: Math.round(m.carbs * scale),
    }));

    setMealPlan({
      totalCalories: scaledMeals.reduce((acc, m) => acc + m.calories, 0),
      totalProtein: scaledMeals.reduce((acc, m) => acc + m.protein, 0),
      totalFat: scaledMeals.reduce((acc, m) => acc + m.fat, 0),
      totalCarbs: scaledMeals.reduce((acc, m) => acc + m.carbs, 0),
      meals: scaledMeals,
    });
    showToast("📋 Базовий план раціону (без ШІ) складено під вашу норму!");
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || isChatting) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    const newMsgs = [...chatMessages, { role: 'user' as const, content: userMsg }];
    setChatMessages(newMsgs);
    setIsChatting(true);

    try {
      const data = await postAiEndpoint("/api/coach-chat", {
        messages: newMsgs,
        userContext: { profile, todayCalories: totalConsumedCalories, weight: profile.weight }
      });
      setChatMessages([...newMsgs, { role: 'model', content: data.reply }]);
    } catch (err: any) {
      showToast("❌ " + err.message);
    } finally {
      setIsChatting(false);
    }
  };

  const handleAddManualMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMealName.trim()) return;
    const item: MealItem = {
      id: Date.now().toString(),
      date: selectedDate,
      category: newMealCategory,
      name: newMealName.trim(),
      weight: Math.max(1, Number(newMealWeight)),
      calories: Math.max(0, Number(newMealCalories)),
      protein: Math.max(0, Number(newMealProtein)),
      fat: Math.max(0, Number(newMealFat)),
      carbs: Math.max(0, Number(newMealCarbs)),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([item, ...meals]);
    setShowAddModal(false);
    setNewMealName("");
    showToast("✅ Страву успішно додано!");
  };

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const weightVal = Math.max(20, Number(fd.get('weight') || profile.weight));
    const initialWeightVal = Math.max(20, Number(fd.get('initialWeight') || profile.initialWeight));
    const updatedBase = {
      id: profile.id,
      name: String(fd.get('name') || profile.name).trim() || profile.name,
      age: Math.max(10, Number(fd.get('age') || profile.age)),
      gender: (fd.get('gender') as 'male' | 'female') || profile.gender,
      height: Math.max(100, Number(fd.get('height') || profile.height)),
      initialWeight: initialWeightVal,
      weight: weightVal,
      targetWeight: Math.max(20, Number(fd.get('targetWeight') || profile.targetWeight)),
      activityLevel: (fd.get('activityLevel') as UserProfile['activityLevel']) || profile.activityLevel,
      goal: (fd.get('goal') as UserProfile['goal']) || profile.goal,
    };
    const targets = calculateDailyTargets(updatedBase);
    setProfile({ ...updatedBase, ...targets });
    showToast(`🎯 Профіль "${updatedBase.name}" оновлено: ${targets.calorieTarget} ккал/день`);
  };

  const handleCreateProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const initialW = Math.max(20, Number(fd.get('initialWeight') || 70));
    const targetW = Math.max(20, Number(fd.get('targetWeight') || 65));
    const newBase = {
      id: `user-${Date.now()}`,
      name: String(fd.get('name') || '').trim() || `Користувач ${profiles.length + 1}`,
      age: Math.max(10, Number(fd.get('age') || 25)),
      gender: (fd.get('gender') as 'male' | 'female') || 'male',
      height: Math.max(100, Number(fd.get('height') || 175)),
      initialWeight: initialW,
      weight: initialW,
      targetWeight: targetW,
      activityLevel: (fd.get('activityLevel') as UserProfile['activityLevel']) || 'moderate',
      goal: (fd.get('goal') as UserProfile['goal']) || (targetW < initialW ? 'lose' : targetW > initialW ? 'gain' : 'maintain'),
    };
    const targets = calculateDailyTargets(newBase);
    const created: UserProfile = { ...newBase, ...targets };
    setProfiles((prev) => [...prev, created]);
    setActiveProfileId(created.id);
    setShowNewProfileForm(false);
    e.currentTarget.reset();
    showToast(`✅ Профіль "${created.name}" створено! Норма: ${targets.calorieTarget} ккал/день`);
  };

  const handleDeleteProfile = (id: string) => {
    if (profiles.length <= 1) {
      showToast("⚠️ Має залишатися хоча б один профіль");
      return;
    }
    const remaining = profiles.filter((p) => p.id !== id);
    setProfiles(remaining);
    if (activeProfileId === id && remaining[0]) {
      setActiveProfileId(remaining[0].id);
    }
    showToast("🗑️ Профіль видалено");
  };

  const handleExportHealthData = () => {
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
  };

  const adjustedAi = getAdjustedAiMacros();
  const adjustedScanned = getScannedMacros();

  const renderStaticAiFallbackCard = (mode: 'scanner' | 'planner' | 'coach') => {
    if (!staticAiUnavailable) return null;
    return (
      <div className={`p-4 rounded-2xl border space-y-3 ${darkMode ? "bg-amber-950/30 border-amber-500/40 text-amber-100" : "bg-amber-50 border-amber-300 text-amber-950"}`}>
        <div className="space-y-1">
          <p className="font-bold text-sm">Статичний режим (GitHub Pages): ШІ-сервер недоступний</p>
          <p className={`text-xs leading-relaxed ${darkMode ? "text-amber-200/80" : "text-amber-800"}`}>
            GitHub Pages розміщує сайт без серверної частини, тому розпізнавання по фото та чат із ШІ тут не працюють. Усі інші функції (сканер штрих-кодів, база готових страв, базовий планувальник раціону, щоденник і графіки) працюють автономно без додаткових налаштувань.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === 'scanner' && (
            <button
              type="button"
              onClick={() => {
                barcodeInputRef.current?.focus();
                barcodeInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs transition-all"
            >
              Перейти до бази страв і штрих-кодів (без ШІ)
            </button>
          )}
          {mode === 'planner' && (
            <button
              type="button"
              onClick={generateOfflineMealPlan}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all"
            >
              Скласти базовий план (без ШІ)
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>

      <OfflineIndicator />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-5 right-5 z-50 max-w-sm bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-400/30 backdrop-blur-md"
          >
            <Sparkles className="w-5 h-5 flex-shrink-0 text-emerald-200" />
            <span className="font-medium text-sm">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header */}
      <header className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors ${darkMode ? "bg-slate-900/85 border-slate-800" : "bg-white/85 border-slate-200"}`}>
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
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"}`}
              title="Вкладка користувача, профілі та цілі"
            >
              <User className="w-4 h-4 text-emerald-400" />
              <span className="hidden md:inline">{profile.name} • {profile.calorieTarget} ккал</span>
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-xl border transition-all ${darkMode ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"}`}
              title="Змінити тему"
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${healthSynced ? (darkMode ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200") : (darkMode ? "bg-slate-800 text-slate-300 border-slate-700" : "bg-white text-slate-700 border-slate-200")}`}
              title="Підключення здоров'я"
            >
              <Heart className={`w-4 h-4 ${healthSynced ? "text-rose-500 fill-rose-500" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className={`border-b sticky top-16 z-30 overflow-x-auto scrollbar-none transition-colors ${darkMode ? "bg-slate-900/75 border-slate-800 backdrop-blur-md" : "bg-white/85 border-slate-200 backdrop-blur-md"}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-2 py-2">
          {[
            { id: 'diary', label: 'Щоденник', icon: Utensils },
            { id: 'scanner', label: 'Штрих-код & Фото', icon: Camera },
            { id: 'weight', label: 'Вага & Графіки', icon: Scale },
            { id: 'coach', label: 'ШІ Дієтолог', icon: Bot },
            { id: 'user', label: 'Користувач', icon: User },
            { id: 'support', label: 'Підтримка', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30"
                    : darkMode
                      ? "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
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

        {/* ================= 1. DIARY & HOME WIDGET TAB ================= */}
        {activeTab === 'diary' && (
          <div className="space-y-6 animate-fadeIn">

            {/* Home Screen Compact Quick Widget */}
            <div className={`p-4 sm:p-5 rounded-3xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ${darkMode ? "bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border-emerald-500/20" : "bg-gradient-to-r from-white to-emerald-50 border-emerald-200"}`}>
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Віджет головного екрана</span>
                    <span className="text-xs text-slate-400">• {selectedDate}</span>
                  </div>
                  <p className="text-sm font-semibold mt-0.5">
                    Залишок: <span className={remainingCalories >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>{remainingCalories} ккал</span>
                    <span className="text-slate-400 mx-2">|</span>
                    <span>Б: {totalConsumedProtein}г • Ж: {totalConsumedFat}г • В: {totalConsumedCarbs}г</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setWaterIntake(waterIntake + 250)}
                  className="px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Droplet className="w-3.5 h-3.5 fill-sky-400" /> +250 мл ({waterIntake} мл)
                </button>
                <button
                  onClick={() => setActiveTab('scanner')}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Barcode className="w-3.5 h-3.5" /> Штрих-код
                </button>
                <button
                  onClick={() => setActiveTab('scanner')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Camera className="w-3.5 h-3.5" /> Фото їжі
                </button>
              </div>
            </div>

            {/* Main Calorie Balance Card */}
            <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl relative overflow-hidden ${darkMode ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
                <div className="flex items-center gap-6">
                  <div className="relative w-36 h-36 flex items-center justify-center flex-shrink-0">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="72" cy="72" r="60" stroke={darkMode ? "#334155" : "#e2e8f0"} strokeWidth="12" fill="transparent" />
                      <circle cx="72" cy="72" r="60" stroke={remainingCalories >= 0 ? "#10b981" : "#f43f5e"} strokeWidth="12" strokeDasharray={377} strokeDashoffset={377 - (377 * caloriePercentage) / 100} strokeLinecap="round" fill="transparent" className="transition-all duration-700 ease-out" />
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
                        onClick={() => setActiveTab('user')}
                        className="text-xs text-slate-400 hover:text-emerald-400 underline"
                      >
                        Змінити ціль
                      </button>
                    </div>
                    <h2 className="text-2xl font-bold">Щоденний баланс</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Залишилося: <strong className={remainingCalories >= 0 ? "text-emerald-400" : "text-rose-400"}>{remainingCalories} ккал</strong>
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
                      <div key={idx} className={`p-3.5 sm:p-4 rounded-2xl border ${darkMode ? "bg-slate-800/60 border-slate-700/60" : "bg-slate-50 border-slate-200"} flex flex-col justify-between`}>
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 mb-2">
                          <span className="text-xs font-semibold text-slate-400">{macro.label}</span>
                          <span className="text-xs font-bold">{macro.current}г / {macro.target}г</span>
                        </div>
                        <div className="w-full bg-slate-700/30 h-2 rounded-full overflow-hidden">
                          <div className={`h-full bg-gradient-to-r ${macro.color} rounded-full transition-all duration-500`} style={{ width: `${percent}%` }}></div>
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
                  <span className="text-sm font-semibold text-sky-400">{waterIntake} / {waterGoal} мл</span>
                  <div className="flex gap-1.5 ml-2">
                    <button onClick={() => setWaterIntake(Math.max(0, waterIntake - 250))} className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center">-</button>
                    <button onClick={() => setWaterIntake(waterIntake + 250)} className="px-2.5 py-1 rounded-lg bg-sky-500/25 text-sky-300 hover:bg-sky-500/35 font-bold text-xs flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> 250 мл
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={() => setActiveTab('scanner')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-95">
                    <Camera className="w-4 h-4" /> <span>Камера / Штрих-код</span>
                  </button>
                  <button onClick={() => setShowAddModal(true)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-semibold text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200"}`}>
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
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className={`px-3 py-1.5 rounded-xl border text-sm font-medium ${darkMode ? "bg-slate-900 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { key: 'breakfast', title: '🍳 Сніданок', desc: 'Енергія на весь ранок' },
                  { key: 'lunch', title: '🍲 Обід', desc: 'Основний прийом їжі' },
                  { key: 'dinner', title: '🥗 Вечеря', desc: 'Легкі протеїни та овочі' },
                  { key: 'snack', title: '🍎 Перекус', desc: 'Протягом дня' },
                ].map((section) => {
                  const items = visibleMeals.filter(m => m.category === section.key);
                  const sectionCalories = items.reduce((acc, m) => acc + m.calories, 0);

                  return (
                    <div key={section.key} className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200"} flex flex-col justify-between shadow-lg`}>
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
                            {items.map(item => (
                              <div key={item.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${darkMode ? "bg-slate-800/50 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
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
                                  <button onClick={() => setMeals(meals.filter(m => m.id !== item.id))} className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <button onClick={() => { setNewMealCategory(section.key as any); setShowAddModal(true); }} className={`mt-4 w-full py-2.5 rounded-xl border border-dashed text-xs font-semibold flex items-center justify-center gap-2 transition-all ${darkMode ? "border-slate-700 text-slate-400 hover:text-white hover:border-slate-600 hover:bg-slate-800/40" : "border-slate-300 text-slate-600 hover:bg-slate-100"}`}>
                        <Plus className="w-4 h-4" /> Додати страву
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

        {/* ================= 2. SCANNER TAB (SIMPLE BARCODE + CAMERA PHOTO + WEIGHT ADJUSTMENT) ================= */}
        {activeTab === 'scanner' && (
          <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto">

            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight">Сканер штрих-кодів та Фото-розпізнавання</h2>
              <p className="text-slate-400 text-sm max-w-2xl mx-auto">
                Швидкий пошук за штрих-кодом або назвою (працює без ШІ), а також розпізнавання страв по фото з точним корегуванням ваги.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

              {/* LEFT: Simple Working Barcode & Dish Lookup (NO AI required) */}
              <div className={`p-6 rounded-3xl border shadow-xl space-y-5 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
                      <Barcode className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">Штрих-код і база страв</h3>
                      <p className="text-xs text-slate-400">Готові страви + OpenFoodFacts (без ШІ)</p>
                    </div>
                  </div>

                  <button
                    onClick={() => startCamera('barcode')}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
                  >
                    <Camera className="w-4 h-4" /> Камера
                  </button>
                </div>

                {/* Barcode / Name Search Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleBarcodeSearch(barcodeQuery);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      ref={barcodeInputRef}
                      type="text"
                      placeholder="Штрих-код (EAN) або назва страви / продукту..."
                      value={barcodeQuery}
                      onChange={(e) => setBarcodeQuery(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSearchingBarcode || !barcodeQuery.trim()}
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm disabled:opacity-50"
                  >
                    {isSearchingBarcode ? "..." : "Знайти"}
                  </button>
                </form>

                {/* Scanned / Selected Product with Weight Adjuster */}
                {scannedProduct && (
                  <div className={`p-5 rounded-2xl border space-y-4 ${darkMode ? "bg-teal-950/30 border-teal-500/40" : "bg-teal-50 border-teal-300"}`}>
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <span className="text-xs font-bold text-teal-400">
                          {scannedProduct.kind === 'dish' || scannedProduct.barcode.startsWith('dish-')
                            ? 'Готова страва (офлайн база)'
                            : `Штрих-код: ${scannedProduct.barcode}`}
                        </span>
                        <h4 className="font-bold text-lg mt-0.5">{scannedProduct.name}</h4>
                        {scannedProduct.brand && <span className="text-xs text-slate-400">{scannedProduct.brand}</span>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="font-black text-teal-400 text-2xl">{adjustedScanned.calories}</span>
                        <span className="text-xs text-slate-400 block">ккал</span>
                      </div>
                    </div>

                    {/* Weight Adjustment Controls */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-300">Корегувати вагу (г):</label>
                        <span className="text-xs text-slate-400">На 100г: {scannedProduct.caloriesPer100g} ккал</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setScannedWeight(Math.max(10, scannedWeight - 50))}
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                        >
                          -50
                        </button>
                        <button
                          type="button"
                          onClick={() => setScannedWeight(Math.max(1, scannedWeight - 10))}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={scannedWeight}
                          onChange={(e) => setScannedWeight(Math.max(1, Number(e.target.value) || 0))}
                          className={`w-24 text-center py-2 rounded-xl border font-bold text-base ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"}`}
                        />
                        <button
                          type="button"
                          onClick={() => setScannedWeight(scannedWeight + 10)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setScannedWeight(scannedWeight + 50)}
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                        >
                          +50
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[50, 100, 150, 200, 250].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setScannedWeight(preset)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                              scannedWeight === preset
                                ? "bg-teal-600 text-white"
                                : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
                            }`}
                          >
                            {preset} г
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-blue-300">Білки: {adjustedScanned.protein}г</div>
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-amber-300">Жири: {adjustedScanned.fat}г</div>
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-emerald-300">Вугл: {adjustedScanned.carbs}г</div>
                    </div>

                    <div className="flex gap-2">
                      <select
                        value={scannedCategory}
                        onChange={(e) => setScannedCategory(e.target.value as MealItem['category'])}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"}`}
                      >
                        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>{label}</option>
                        ))}
                      </select>
                      <button
                        onClick={addScannedToDiary}
                        className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-sm shadow-lg shadow-teal-600/30"
                      >
                        Додати {scannedWeight} г в щоденник
                      </button>
                    </div>
                  </div>
                )}

                {/* Product & Dish quick list */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-400">
                      {barcodeQuery.trim() ? 'Знайдено в базі:' : 'Оберіть готову страву або продукт:'}
                    </span>
                    <div className="flex gap-1">
                      {[
                        { id: 'all', label: 'Усі' },
                        { id: 'dish', label: 'Страви' },
                        { id: 'product', label: 'Продукти' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setCatalogFilter(f.id as 'all' | 'dish' | 'product')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            catalogFilter === f.id
                              ? "bg-teal-600 text-white"
                              : darkMode
                                ? "bg-slate-800 text-slate-400 hover:text-white"
                                : "bg-slate-100 text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {filteredProducts.map((prod) => (
                      <button
                        key={prod.barcode}
                        onClick={() => {
                          setBarcodeQuery(prod.kind === 'dish' ? prod.name : prod.barcode);
                          setScannedProduct(prod);
                          setScannedWeight(prod.defaultWeight);
                        }}
                        className={`w-full p-2.5 rounded-xl border text-left flex justify-between items-center text-xs transition-all ${darkMode ? "bg-slate-800/50 border-slate-700 hover:border-teal-500" : "bg-slate-50 border-slate-200 hover:border-teal-500"}`}
                      >
                        <div>
                          <span className="font-semibold block">{prod.name}</span>
                          <span className="text-[11px] text-slate-400">
                            {prod.kind === 'dish' ? 'Готова страва' : prod.barcode} • {prod.brand}
                          </span>
                        </div>
                        <span className="text-teal-400 font-bold whitespace-nowrap ml-2">{prod.caloriesPer100g} ккал / 100г</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT: AI Camera & Photo Food Recognition */}
              <div className={`p-6 rounded-3xl border shadow-xl space-y-5 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Camera className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">AI Фото-сканер страв</h3>
                      <p className="text-xs text-slate-400">Розпізнавання по фото або текстовому опису</p>
                    </div>
                  </div>
                </div>

                {/* Two reliable camera options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => startCamera('food')}
                    className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25"
                  >
                    <Camera className="w-5 h-5" />
                    <span>Live-камера</span>
                  </button>

                  <label className={`p-4 rounded-2xl border-2 border-dashed flex items-center justify-center gap-2 cursor-pointer font-bold text-sm transition-all ${darkMode ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20" : "border-emerald-400 bg-emerald-50 text-emerald-700"}`}>
                    <Camera className="w-5 h-5" />
                    <span>Фото з телефону</span>
                    <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>

                {/* Gallery Upload */}
                <label className={`border border-dashed rounded-2xl p-4 flex items-center justify-center gap-3 cursor-pointer transition-all ${darkMode ? "border-slate-700 hover:border-emerald-500 bg-slate-800/30" : "border-slate-300 hover:border-emerald-500 bg-slate-50"}`}>
                  <span className="text-xs font-semibold text-slate-300">📁 Або обрати існуюче фото з галереї / файлу</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                {scanningImage && (
                  <div className="relative rounded-2xl overflow-hidden aspect-video border border-slate-700">
                    <img src={scanningImage} alt="Фото страви" className="w-full h-full object-cover" />
                    <button
                      onClick={() => { setScanningImage(null); setAiAnalysisResult(null); }}
                      className="absolute top-2 right-2 p-2 rounded-xl bg-slate-900/80 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Text description */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-400">Або опишіть страву текстом для ШІ:</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Наприклад: тарілка борщу з куркою 350г..."
                      value={foodDescription}
                      onChange={(e) => setFoodDescription(e.target.value)}
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                    />
                    <button
                      onClick={() => analyzeFoodWithAI(undefined, foodDescription)}
                      disabled={isAnalyzing || !foodDescription.trim()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm disabled:opacity-50"
                    >
                      Аналіз
                    </button>
                  </div>
                </div>

                {isAnalyzing && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center text-emerald-400 flex items-center justify-center gap-3">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span className="font-medium text-sm">ШІ аналізує харчову цінність страви...</span>
                  </div>
                )}

                {renderStaticAiFallbackCard('scanner')}

                {/* AI Analysis Result with Weight Adjustment */}
                {aiAnalysisResult && (
                  <div className={`p-5 rounded-2xl border space-y-4 ${darkMode ? "bg-emerald-950/30 border-emerald-500/40" : "bg-emerald-50 border-emerald-300"}`}>
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> Розпізнано ШІ
                        </span>
                        <h4 className="font-bold text-lg mt-0.5">{aiAnalysisResult.name}</h4>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-emerald-400 text-2xl">{adjustedAi.calories}</span>
                        <span className="text-xs text-slate-400 block">ккал</span>
                      </div>
                    </div>

                    {/* Weight Adjuster for AI photo result */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-300">Корегувати вагу порції (г):</label>
                        <span className="text-xs text-slate-400">Оцінка фото: {aiAnalysisResult.weightGrams}г</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setAiAdjustedWeight(Math.max(10, aiAdjustedWeight - 50))} className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">-50</button>
                        <button type="button" onClick={() => setAiAdjustedWeight(Math.max(1, aiAdjustedWeight - 10))} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"><Minus className="w-4 h-4" /></button>
                        <input
                          type="number"
                          min={1}
                          value={aiAdjustedWeight}
                          onChange={(e) => setAiAdjustedWeight(Math.max(1, Number(e.target.value) || 0))}
                          className={`w-24 text-center py-2 rounded-xl border font-bold text-base ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"}`}
                        />
                        <button type="button" onClick={() => setAiAdjustedWeight(aiAdjustedWeight + 10)} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"><Plus className="w-4 h-4" /></button>
                        <button type="button" onClick={() => setAiAdjustedWeight(aiAdjustedWeight + 50)} className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold">+50</button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-blue-300">Білки: {adjustedAi.protein}г</div>
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-amber-300">Жири: {adjustedAi.fat}г</div>
                      <div className="p-2.5 rounded-xl bg-slate-800/60 text-emerald-300">Вугл: {adjustedAi.carbs}г</div>
                    </div>

                    {aiAnalysisResult.advice && (
                      <p className="text-xs text-emerald-300 bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20">
                        {aiAnalysisResult.advice}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <select
                        value={aiMealCategory}
                        onChange={(e) => setAiMealCategory(e.target.value as MealItem['category'])}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"}`}
                      >
                        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>{label}</option>
                        ))}
                      </select>
                      <button
                        onClick={addAiResultToDiary}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/30"
                      >
                        Додати {aiAdjustedWeight} г в щоденник
                      </button>
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* (План раціону перенесено у вкладку Користувач) */}

        {/* ================= 4. WEIGHT & PROGRESS CHARTS TAB ================= */}
        {activeTab === 'weight' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">Вага та Графіки прогресу</h2>
                <p className="text-slate-400 text-sm mt-1">Динаміка ваги та виконання тижневої норми калорій.</p>
              </div>

              <div className="flex items-center gap-3">
                <div className={`px-4 py-2 rounded-2xl border text-sm font-semibold ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                  Поточна: <strong className="text-emerald-400">{profile.weight} кг</strong>
                </div>
                <div className={`px-4 py-2 rounded-2xl border text-sm font-semibold ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                  Ціль: <strong className="text-teal-400">{profile.targetWeight} кг</strong>
                </div>
              </div>
            </div>

            {/* Weight Chart Card */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Графік динаміки ваги (кг)</h3>
                <span className="text-xs font-semibold text-emerald-400">
                  До цілі: {(profile.weight - profile.targetWeight).toFixed(1)} кг
                </span>
              </div>
              <WeightProgressChart entries={weightHistory} targetWeight={profile.targetWeight} darkMode={darkMode} />
            </div>

            {/* Weekly Calories Chart Card */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg">Споживання калорій за останні 7 днів</h3>
              <WeeklyCaloriesChart days={weeklyDays} target={effectiveCalorieTarget} darkMode={darkMode} />
            </div>

            {/* Log Weight Form */}
            <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg mb-4">Записати поточну вагу</h3>
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const newW = Number(formData.get('weight'));
                if (!newW || newW <= 0) return;
                const todayStr = getTodayISO();
                const updated = [...weightHistory.filter(w => w.date !== todayStr), { date: todayStr, weight: newW }];
                setWeightHistory(updated.sort((a, b) => a.date.localeCompare(b.date)));
                setProfile({ ...profile, weight: newW });
                showToast("✅ Вагу успішно записано!");
              }} className="flex gap-4">
                <input type="number" step="0.1" name="weight" defaultValue={profile.weight} className={`flex-1 px-4 py-3 rounded-2xl border font-bold text-lg ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                <button type="submit" className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg">Записати</button>
              </form>
            </div>

            {/* History list */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg">Історія зважувань</h3>
              <div className="space-y-3">
                {[...weightHistory].reverse().map((entry, idx, arr) => {
                  const prev = arr[idx + 1];
                  const diff = prev ? (entry.weight - prev.weight).toFixed(1) : '0.0';
                  return (
                    <div key={entry.date} className={`p-4 rounded-2xl border flex items-center justify-between ${darkMode ? "bg-slate-800/50 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">⚖️</div>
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
                          onClick={() => setWeightHistory(weightHistory.filter((w) => w.date !== entry.date))}
                          className="p-1.5 text-slate-500 hover:text-rose-400"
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
        )}

        {/* ================= 5. AI COACH TAB ================= */}
        {activeTab === 'coach' && (
          <div className="space-y-6 max-w-4xl mx-auto h-[75vh] flex flex-col animate-fadeIn">
            <div className="text-center space-y-1">
              <h2 className="text-3xl font-extrabold tracking-tight">ШІ Дієтолог та Тренер</h2>
              <p className="text-slate-400 text-sm">Персоналізовані поради щодо харчування, БЖВ та схуднення.</p>
            </div>

            <div className={`flex-1 rounded-3xl border shadow-xl flex flex-col overflow-hidden ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-800/30">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white font-bold">🤖</div>
                <div>
                  <h3 className="font-bold text-sm">NutriAI Coach</h3>
                  <p className="text-xs text-emerald-400">Готовий допомогти</p>
                </div>
              </div>

              {staticAiUnavailable && (
                <div className="p-4 pb-0">
                  {renderStaticAiFallbackCard('coach')}
                </div>
              )}

              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user' ? 'bg-emerald-600 text-white rounded-br-none shadow-lg' : darkMode ? 'bg-slate-800 text-slate-100 rounded-bl-none border border-slate-700' : 'bg-slate-100 text-slate-800 rounded-bl-none'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {isChatting && (
                  <div className="flex justify-start">
                    <div className={`p-4 rounded-2xl text-sm flex items-center gap-2 ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                      <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                      <span>Дієтолог друкує відповідь...</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-800 bg-slate-800/20 flex gap-3">
                <input
                  type="text"
                  placeholder="Запитайте про калорії, вечерю чи тренування..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
                  className={`flex-1 px-4 py-3 rounded-2xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                />
                <button onClick={sendChatMessage} disabled={isChatting || !chatInput.trim()} className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg disabled:opacity-50">
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= 5. USER TAB (PROFILES + HEALTH SYNC + MEAL PLANNER) ================= */}
        {activeTab === 'user' && (
          <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">Кабінет користувача</h2>
                <p className="text-slate-400 text-sm mt-1">Керуйте профілями, параметрами ваги, інтеграцією зі здоров&apos;ям та планом раціону.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProfileForm(!showNewProfileForm)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25"
              >
                <UserPlus className="w-4 h-4" />
                <span>{showNewProfileForm ? "Сховати форму" : "Новий профіль"}</span>
              </button>
            </div>

            {/* 1. Saved Profiles Switcher */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-5 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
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
                      onClick={() => setActiveProfileId(p.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? darkMode
                            ? "bg-emerald-950/35 border-emerald-500 shadow-lg shadow-emerald-500/10"
                            : "bg-emerald-50 border-emerald-500 shadow-md"
                          : darkMode
                            ? "bg-slate-800/40 border-slate-700/70 hover:border-slate-600"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${isCurrent ? "bg-emerald-500 text-white" : "bg-slate-700 text-slate-300"}`}>
                            {p.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{p.name}</p>
                            <p className="text-xs text-slate-400">{p.age} р. • {p.height} см</p>
                          </div>
                        </div>
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProfile(p.id);
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                            title="Видалити профіль"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold text-center">
                        <div className={`p-1.5 rounded-lg ${darkMode ? "bg-slate-800/80" : "bg-white"}`}>
                          <span className="text-slate-400 block">Старт</span>
                          <span>{p.initialWeight} кг</span>
                        </div>
                        <div className={`p-1.5 rounded-lg ${darkMode ? "bg-slate-800/80" : "bg-white"}`}>
                          <span className="text-slate-400 block">Зараз</span>
                          <span className="text-emerald-400">{p.weight} кг</span>
                        </div>
                        <div className={`p-1.5 rounded-lg ${darkMode ? "bg-slate-800/80" : "bg-white"}`}>
                          <span className="text-slate-400 block">Ціль</span>
                          <span className="text-teal-400">{p.targetWeight} кг</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-700/40">
                        <span className="font-bold text-emerald-400">{p.calorieTarget} ккал/день</span>
                        <span className="text-slate-400">{isCurrent ? "Активний" : "Обрати"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Create New Profile Form */}
              {showNewProfileForm && (
                <form onSubmit={handleCreateProfile} className={`p-5 rounded-2xl border space-y-4 ${darkMode ? "bg-slate-800/50 border-emerald-500/40" : "bg-emerald-50/50 border-emerald-300"}`}>
                  <h4 className="font-bold text-base flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-400" />
                    <span>Створити новий профіль</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Ім&apos;я профілю</label>
                      <input name="name" required placeholder="Наприклад: Марія" className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Вік (років)</label>
                      <input type="number" name="age" min={10} max={110} defaultValue={25} required className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Стать</label>
                      <select name="gender" defaultValue="female" className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                        <option value="female">Жіноча</option>
                        <option value="male">Чоловіча</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Зріст (см)</label>
                      <input type="number" name="height" min={100} max={230} defaultValue={170} required className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Початкова вага (кг)</label>
                      <input type="number" step="0.1" name="initialWeight" min={25} max={300} defaultValue={68} required className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Ціль ваги (кг)</label>
                      <input type="number" step="0.1" name="targetWeight" min={25} max={300} defaultValue={62} required className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Мета</label>
                      <select name="goal" defaultValue="lose" className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                        <option value="lose">Схуднення</option>
                        <option value="maintain">Підтримка ваги</option>
                        <option value="gain">Набір маси</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 mb-1 block">Рівень активності</label>
                      <select name="activityLevel" defaultValue="moderate" className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                        <option value="sedentary">Сидячий спосіб життя</option>
                        <option value="light">Легка активність (1-3 трен./тиждень)</option>
                        <option value="moderate">Помірна активність (3-5 трен./тиждень)</option>
                        <option value="active">Висока активність (щоденні трен.)</option>
                        <option value="very_active">Дуже висока активність / спорт</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowNewProfileForm(false)} className="px-4 py-2 rounded-xl border border-slate-600 text-xs font-semibold">
                      Скасувати
                    </button>
                    <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">
                      Створити профіль
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 2. Edit Active Profile Details */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-5 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <Settings className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Параметри активного профілю: {profile.name}</h3>
                    <p className="text-xs text-slate-400">
                      Денна норма: <strong className="text-emerald-400">{profile.calorieTarget} ккал</strong> • Б: {profile.proteinTarget}г • Ж: {profile.fatTarget}г • В: {profile.carbsTarget}г
                    </p>
                  </div>
                </div>
              </div>

              <form key={profile.id} onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Ім&apos;я</label>
                    <input name="name" defaultValue={profile.name} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Вік (років)</label>
                    <input type="number" name="age" min={10} max={110} defaultValue={profile.age} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Стать</label>
                    <select name="gender" defaultValue={profile.gender} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`}>
                      <option value="male">Чоловіча</option>
                      <option value="female">Жіноча</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Зріст (см)</label>
                    <input type="number" name="height" min={100} max={230} defaultValue={profile.height} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Початкова вага (кг)</label>
                    <input type="number" step="0.1" name="initialWeight" min={25} max={300} defaultValue={profile.initialWeight} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Поточна вага (кг)</label>
                    <input type="number" step="0.1" name="weight" min={25} max={300} defaultValue={profile.weight} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Ціль ваги (кг)</label>
                    <input type="number" step="0.1" name="targetWeight" min={25} max={300} defaultValue={profile.targetWeight} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Мета</label>
                    <select name="goal" defaultValue={profile.goal} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`}>
                      <option value="lose">Схуднення</option>
                      <option value="maintain">Підтримка ваги</option>
                      <option value="gain">Набір маси</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 mb-1 block">Рівень активності</label>
                    <select name="activityLevel" defaultValue={profile.activityLevel} className={`w-full px-3.5 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200"}`}>
                      <option value="sedentary">Сидячий спосіб життя</option>
                      <option value="light">Легка активність (1-3 тренування/тиждень)</option>
                      <option value="moderate">Помірна активність (3-5 тренувань/тиждень)</option>
                      <option value="active">Висока активність (щоденні тренування)</option>
                      <option value="very_active">Дуже висока активність / спорт</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button type="submit" className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg">
                    Зберегти та перерахувати норму
                  </button>
                </div>
              </form>
            </div>

            {/* 3. Health Apps Sync (Moved from Health tab) */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-6 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center font-bold text-xl">❤️</div>
                  <div>
                    <h3 className="font-extrabold text-lg">Підключення здоров&apos;я (Apple Health &amp; Google Fit)</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Статус: {healthSynced ? 'Активна синхронізація' : 'Не підключено'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setHealthSynced(!healthSynced);
                    showToast(healthSynced ? "🔌 Синхронізацію вимкнено" : "🚀 Інтеграцію з трекерами здоров'я ввімкнено!");
                  }}
                  className={`px-5 py-2.5 rounded-2xl font-bold text-sm transition-all shadow-lg ${healthSynced ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-emerald-600 hover:bg-emerald-500 text-white"}`}
                >
                  {healthSynced ? "Відключити" : "Підключити"}
                </button>
              </div>

              {healthSynced && (
                <div className="space-y-4 pt-4 border-t border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                      <label className="text-xs text-slate-400 font-semibold block mb-1">Кроки сьогодні</label>
                      <input
                        type="number"
                        value={syncedSteps}
                        onChange={(e) => setSyncedSteps(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-transparent text-2xl font-extrabold text-emerald-400 outline-none"
                      />
                    </div>
                    <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                      <label className="text-xs text-slate-400 font-semibold block mb-1">Активні калорії (ккал)</label>
                      <input
                        type="number"
                        value={syncedActiveCalories}
                        onChange={(e) => setSyncedActiveCalories(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-transparent text-2xl font-extrabold text-amber-400 outline-none"
                      />
                    </div>
                    <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-xs text-slate-400 font-semibold block mb-1">Сон</span>
                      <span className="text-2xl font-extrabold text-blue-400">7.5 год</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                    <input
                      type="checkbox"
                      checked={addActiveToGoal}
                      onChange={(e) => setAddActiveToGoal(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span className="text-sm font-medium">Додавати спалені активні калорії до денної норми харчування</span>
                  </label>
                </div>
              )}

              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-400">Експортуйте історію харчування та ваги для резервної копії або передачі у додатки здоров&apos;я.</p>
                <button
                  onClick={handleExportHealthData}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Експортувати JSON
                </button>
              </div>
            </div>

            {/* 4. Meal Planner (Moved from Planner tab) */}
            <div className={`p-6 rounded-3xl border shadow-xl space-y-6 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h3 className="text-2xl font-extrabold tracking-tight">План раціону</h3>
                  <p className="text-slate-400 text-sm mt-1">Меню з рецептами під норму активного профілю ({profile.calorieTarget} ккал).</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select value={plannerGoal} onChange={(e) => setPlannerGoal(e.target.value)} className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"}`}>
                    <option value="Схуднення та рельєф">Схуднення та рельєф</option>
                    <option value="Набір м'язової маси">Набір м&apos;язової маси</option>
                    <option value="Здорове збалансоване харчування">Здорове харчування</option>
                  </select>
                  <select value={plannerDiet} onChange={(e) => setPlannerDiet(e.target.value)} className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"}`}>
                    <option value="Збалансована">Збалансована</option>
                    <option value="Високобілкова">Високобілкова</option>
                    <option value="Середземноморська">Середземноморська</option>
                    <option value="Вегетаріанська">Вегетаріанська</option>
                  </select>

                  <button onClick={generateMealPlan} disabled={isGeneratingPlan} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/30 disabled:opacity-50">
                    {isGeneratingPlan ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{mealPlan ? "Оновити (ШІ)" : "Створити (ШІ)"}</span>
                  </button>
                  <button onClick={generateOfflineMealPlan} className={`flex items-center gap-1.5 px-4 py-2 rounded-xl border font-bold text-xs transition-all ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200"}`}>
                    <Calendar className="w-3.5 h-3.5 text-teal-400" />
                    <span>Базовий план (без ШІ)</span>
                  </button>
                </div>
              </div>

              {renderStaticAiFallbackCard('planner')}

              {isGeneratingPlan && (
                <div className="p-10 rounded-2xl border bg-emerald-500/5 border-emerald-500/20 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
                  <h4 className="font-bold text-base">ШІ створює ваше меню...</h4>
                </div>
              )}

              {mealPlan && !isGeneratingPlan && (
                <div className="space-y-5">
                  <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <div>
                      <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Денна ціль плану</span>
                      <h4 className="text-lg font-extrabold">{mealPlan.totalCalories} ккал</h4>
                    </div>
                    <div className="flex gap-5 text-xs font-semibold">
                      <div>Білки: <span className="text-blue-400">{mealPlan.totalProtein}г</span></div>
                      <div>Жири: <span className="text-amber-400">{mealPlan.totalFat}г</span></div>
                      <div>Вуглеводи: <span className="text-emerald-400">{mealPlan.totalCarbs}г</span></div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {mealPlan.meals.map((meal, idx) => (
                      <div key={idx} className={`p-5 rounded-2xl border flex flex-col justify-between ${darkMode ? "bg-slate-800/40 border-slate-700/70" : "bg-slate-50 border-slate-200"}`}>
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
                          <p className={`text-xs p-3 rounded-xl border leading-relaxed ${darkMode ? "text-slate-300 bg-slate-900/50 border-slate-700/50" : "text-slate-700 bg-white border-slate-200"}`}>
                            <strong>Рецепт:</strong> {meal.recipe}
                          </p>
                        </div>

                        <button onClick={() => {
                          const item: MealItem = {
                            id: Date.now().toString() + idx,
                            date: selectedDate,
                            category: idx === 0 ? 'breakfast' : idx === 1 ? 'lunch' : idx === 2 ? 'dinner' : 'snack',
                            name: meal.title,
                            weight: 300,
                            calories: meal.calories,
                            protein: meal.protein,
                            fat: meal.fat,
                            carbs: meal.carbs,
                            time: '12:00'
                          };
                          setMeals([item, ...meals]);
                          showToast(`✅ Страву "${meal.title}" додано до щоденника!`);
                        }} className="mt-4 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5">
                          <Plus className="w-3.5 h-3.5" /> Додати до щоденника
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!mealPlan && !isGeneratingPlan && (
                <div className={`p-8 rounded-2xl border text-center space-y-3 ${darkMode ? "bg-slate-800/30 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                  <Calendar className="w-10 h-10 text-emerald-500 mx-auto" />
                  <h4 className="text-base font-bold">Створіть свій персональний план</h4>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button onClick={generateMealPlan} className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/30">
                      Згенерувати план (ШІ)
                    </button>
                    <button onClick={generateOfflineMealPlan} className={`px-5 py-2.5 rounded-xl border font-bold text-xs ${darkMode ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-800 hover:bg-slate-100"}`}>
                      Базовий план (без ШІ)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= 7. SUPPORT TAB ================= */}
        {activeTab === 'support' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight">Підтримка користувачів</h2>
              <p className="text-slate-400 text-sm">Відповіді на часті питання та звернення до служби підтримки.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <h3 className="font-bold text-lg">Часті запитання (FAQ)</h3>
                {[
                  { q: "Як встановити додаток на телефон (PWA)?", a: "Натисніть кнопку 'Встановити' або 'Додаток (PWA)' у верхній панелі. На Android Chrome оберіть 'Встановити додаток', а на iPhone Safari — 'Поділитися' → 'На початковий екран'." },
                  { q: "Як працює сканер штрих-кодів без інтернету?", a: "Базові продукти знаходяться в офлайн-базі миттєво, а при наявності інтернету додатково підтягуються дані з міжнародної бази OpenFoodFacts. Вагу порції можна змінити перед додаванням." },
                  { q: "Як розраховується норма калорій і БЖВ?", a: "Використовується наукова формула Міффліна–Сан-Жеора з урахуванням статі, віку, зросту, поточної ваги, рівня активності та вашої мети." },
                ].map((faq, i) => (
                  <div key={i} className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                    <h4 className="font-bold text-sm mb-1">{faq.q}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{faq.a}</p>
                  </div>
                ))}
              </div>

              <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <h3 className="font-bold text-lg">Написати в підтримку</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newSubject.trim() || !newMessage.trim()) return;
                    setSupportTickets([
                      {
                        id: Date.now().toString(),
                        subject: newSubject.trim(),
                        message: newMessage.trim(),
                        status: 'Надіслано',
                        date: getTodayISO(),
                      },
                      ...supportTickets,
                    ]);
                    setNewSubject("");
                    setNewMessage("");
                    showToast("✅ Звернення збережено!");
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    placeholder="Тема запиту"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                  />
                  <textarea
                    rows={3}
                    placeholder="Опишіть ваше питання..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm">
                    Надіслати звернення
                  </button>
                </form>

                <div className="pt-2 space-y-2">
                  <span className="text-xs font-semibold text-slate-400">Ваші звернення:</span>
                  {supportTickets.map((t) => (
                    <div key={t.id} className={`p-3 rounded-xl border text-xs flex justify-between items-center ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                      <div>
                        <p className="font-bold">{t.subject}</p>
                        <p className="text-slate-400">{t.date}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Live Camera Viewfinder Modal */}
      {showLiveCamera && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-lg flex justify-between items-center mb-4 text-white">
            <h3 className="font-bold text-lg">
              {cameraMode === 'food' ? '📷 Зйомка страви камерою' : '📦 Сканування штрих-коду'}
            </h3>
            <button onClick={stopCamera} className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="relative w-full max-w-lg aspect-[3/4] rounded-3xl overflow-hidden border-2 border-emerald-500 bg-black shadow-2xl">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            {cameraMode === 'barcode' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4">
                <div className="w-3/4 h-32 border-2 border-dashed border-teal-400 rounded-2xl flex items-center justify-center">
                  <span className="bg-slate-900/85 text-teal-300 px-3 py-1.5 rounded-lg text-xs font-bold text-center">
                    {barcodeDetectorSupported
                      ? 'Наведіть на штрих-код (автосканування)'
                      : 'Наведіть на штрих-код і натисніть знімок'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-4">
            <button
              onClick={capturePhoto}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-base shadow-lg shadow-emerald-500/40 flex items-center gap-2"
            >
              <Camera className="w-6 h-6" /> Зробити знімок
            </button>
            <button onClick={stopCamera} className="px-6 py-4 rounded-2xl bg-slate-800 text-slate-300 font-bold text-sm hover:bg-slate-700">
              Скасувати
            </button>
          </div>
        </div>
      )}

      {/* Редагування профілю тепер у вкладці Користувач */}

      {/* Manual Add Meal Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className={`w-full max-w-lg p-6 sm:p-8 rounded-3xl border shadow-2xl ${darkMode ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">Додати страву до щоденника</h3>
              <button onClick={() => setShowAddModal(false)} className="p-2 text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAddManualMeal} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Прийом їжі</label>
                <select value={newMealCategory} onChange={(e) => setNewMealCategory(e.target.value as any)} className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}>
                  <option value="breakfast">Сніданок</option>
                  <option value="lunch">Обід</option>
                  <option value="dinner">Вечеря</option>
                  <option value="snack">Перекус</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Назва страви / продукту</label>
                <input type="text" required placeholder="Наприклад: Омега-3 салат" value={newMealName} onChange={(e) => setNewMealName(e.target.value)} className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Вага (г)</label>
                  <input type="number" value={newMealWeight} onChange={(e) => setNewMealWeight(Number(e.target.value))} className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Калорії (ккал)</label>
                  <input type="number" value={newMealCalories} onChange={(e) => setNewMealCalories(Number(e.target.value))} className={`w-full px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Білки (г)</label>
                  <input type="number" value={newMealProtein} onChange={(e) => setNewMealProtein(Number(e.target.value))} className={`w-full px-3 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Жири (г)</label>
                  <input type="number" value={newMealFat} onChange={(e) => setNewMealFat(Number(e.target.value))} className={`w-full px-3 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Вуглеводи (г)</label>
                  <input type="number" value={newMealCarbs} onChange={(e) => setNewMealCarbs(Number(e.target.value))} className={`w-full px-3 py-2 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 font-semibold text-sm">Скасувати</button>
                <button type="submit" className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg">Додати страву</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
}
