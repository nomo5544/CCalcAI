/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Flame, Utensils, Camera, Barcode, Calendar, Scale, Bot, Settings, 
  HelpCircle, Plus, Trash2, RefreshCw, CheckCircle2, ChevronRight, 
  Droplet, Activity, Heart, Award, Sparkles, AlertCircle, Send, 
  Search, ShieldCheck, Smartphone, Download, User, ArrowUpRight,
  TrendingUp, Apple, Zap, FileText, Check, Video, X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface MealItem {
  id: string;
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
  name: string;
  age: number;
  gender: 'male' | 'female';
  height: number;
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

const SAMPLE_BARCODE_PRODUCTS = [
  { barcode: "4820001234567", name: "Молоко ультрапастеризоване 2.5%", weight: 250, calories: 130, protein: 7.2, fat: 6.2, carbs: 11.5 },
  { barcode: "4820007654321", name: "Вівсяні пластівці Classic", weight: 100, calories: 366, protein: 12.0, fat: 7.0, carbs: 60.0 },
  { barcode: "4820009876543", name: "Куряче філе відварене", weight: 150, calories: 247, protein: 45.0, fat: 5.4, carbs: 0.0 },
  { barcode: "4820005554433", name: "Протеїновий батончик Chocolate Brownie", weight: 60, calories: 210, protein: 20.0, fat: 6.5, carbs: 18.0 },
  { barcode: "4820003332211", name: "Грецький йогурт 2%", weight: 200, calories: 130, protein: 11.0, fat: 4.0, carbs: 12.0 },
];

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState<'diary' | 'scanner' | 'planner' | 'weight' | 'coach' | 'health' | 'support'>('scanner');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('nutriai_profile');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: "Олег",
      age: 28,
      gender: "male",
      height: 180,
      weight: 78,
      targetWeight: 74,
      activityLevel: "moderate",
      goal: "lose",
      calorieTarget: 2200,
      proteinTarget: 150,
      fatTarget: 70,
      carbsTarget: 220,
    };
  });

  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [meals, setMeals] = useState<MealItem[]>(() => {
    try {
      const saved = localStorage.getItem('nutriai_meals');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: '1', category: 'breakfast', name: 'Вівсянка з ягодами та горіхами', weight: 250, calories: 340, protein: 12, fat: 9, carbs: 52, time: '08:30' },
      { id: '2', category: 'lunch', name: 'Куряче філе з бурим рисом та салатом', weight: 350, calories: 520, protein: 44, fat: 12, carbs: 58, time: '13:45' }
    ];
  });

  const [waterIntake, setWaterIntake] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('nutriai_water_' + new Date().toISOString().split('T')[0]);
      return saved ? Number(saved) : 1500;
    } catch {
      return 1500;
    }
  });
  const waterGoal = 2500;

  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>(() => {
    try {
      const saved = localStorage.getItem('nutriai_weight_history');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { date: '2026-12-01', weight: 79.5 },
      { date: '2026-12-05', weight: 79.0 },
      { date: '2026-12-09', weight: 78.5 },
      { date: '2026-12-13', weight: 78.0 },
    ];
  });

  const [healthSynced, setHealthSynced] = useState<boolean>(() => {
    return localStorage.getItem('nutriai_health_synced') === 'true';
  });
  const [syncedSteps, setSyncedSteps] = useState(8420);
  const [syncedActiveCalories, setSyncedActiveCalories] = useState(480);

  // AI Photo Scanner State
  const [scanningImage, setScanningImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any | null>(null);
  const [foodDescription, setFoodDescription] = useState("");

  // Live Camera Stream State for Food Photo or Barcode
  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState<'food' | 'barcode'>('food');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  // Barcode Scanner State
  const [barcodeQuery, setBarcodeQuery] = useState("");
  const [scannedProduct, setScannedProduct] = useState<any | null>(null);

  // Meal Planner State
  const [mealPlan, setMealPlan] = useState<MealPlan | null>(() => {
    try {
      const saved = localStorage.getItem('nutriai_meal_plan');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [plannerGoal, setPlannerGoal] = useState("Схуднення та рельєф");
  const [plannerDiet, setPlannerDiet] = useState("Збалансована");

  // AI Coach Chat State
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model'; content: string }[]>([
    { role: 'model', content: 'Привіт! Я ваш персональний ШІ-дієтолог NutriAI. Чим можу допомогти сьогодні?' }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);

  // Support Tickets State
  const [supportTickets, setSupportTickets] = useState<{ id: string; subject: string; message: string; status: string; date: string }[]>([
    { id: '1', subject: 'Питання щодо синхронізації з Apple Health', message: 'Синхронізація пройшла успішно!', status: 'Вирішено', date: '2026-12-10' }
  ]);
  const [newSubject, setNewSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [newMealCategory, setNewMealCategory] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('breakfast');
  const [newMealName, setNewMealName] = useState("");
  const [newMealWeight, setNewMealWeight] = useState(200);
  const [newMealCalories, setNewMealCalories] = useState(300);
  const [newMealProtein, setNewMealProtein] = useState(15);
  const [newMealFat, setNewMealFat] = useState(10);
  const [newMealCarbs, setNewMealCarbs] = useState(35);

  useEffect(() => {
    localStorage.setItem('nutriai_profile', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem('nutriai_meals', JSON.stringify(meals));
  }, [meals]);

  useEffect(() => {
    localStorage.setItem('nutriai_water_' + selectedDate, waterIntake.toString());
  }, [waterIntake, selectedDate]);

  useEffect(() => {
    localStorage.setItem('nutriai_weight_history', JSON.stringify(weightHistory));
  }, [weightHistory]);

  useEffect(() => {
    localStorage.setItem('nutriai_health_synced', healthSynced.toString());
  }, [healthSynced]);

  useEffect(() => {
    if (mealPlan) {
      localStorage.setItem('nutriai_meal_plan', JSON.stringify(mealPlan));
    }
  }, [mealPlan]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const totalConsumedCalories = meals.reduce((acc, m) => acc + m.calories, 0);
  const totalConsumedProtein = meals.reduce((acc, m) => acc + m.protein, 0);
  const totalConsumedFat = meals.reduce((acc, m) => acc + m.fat, 0);
  const totalConsumedCarbs = meals.reduce((acc, m) => acc + m.carbs, 0);

  const remainingCalories = profile.calorieTarget - totalConsumedCalories;
  const caloriePercentage = Math.min(100, Math.round((totalConsumedCalories / profile.calorieTarget) * 100));

  // Start live camera stream
  const startCamera = async (mode: 'food' | 'barcode') => {
    setCameraMode(mode);
    setShowLiveCamera(true);
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { exact: 'environment' } }
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true
        });
      }
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access error:", err);
      showToast("⚠️ Не вдалося запустити камеру. Використовуйте завантаження фото або пошук.");
      setShowLiveCamera(false);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowLiveCamera(false);
  };

  // Capture photo from live video stream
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
      if (cameraMode === 'food') {
        setScanningImage(dataUrl);
        analyzeFoodWithAI(dataUrl, "");
      } else {
        setScanningImage(dataUrl);
        analyzeFoodWithAI(dataUrl, "Розпізнай цей продукт чи упаковку на фото, визнач назву, вагу, калорії та БЖВ.");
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
  };

  const analyzeFoodWithAI = async (imageBase64?: string, desc?: string, barcode?: string) => {
    setIsAnalyzing(true);
    setAiAnalysisResult(null);
    try {
      const res = await fetch("/api/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, description: desc, barcode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка аналізу");
      setAiAnalysisResult(data);
      showToast("✨ ШІ успішно розпізнав страву / продукт!");
    } catch (err: any) {
      showToast("❌ Помилка: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const addAiResultToDiary = () => {
    if (!aiAnalysisResult) return;
    const newMeal: MealItem = {
      id: Date.now().toString(),
      category: 'lunch',
      name: aiAnalysisResult.name || 'Страва з фото',
      weight: aiAnalysisResult.weightGrams || 250,
      calories: aiAnalysisResult.calories || 350,
      protein: aiAnalysisResult.protein || 20,
      fat: aiAnalysisResult.fat || 10,
      carbs: aiAnalysisResult.carbs || 30,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([newMeal, ...meals]);
    showToast("✅ Страву додано до щоденника!");
    setActiveTab('diary');
    setAiAnalysisResult(null);
    setScanningImage(null);
  };

  const handleBarcodeSearch = async (codeOrQuery: string) => {
    if (!codeOrQuery.trim()) return;
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: codeOrQuery.trim(), description: codeOrQuery.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка пошуку продукту");
      setAiAnalysisResult(data);
      showToast("✨ Продукт успішно розпізнано ШІ!");
    } catch (err: any) {
      showToast("❌ " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const addScannedToDiary = () => {
    if (!scannedProduct) return;
    const newMeal: MealItem = {
      id: Date.now().toString(),
      category: 'snack',
      name: scannedProduct.name,
      weight: scannedProduct.weight,
      calories: scannedProduct.calories,
      protein: scannedProduct.protein,
      fat: scannedProduct.fat,
      carbs: scannedProduct.carbs,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([newMeal, ...meals]);
    showToast("✅ Продукт за штрих-кодом додано!");
    setActiveTab('diary');
    setScannedProduct(null);
    setBarcodeQuery("");
  };

  const generateMealPlan = async () => {
    setIsGeneratingPlan(true);
    try {
      const res = await fetch("/api/meal-planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calorieTarget: profile.calorieTarget,
          dietType: plannerDiet,
          goal: plannerGoal,
          preferences: "Збалансовані продукти, доступні в Україні"
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMealPlan(data);
      showToast("🥗 План харчування успішно згенеровано ШІ!");
    } catch (err: any) {
      showToast("❌ " + err.message);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || isChatting) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    const newMsgs = [...chatMessages, { role: 'user' as const, content: userMsg }];
    setChatMessages(newMsgs);
    setIsChatting(true);

    try {
      const res = await fetch("/api/coach-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMsgs,
          userContext: { profile, todayCalories: totalConsumedCalories, weight: profile.weight }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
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
      category: newMealCategory,
      name: newMealName,
      weight: Number(newMealWeight),
      calories: Number(newMealCalories),
      protein: Number(newMealProtein),
      fat: Number(newMealFat),
      carbs: Number(newMealCarbs),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMeals([item, ...meals]);
    setShowAddModal(false);
    setNewMealName("");
    showToast("✅ Страву успішно додано!");
  };

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 ${darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-400/30 backdrop-blur-md"
          >
            <Sparkles className="w-5 h-5 animate-spin text-emerald-200" />
            <span className="font-medium">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <header className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors ${darkMode ? "bg-slate-900/80 border-slate-800" : "bg-white/80 border-slate-200"}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/30 text-white font-bold text-xl">
              🍏
            </div>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
                NutriAI Pro
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">ШІ Калькулятор калорій & Здоров'я</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {healthSynced && (
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                <Activity className="w-3.5 h-3.5 animate-pulse" />
                <span>Google Fit & Apple Health</span>
              </div>
            )}
            
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2.5 rounded-xl border transition-all ${darkMode ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700" : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"}`}
              title="Змінити тему"
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

            <button
              onClick={() => setActiveTab('health')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${healthSynced ? (darkMode ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200") : (darkMode ? "bg-slate-800 text-slate-300 border-slate-700" : "bg-white text-slate-700 border-slate-200")}`}
            >
              <Heart className={`w-4 h-4 ${healthSynced ? "text-rose-500 fill-rose-500" : ""}`} />
              <span className="hidden sm:inline">Здоров'я</span>
            </button>
          </div>
        </div>
      </header>

      <nav className={`border-b sticky top-16 z-30 overflow-x-auto scrollbar-none transition-colors ${darkMode ? "bg-slate-900/60 border-slate-800" : "bg-white/80 border-slate-200"}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-2 sm:space-x-4 py-2">
          {[
            { id: 'diary', label: 'Щоденник', icon: Utensils },
            { id: 'scanner', label: 'AI Фото & Камера', icon: Camera },
            { id: 'planner', label: 'План раціону', icon: Calendar },
            { id: 'weight', label: 'Вага & Прогрес', icon: Scale },
            { id: 'coach', label: 'ШІ Дієтолог', icon: Bot },
            { id: 'health', label: 'Здоров\'я (Fit/Apple)', icon: Activity },
            { id: 'support', label: 'Підтримка', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* ================= 1. DIARY TAB ================= */}
        {activeTab === 'diary' && (
          <div className="space-y-8 animate-fadeIn">
            
            <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl relative overflow-hidden ${darkMode ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
              
              <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
                <div className="flex items-center gap-6">
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="72" cy="72" r="60" stroke={darkMode ? "#334155" : "#e2e8f0"} strokeWidth="12" fill="transparent" />
                      <circle cx="72" cy="72" r="60" stroke="#10b981" strokeWidth="12" strokeDasharray={377} strokeDashoffset={377 - (377 * caloriePercentage) / 100} strokeLinecap="round" fill="transparent" className="transition-all duration-1000 ease-out" />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center text-center">
                      <Flame className="w-5 h-5 text-emerald-500 mb-0.5 animate-bounce" />
                      <span className="text-2xl font-black">{totalConsumedCalories}</span>
                      <span className="text-xs text-slate-400 font-medium">з {profile.calorieTarget} ккал</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400">
                        {profile.goal === 'lose' ? 'Схуднення' : profile.goal === 'gain' ? 'Набір маси' : 'Підтримка ваги'}
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold">Щоденний баланс</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Залишилося: <strong className={remainingCalories >= 0 ? "text-emerald-400" : "text-rose-400"}>{remainingCalories} ккал</strong>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 w-full md:w-auto">
                  {[
                    { label: 'Білки', current: totalConsumedProtein, target: profile.proteinTarget, color: 'from-blue-500 to-indigo-500' },
                    { label: 'Жири', current: totalConsumedFat, target: profile.fatTarget, color: 'from-amber-500 to-orange-500' },
                    { label: 'Вуглеводи', current: totalConsumedCarbs, target: profile.carbsTarget, color: 'from-emerald-500 to-teal-500' },
                  ].map((macro, idx) => {
                    const percent = Math.min(100, Math.round((macro.current / macro.target) * 100));
                    return (
                      <div key={idx} className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/60 border-slate-700/60" : "bg-slate-50 border-slate-200"} flex flex-col justify-between`}>
                        <div className="flex justify-between items-center mb-2">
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

              <div className="mt-8 pt-6 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Droplet className="w-5 h-5 text-sky-400 fill-sky-400 animate-pulse" />
                    <span className="font-bold text-sm">Вода:</span>
                    <span className="text-sm font-semibold text-sky-400">{waterIntake} / {waterGoal} мл</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setWaterIntake(Math.max(0, waterIntake - 250))} className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-sm flex items-center justify-center">-</button>
                    <button onClick={() => setWaterIntake(waterIntake + 250)} className="px-3 py-1 rounded-xl bg-sky-500/25 text-sky-300 hover:bg-sky-500/30 font-bold text-xs flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> 250 мл
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={() => setActiveTab('scanner')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-95">
                    <Camera className="w-4 h-4" /> <span>Камера / Фото</span>
                  </button>
                  <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm hover:bg-slate-700">
                    <Plus className="w-4 h-4" /> <span>Додати вручну</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold">Прийоми їжі на сьогодні</h3>
                <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className={`px-3 py-1.5 rounded-xl border text-sm font-medium ${darkMode ? "bg-slate-900 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { key: 'breakfast', title: '🍳 Сніданок', desc: 'Енергія на весь ранок' },
                  { key: 'lunch', title: '🍲 Обід', desc: 'Основний прийом їжі' },
                  { key: 'dinner', title: '🥗 Вечеря', desc: 'Легкі протеїни та овочі' },
                  { key: 'snack', title: '🍎 Перекус', desc: 'Протягом дня' },
                ].map((section) => {
                  const items = meals.filter(m => m.category === section.key);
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
                          <div className="text-center py-6 text-slate-500 text-sm border-2 border-dashed border-slate-800 rounded-2xl">
                            Ще немає страв у цьому прийомі
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {items.map(item => (
                              <div key={item.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${darkMode ? "bg-slate-800/50 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                                <div>
                                  <h5 className="font-semibold text-sm">{item.name}</h5>
                                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                                    <span>{item.weight} г</span>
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

        {/* ================= 2. SCANNER TAB (LIVE CAMERA & BARCODE) ================= */}
        {activeTab === 'scanner' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
            
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight">Камера: AI Фото-страви та Штрих-код</h2>
              <p className="text-slate-400 text-sm max-w-xl mx-auto">
                Використовуйте камеру телефона чи вебкамеру для зйомки їжі та сканування штрих-кодів у реальному часі.
              </p>
            </div>

            {/* Direct Camera Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <button
                onClick={() => startCamera('food')}
                className={`p-6 rounded-3xl border shadow-xl flex items-center gap-5 transition-all group ${darkMode ? "bg-slate-900 border-slate-800 hover:border-emerald-500" : "bg-white border-slate-200 hover:border-emerald-500"}`}
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Camera className="w-7 h-7" />
                </div>
                <div className="text-left">
                  <h3 className="font-bold text-lg">Увімкнути камеру для їжі</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Зробити фото страви для AI аналізу</p>
                </div>
              </button>

              <button
                onClick={() => startCamera('barcode')}
                className={`p-6 rounded-3xl border shadow-xl flex items-center gap-5 transition-all group ${darkMode ? "bg-slate-900 border-slate-800 hover:border-teal-500" : "bg-white border-slate-200 hover:border-teal-500"}`}
              >
                <div className="w-14 h-14 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Barcode className="w-7 h-7" />
                </div>
                <div className="text-left">
                  <h3 className="font-bold text-lg">Сканувати штрих-код</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Наведіть камеру на штрих-код товару</p>
                </div>
              </button>
            </div>

            {/* Manual file upload / barcode fallback */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <h3 className="font-bold text-lg mb-3">Завантажити з файлу / Галереї</h3>
                <label className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${darkMode ? "border-slate-700 hover:border-emerald-500 bg-slate-800/30" : "border-slate-300 hover:border-emerald-500 bg-slate-50"}`}>
                  <Camera className="w-10 h-10 text-emerald-500 mb-2" />
                  <span className="font-bold text-sm mb-1">Обрати фото з галереї</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                <div className="mt-4 space-y-2">
                  <label className="text-xs font-semibold text-slate-400">Або описати текстом:</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Наприклад: 200г лосося на грилі з овочами..."
                      value={foodDescription}
                      onChange={(e) => setFoodDescription(e.target.value)}
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                    />
                    <button onClick={() => analyzeFoodWithAI(undefined, foodDescription)} disabled={isAnalyzing || !foodDescription.trim()} className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm disabled:opacity-50">
                      Аналіз
                    </button>
                  </div>
                </div>
              </div>

              <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <h3 className="font-bold text-lg mb-3">Штрих-код / Пошук продукту</h3>
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Введіть штрих-код..."
                      value={barcodeQuery}
                      onChange={(e) => setBarcodeQuery(e.target.value)}
                      className={`flex-1 px-4 py-2.5 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                    />
                    <button onClick={() => handleBarcodeSearch(barcodeQuery)} className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm">
                      Пошук
                    </button>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-400">Швидкий вибір зі списку:</span>
                    <div className="space-y-1.5">
                      {SAMPLE_BARCODE_PRODUCTS.map(prod => (
                        <button key={prod.barcode} onClick={() => { setBarcodeQuery(prod.barcode); handleBarcodeSearch(prod.barcode); }} className={`w-full p-2.5 rounded-xl border text-left flex justify-between items-center text-xs transition-all ${darkMode ? "bg-slate-800/50 border-slate-700 hover:border-teal-500" : "bg-slate-50 border-slate-200 hover:border-teal-500"}`}>
                          <span className="font-medium">{prod.name}</span>
                          <span className="text-slate-400">{prod.calories} ккал</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Scanned Product Result */}
            {scannedProduct && (
              <div className={`p-6 rounded-3xl border shadow-xl space-y-4 animate-fadeIn ${darkMode ? "bg-slate-900 border-teal-500/50" : "bg-white border-teal-500/50"}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold text-teal-400">Товар за штрих-кодом</span>
                    <h4 className="font-bold text-xl mt-0.5">{scannedProduct.name}</h4>
                  </div>
                  <span className="font-extrabold text-teal-400 text-xl">{scannedProduct.calories} ккал</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center text-xs font-medium">
                  <div className="p-3 rounded-2xl bg-slate-800/50">Білки: {scannedProduct.protein}г</div>
                  <div className="p-3 rounded-2xl bg-slate-800/50">Жири: {scannedProduct.fat}г</div>
                  <div className="p-3 rounded-2xl bg-slate-800/50">Вугл: {scannedProduct.carbs}г</div>
                </div>
                <button onClick={addScannedToDiary} className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-sm shadow-lg shadow-teal-600/30">
                  Додати до щоденника
                </button>
              </div>
            )}

            {/* AI Analysis Result */}
            {aiAnalysisResult && (
              <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl space-y-6 animate-fadeIn ${darkMode ? "bg-slate-900 border-emerald-500/50" : "bg-white border-emerald-500/50"}`}>
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b pb-6 border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
                      <Sparkles className="w-4 h-4" /> Результат аналізу ШІ
                    </div>
                    <h3 className="text-2xl font-extrabold">{aiAnalysisResult.name}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-2xl font-black text-emerald-400">{aiAnalysisResult.calories}</span>
                      <span className="text-xs text-slate-400 block">ккал / {aiAnalysisResult.weightGrams}г</span>
                    </div>
                    <button onClick={addAiResultToDiary} className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/30">
                      Додати в щоденник
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/60 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-xs text-slate-400 font-semibold block mb-1">Білки</span>
                    <span className="text-xl font-bold text-blue-400">{aiAnalysisResult.protein} г</span>
                  </div>
                  <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/60 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-xs text-slate-400 font-semibold block mb-1">Жири</span>
                    <span className="text-xl font-bold text-amber-400">{aiAnalysisResult.fat} г</span>
                  </div>
                  <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/60 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-xs text-slate-400 font-semibold block mb-1">Вуглеводи</span>
                    <span className="text-xl font-bold text-emerald-400">{aiAnalysisResult.carbs} г</span>
                  </div>
                </div>

                {aiAnalysisResult.ingredients && (
                  <div>
                    <h4 className="font-bold text-sm mb-2 text-slate-400">Склад / Інгредієнти:</h4>
                    <div className="flex flex-wrap gap-2">
                      {aiAnalysisResult.ingredients.map((ing: string, i: number) => (
                        <span key={i} className={`px-3 py-1 rounded-xl text-xs font-medium border ${darkMode ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-200 text-slate-700"}`}>
                          {ing}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiAnalysisResult.advice && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm flex items-start gap-3">
                    <Sparkles className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span>{aiAnalysisResult.advice}</span>
                  </div>
                )}
              </div>
            )}

          </div>
        )}

        {/* ================= 3. MEAL PLANNER TAB ================= */}
        {activeTab === 'planner' && (
          <div className="space-y-8 animate-fadeIn">
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">AI Планувальник раціону</h2>
                <p className="text-slate-400 text-sm mt-1">Персоналізований план харчування та рецепти під вашу ціль.</p>
              </div>

              <div className="flex items-center gap-3">
                <select value={plannerGoal} onChange={(e) => setPlannerGoal(e.target.value)} className={`px-4 py-2.5 rounded-xl border text-sm font-semibold ${darkMode ? "bg-slate-900 border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"}`}>
                  <option value="Схуднення та рельєф">Схуднення та рельєф</option>
                  <option value="Набір м'язової маси">Набір м'язової маси</option>
                  <option value="Здорове збалансоване харчування">Здорове харчування</option>
                </select>

                <button onClick={generateMealPlan} disabled={isGeneratingPlan} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/30 disabled:opacity-50">
                  {isGeneratingPlan ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{mealPlan ? "Оновити план" : "Створити план"}</span>
                </button>
              </div>
            </div>

            {isGeneratingPlan && (
              <div className="p-12 rounded-3xl border bg-emerald-500/5 border-emerald-500/20 text-center space-y-3">
                <RefreshCw className="w-10 h-10 animate-spin text-emerald-500 mx-auto" />
                <h3 className="font-bold text-lg">ШІ створює ваше меню...</h3>
              </div>
            )}

            {mealPlan && !isGeneratingPlan && (
              <div className="space-y-6">
                <div className={`p-6 rounded-3xl border flex flex-wrap items-center justify-between gap-6 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                  <div>
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Денна ціль плану</span>
                    <h3 className="text-xl font-extrabold mt-0.5">{mealPlan.totalCalories} ккал</h3>
                  </div>
                  <div className="flex gap-6 text-sm font-semibold">
                    <div>Білки: <span className="text-blue-400">{mealPlan.totalProtein}г</span></div>
                    <div>Жири: <span className="text-amber-400">{mealPlan.totalFat}г</span></div>
                    <div>Вуглеводи: <span className="text-emerald-400">{mealPlan.totalCarbs}г</span></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {mealPlan.meals.map((meal, idx) => (
                    <div key={idx} className={`p-6 rounded-3xl border shadow-lg flex flex-col justify-between ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                      <div>
                        <div className="flex justify-between items-center mb-3">
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400">
                            {meal.type}
                          </span>
                          <span className="font-bold text-emerald-400">{meal.calories} ккал</span>
                        </div>
                        <h4 className="text-lg font-bold mb-2">{meal.title}</h4>
                        <div className="flex gap-4 text-xs font-semibold text-slate-400 mb-4">
                          <span>Білки: {meal.protein}г</span>
                          <span>Жири: {meal.fat}г</span>
                          <span>Вуглеводи: {meal.carbs}г</span>
                        </div>
                        <p className="text-sm text-slate-300 bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 leading-relaxed">
                          <strong>Рецепт:</strong> {meal.recipe}
                        </p>
                      </div>

                      <button onClick={() => {
                        const item: MealItem = {
                          id: Date.now().toString() + idx,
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
                        showToast(`✅ Страву додано до щоденника!`);
                      }} className="mt-6 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2">
                        <Plus className="w-4 h-4" /> Додати до щоденника
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!mealPlan && !isGeneratingPlan && (
              <div className={`p-12 rounded-3xl border text-center space-y-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                <Calendar className="w-12 h-12 text-emerald-500 mx-auto animate-pulse" />
                <h3 className="text-xl font-bold">Створіть свій персональний план</h3>
                <button onClick={generateMealPlan} className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/30">
                  Згенерувати план харчування
                </button>
              </div>
            )}

          </div>
        )}

        {/* ================= 4. WEIGHT TRACKER TAB ================= */}
        {activeTab === 'weight' && (
          <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">Трекер ваги та Прогрес</h2>
                <p className="text-slate-400 text-sm mt-1">Слідкуйте за динамікою ваги.</p>
              </div>

              <div className="flex items-center gap-4">
                <div className={`px-4 py-2 rounded-2xl border text-sm font-semibold ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                  Поточна вага: <strong className="text-emerald-400">{profile.weight} кг</strong>
                </div>
              </div>
            </div>

            <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg mb-4">Записати поточну вагу</h3>
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const newW = Number(formData.get('weight'));
                if (!newW) return;
                const todayStr = new Date().toISOString().split('T')[0];
                const updated = [...weightHistory.filter(w => w.date !== todayStr), { date: todayStr, weight: newW }];
                setWeightHistory(updated.sort((a, b) => a.date.localeCompare(b.date)));
                setProfile({ ...profile, weight: newW });
                showToast("✅ Вагу успішно записано!");
              }} className="flex gap-4">
                <input type="number" step="0.1" name="weight" defaultValue={profile.weight} className={`flex-1 px-4 py-3 rounded-2xl border font-bold text-lg ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                <button type="submit" className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg">Записати</button>
              </form>
            </div>

            <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl space-y-6 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg">Історія зважувань</h3>
              <div className="space-y-3">
                {weightHistory.map((entry, idx) => (
                  <div key={idx} className={`p-4 rounded-2xl border flex items-center justify-between ${darkMode ? "bg-slate-800/50 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">⚖️</div>
                      <div>
                        <span className="font-bold text-base">{entry.weight} кг</span>
                        <span className="text-xs text-slate-400 block">{entry.date}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= 5. AI COACH TAB ================= */}
        {activeTab === 'coach' && (
          <div className="space-y-6 max-w-4xl mx-auto h-[75vh] flex flex-col animate-fadeIn">
            <div className="text-center space-y-1">
              <h2 className="text-3xl font-extrabold tracking-tight">ШІ Дієтолог та Тренер</h2>
              <p className="text-slate-400 text-sm">Отримуйте персоналізовані поради 24/7.</p>
            </div>

            <div className={`flex-1 rounded-3xl border shadow-xl flex flex-col overflow-hidden ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-800/30">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white font-bold">🤖</div>
                <div>
                  <h3 className="font-bold text-sm">NutriAI Coach</h3>
                  <p className="text-xs text-emerald-400">Онлайн</p>
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${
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
                  placeholder="Запитайте про калорії, рецепти..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
                  className={`flex-1 px-4 py-3 rounded-2xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                />
                <button onClick={sendChatMessage} disabled={isChatting || !chatInput.trim()} className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg">
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= 6. HEALTH TAB ================= */}
        {activeTab === 'health' && (
          <div className="space-y-8 animate-fadeIn max-w-3xl mx-auto">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight">Інтеграція зі здоров'ям</h2>
              <p className="text-slate-400 text-sm">Синхронізація з Google Fit та Apple Health.</p>
            </div>

            <div className={`p-8 rounded-3xl border shadow-xl space-y-6 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center font-bold text-2xl">❤️</div>
                  <div>
                    <h3 className="font-extrabold text-xl">Apple Health & Google Fit</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Статус: {healthSynced ? 'Підключено' : 'Не підключено'}</p>
                  </div>
                </div>

                <button onClick={() => { setHealthSynced(!healthSynced); showToast(healthSynced ? "🔌 Синхронізацію вимкнено" : "🚀 Успішно підключено!"); }} className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all shadow-lg ${healthSynced ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-emerald-600 hover:bg-emerald-500 text-white"}`}>
                  {healthSynced ? "Відключити" : "Підключити"}
                </button>
              </div>

              {healthSynced && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800">
                  <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-xs text-slate-400 font-semibold block mb-1">Кроки</span>
                    <span className="text-2xl font-extrabold text-emerald-400">{syncedSteps}</span>
                  </div>
                  <div className={`p-4 rounded-2xl border ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-xs text-slate-400 font-semibold block mb-1">Активні ккал</span>
                    <span className="text-2xl font-extrabold text-amber-400">{syncedActiveCalories}</span>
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
            </div>
            <div className={`p-6 rounded-3xl border shadow-xl ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
              <h3 className="font-bold text-lg mb-2">Часті запитання (FAQ)</h3>
              <p className="text-xs text-slate-400">Ви можете звернутися до нашої служби підтримки через чат або форму.</p>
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
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover"></video>
            
            {cameraMode === 'barcode' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-3/4 h-32 border-2 border-dashed border-teal-400 rounded-2xl animate-pulse flex items-center justify-center">
                  <span className="bg-slate-900/80 text-teal-300 px-3 py-1 rounded-lg text-xs font-bold">Наведіть на штрих-код</span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-4">
            <button
              onClick={capturePhoto}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-base shadow-lg shadow-emerald-500/40 flex items-center gap-2 hover:scale-105 transition-transform"
            >
              <Camera className="w-6 h-6" /> Зробити знімок / Сканувати
            </button>
            <button
              onClick={stopCamera}
              className="px-6 py-4 rounded-2xl bg-slate-800 text-slate-300 font-bold text-sm hover:bg-slate-700"
            >
              Скасувати
            </button>
          </div>
        </div>
      )}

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
                  <input type="number" value={newMealCarbs} onChange={(e) => setNewMealCarbs(Number(e.target.value))} className={`w-full px-3 py-3 rounded-xl border text-sm ${darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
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
