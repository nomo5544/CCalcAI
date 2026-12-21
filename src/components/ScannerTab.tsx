import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  ChefHat,
  Minus,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { PRODUCTS_DB, ProductItem } from '../data/products';
import {
  AiFoodResult,
  MealItem,
  MealSection,
  toFiniteNumber,
} from '../types';
import { decodeBarcodeFromDataUrl, decodeBarcodeFromVideo } from '../utils/barcodeDecoder';
import DishBuilderModal from './DishBuilderModal';
import ModalPortal from './ModalPortal';

interface ScannerTabProps {
  darkMode: boolean;
  mealSections: MealSection[];
  customProducts: ProductItem[];
  staticAiUnavailable: boolean;
  onPostAi: <T>(endpoint: string, payload: unknown) => Promise<T>;
  onAddMeal: (meal: Omit<MealItem, 'id' | 'date' | 'time'>) => void;
  onSaveCustomProduct: (item: ProductItem) => void;
  onDeleteCustomProduct: (barcode: string) => void;
  onOpenManualMeal: () => void;
  onShowToast: (msg: string) => void;
}

const QUICK_DISH_CHIPS = [
  'Борщ',
  'Омлет',
  'Сирники',
  'Гречка',
  'Цезар',
  'Плов',
  'Вівсянка',
  'Куряче філе',
];

function resizeImageDataUrl(dataUrl: string, maxDim = 1280): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= maxDim && height <= maxDim) {
        resolve(dataUrl);
        return;
      }
      const scale = maxDim / Math.max(width, height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const ScannerTab: React.FC<ScannerTabProps> = ({
  darkMode,
  mealSections,
  customProducts,
  staticAiUnavailable,
  onPostAi,
  onAddMeal,
  onSaveCustomProduct,
  onDeleteCustomProduct,
  onOpenManualMeal,
  onShowToast,
}) => {
  const defaultMealCategory = mealSections[0]?.id || 'breakfast';
  const defaultSnackCategory = mealSections.find((s) => s.id === 'snack')?.id || mealSections[mealSections.length - 1]?.id || defaultMealCategory;
  const [scanningImage, setScanningImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AiFoodResult | null>(null);
  const [aiCustomName, setAiCustomName] = useState<string>('');
  const [aiAdjustedWeight, setAiAdjustedWeight] = useState<number>(200);
  const [aiMealCategory, setAiMealCategory] = useState<string>(defaultMealCategory);
  const [foodDescription, setFoodDescription] = useState('');
  const [photoMatchQuery, setPhotoMatchQuery] = useState('');
  const [showPhotoFallbackMatcher, setShowPhotoFallbackMatcher] = useState(false);
  const [showDishBuilder, setShowDishBuilder] = useState(false);

  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [cameraMode, setCameraMode] = useState<'food' | 'barcode'>('food');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'dish' | 'ingredient' | 'product'>('all');
  const [isSearchingBarcode, setIsSearchingBarcode] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<ProductItem | null>(null);
  const [scannedCustomName, setScannedCustomName] = useState<string>('');
  const [scannedWeight, setScannedWeight] = useState<number>(100);
  const [scannedCategory, setScannedCategory] = useState<string>(defaultSnackCategory);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const scannedCardRef = useRef<HTMLDivElement | null>(null);
  const aiCardRef = useRef<HTMLDivElement | null>(null);

  const allProducts = useMemo(() => {
    const seen = new Set<string>();
    const merged: ProductItem[] = [];
    for (const item of [...customProducts, ...PRODUCTS_DB]) {
      if (seen.has(item.barcode)) continue;
      seen.add(item.barcode);
      merged.push(item);
    }
    return merged;
  }, [customProducts]);

  useEffect(() => {
    if (scannedProduct) {
      setScannedCustomName(scannedProduct.name);
    }
  }, [scannedProduct]);

  useEffect(() => {
    if (aiAnalysisResult) {
      setAiCustomName(aiAnalysisResult.name || '');
    }
  }, [aiAnalysisResult]);

  useEffect(() => {
    if (mealSections.length > 0 && !mealSections.some((s) => s.id === aiMealCategory)) {
      setAiMealCategory(mealSections[0].id);
    }
    if (mealSections.length > 0 && !mealSections.some((s) => s.id === scannedCategory)) {
      setScannedCategory(mealSections[mealSections.length - 1].id);
    }
  }, [mealSections, aiMealCategory, scannedCategory]);

  const stopCamera = useCallback(() => {
    const activeStream = cameraStreamRef.current;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    setCameraStream(null);
    setShowLiveCamera(false);
  }, []);

  useEffect(() => {
    if (showLiveCamera && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [showLiveCamera, cameraStream]);

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
  }, []);

  const analyzeFoodWithAI = useCallback(
    async (imageBase64?: string, desc?: string) => {
      setIsAnalyzing(true);
      setAiAnalysisResult(null);
      setShowPhotoFallbackMatcher(false);
      setTimeout(() => {
        aiCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      try {
        const data = await onPostAi<AiFoodResult>('/api/analyze-food', {
          imageBase64,
          description: desc,
        });
        setAiAnalysisResult(data);
        setAiAdjustedWeight(Math.max(1, Math.round(data.weightGrams || 200)));
        onShowToast('✨ ШІ успішно розпізнав страву!');
        setTimeout(() => {
          aiCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Помилка аналізу';
        if (message === 'AI_UNAVAILABLE') {
          setShowPhotoFallbackMatcher(true);
          if (desc && desc.trim()) {
            setBarcodeQuery(desc.trim());
            setPhotoMatchQuery(desc.trim());
          }
          onShowToast('📸 Фото збережено — оберіть страву нижче або скористайтесь сканером штрих-кодів');
        } else {
          onShowToast('❌ ' + message);
        }
      } finally {
        setIsAnalyzing(false);
      }
    },
    [onPostAi, onShowToast]
  );

  const handleBarcodeSearch = useCallback(
    async (query: string) => {
      const clean = query.trim();
      if (!clean) return;

      const lower = clean.toLowerCase();
      const localMatch = allProducts.find(
        (p) =>
          p.barcode === clean ||
          p.name.toLowerCase().includes(lower) ||
          (p.brand && p.brand.toLowerCase().includes(lower))
      );
      if (localMatch) {
        setScannedProduct(localMatch);
        setScannedWeight(localMatch.defaultWeight);
        onShowToast(`📦 Знайдено: ${localMatch.name}`);
        return;
      }

      if (/^\d{8,14}$/.test(clean)) {
        setIsSearchingBarcode(true);
        try {
          const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json`);
          if (resp.ok) {
            const json = await resp.json();
            if (json.status === 1 && json.product) {
              const p = json.product;
              const n = p.nutriments || {};
              const kcal100 =
                Number(n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)) || 0;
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
              onShowToast(`📦 Знайдено в OpenFoodFacts: ${foundProduct.name}`);
              return;
            }
          }
          onShowToast('⚠️ Товар з цим штрих-кодом не знайдено. Можете обрати зі списку або додати вручну.');
        } catch {
          onShowToast("⚠️ Немає зв'язку з базою OpenFoodFacts. Оберіть продукт із локального списку.");
        } finally {
          setIsSearchingBarcode(false);
        }
        return;
      }

      onShowToast('⚠️ Продукт не знайдено в базі. Спробуйте іншу назву або введіть штрих-код.');
    },
    [allProducts, onShowToast]
  );

  // Universal live barcode detection loop (native BarcodeDetector + ZXing fallback)
  useEffect(() => {
    if (!showLiveCamera || cameraMode !== 'barcode' || !cameraStream) return;

    let active = true;
    let busy = false;
    const interval = window.setInterval(async () => {
      if (!active || busy || !videoRef.current || videoRef.current.readyState < 2) return;
      busy = true;
      try {
        const detectedCode = await decodeBarcodeFromVideo(videoRef.current);
        if (detectedCode && active) {
          active = false;
          stopCamera();
          setBarcodeQuery(detectedCode);
          handleBarcodeSearch(detectedCode);
        }
      } finally {
        busy = false;
      }
    }, 450);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [showLiveCamera, cameraMode, cameraStream, stopCamera, handleBarcodeSearch]);

  const startCamera = async (mode: 'food' | 'barcode') => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onShowToast("⚠️ Браузер не підтримує прямий доступ до камери. Використайте кнопку 'Фото з телефону'.");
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
      cameraStreamRef.current = stream;
      setCameraStream(stream);
    } catch {
      onShowToast("⚠️ Камера заблокована браузером. Скористайтеся кнопкою 'Фото з телефону'.");
      setShowLiveCamera(false);
    }
  };

  const processCapturedImage = useCallback(
    async (optimizedUrl: string, mode: 'food' | 'barcode') => {
      // 1. Always try universal offline barcode detection first
      const detectedCode = await decodeBarcodeFromDataUrl(optimizedUrl);
      if (detectedCode) {
        setBarcodeQuery(detectedCode);
        await handleBarcodeSearch(detectedCode);
        scannedCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      if (mode === 'barcode') {
        if (!staticAiUnavailable) {
          setScanningImage(optimizedUrl);
          analyzeFoodWithAI(
            optimizedUrl,
            'На фото продукт або етикетка зі штрих-кодом. Визнач назву продукту, приблизну вагу, калорії та БЖВ.'
          );
        } else {
          onShowToast('⚠️ Штрих-код не вдалося розпізнати на знімку. Піднесіть ближче або введіть код вручну.');
          barcodeInputRef.current?.focus();
        }
        return;
      }

      // Food photo mode
      setScanningImage(optimizedUrl);
      setAiAnalysisResult(null);
      if (staticAiUnavailable) {
        setShowPhotoFallbackMatcher(true);
        onShowToast('📸 Фото додано — оберіть страву зі списку нижче та вкажіть вагу');
      } else {
        analyzeFoodWithAI(optimizedUrl, '');
      }
    },
    [analyzeFoodWithAI, handleBarcodeSearch, onShowToast, staticAiUnavailable]
  );

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawUrl = canvas.toDataURL('image/jpeg', 0.85);
      const mode = cameraMode;
      stopCamera();
      const optimized = await resizeImageDataUrl(rawUrl, 1280);
      await processCapturedImage(optimized, mode);
    }
  };

  const handleImageUpload = (mode: 'food' | 'barcode') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      const optimized = await resizeImageDataUrl(base64, 1280);
      await processCapturedImage(optimized, mode);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const filteredProducts = useMemo(() => {
    const trimmed = barcodeQuery.trim();
    const q = trimmed.toLowerCase();
    return allProducts.filter((p) => {
      if (catalogFilter !== 'all' && (p.kind || 'product') !== catalogFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.includes(trimmed) ||
        (p.brand && p.brand.toLowerCase().includes(q))
      );
    }).slice(0, trimmed ? 30 : 15);
  }, [allProducts, barcodeQuery, catalogFilter]);

  const photoMatchedProducts = useMemo(() => {
    const q = photoMatchQuery.trim().toLowerCase();
    const list = allProducts.filter((p) => {
      if (!q) return p.kind === 'dish' || p.kind === 'ingredient';
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q))
      );
    });
    return list.slice(0, 8);
  }, [allProducts, photoMatchQuery]);

  const adjustedAi = useMemo(() => {
    if (!aiAnalysisResult) return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    const baseWeight = Math.max(1, aiAnalysisResult.weightGrams || 100);
    const factor = Math.max(0, aiAdjustedWeight) / baseWeight;
    return {
      calories: Math.round((aiAnalysisResult.calories || 0) * factor),
      protein: Math.round((aiAnalysisResult.protein || 0) * factor * 10) / 10,
      fat: Math.round((aiAnalysisResult.fat || 0) * factor * 10) / 10,
      carbs: Math.round((aiAnalysisResult.carbs || 0) * factor * 10) / 10,
    };
  }, [aiAnalysisResult, aiAdjustedWeight]);

  const adjustedScanned = useMemo(() => {
    if (!scannedProduct) return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    const factor = Math.max(0, scannedWeight) / 100;
    return {
      calories: Math.round(scannedProduct.caloriesPer100g * factor),
      protein: Math.round(scannedProduct.proteinPer100g * factor * 10) / 10,
      fat: Math.round(scannedProduct.fatPer100g * factor * 10) / 10,
      carbs: Math.round(scannedProduct.carbsPer100g * factor * 10) / 10,
    };
  }, [scannedProduct, scannedWeight]);

  const addAiResultToDiary = () => {
    if (!aiAnalysisResult) return;
    const weight = Math.max(1, aiAdjustedWeight);
    const name = aiCustomName.trim() || aiAnalysisResult.name || 'Страва з фото';
    onAddMeal({
      category: aiMealCategory,
      name,
      weight,
      calories: adjustedAi.calories,
      protein: adjustedAi.protein,
      fat: adjustedAi.fat,
      carbs: adjustedAi.carbs,
    });
    onShowToast(`✅ "${name}" (${weight}г) додано до щоденника!`);
    setAiAnalysisResult(null);
    setScanningImage(null);
  };

  const saveAiResultAs = (kind: 'dish' | 'ingredient') => {
    if (!aiAnalysisResult) return;
    const baseWeight = Math.max(1, aiAnalysisResult.weightGrams || 100);
    const per100Factor = 100 / baseWeight;
    const name = aiCustomName.trim() || aiAnalysisResult.name || (kind === 'dish' ? 'Страва з фото' : 'Інгредієнт з фото');
    const savedWeight = Math.max(1, Math.round(aiAdjustedWeight));
    onSaveCustomProduct({
      barcode: `custom-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      brand: kind === 'dish' ? 'Власна страва' : 'Власний інгредієнт',
      kind,
      caloriesPer100g: Math.round((aiAnalysisResult.calories || 0) * per100Factor * 10) / 10,
      proteinPer100g: Math.round((aiAnalysisResult.protein || 0) * per100Factor * 10) / 10,
      fatPer100g: Math.round((aiAnalysisResult.fat || 0) * per100Factor * 10) / 10,
      carbsPer100g: Math.round((aiAnalysisResult.carbs || 0) * per100Factor * 10) / 10,
      defaultWeight: savedWeight,
      isCustom: true,
    });
  };

  const addScannedToDiary = () => {
    if (!scannedProduct) return;
    const weight = Math.max(1, scannedWeight);
    const displayName = scannedCustomName.trim() || scannedProduct.name;
    onAddMeal({
      category: scannedCategory,
      name:
        scannedCustomName.trim() && scannedCustomName.trim() !== scannedProduct.name
          ? displayName
          : scannedProduct.brand && !scannedProduct.isCustom && scannedProduct.kind !== 'dish'
            ? `${displayName} (${scannedProduct.brand})`
            : displayName,
      weight,
      calories: adjustedScanned.calories,
      protein: adjustedScanned.protein,
      fat: adjustedScanned.fat,
      carbs: adjustedScanned.carbs,
    });
    onShowToast(`✅ "${displayName}" (${weight}г) додано!`);
    setScannedProduct(null);
    setBarcodeQuery('');
    setScanningImage(null);
    setShowPhotoFallbackMatcher(false);
  };

  const saveScannedAs = (kind: 'dish' | 'ingredient') => {
    if (!scannedProduct) return;
    const name = scannedCustomName.trim() || scannedProduct.name;
    const savedWeight = Math.max(1, Math.round(scannedWeight));
    const isModifiedName = name !== scannedProduct.name;
    const targetBarcode =
      scannedProduct.isCustom || (!isModifiedName && scannedProduct.barcode && /^\d{8,14}$/.test(scannedProduct.barcode))
        ? scannedProduct.barcode
        : `custom-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onSaveCustomProduct({
      ...scannedProduct,
      barcode: targetBarcode,
      name,
      brand: kind === 'dish' ? 'Власна страва' : scannedProduct.brand || 'Власний інгредієнт',
      kind,
      defaultWeight: savedWeight,
      isCustom: true,
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Barcode + Photo Food directly underneath */}
        <div className="space-y-6">
          {/* Card 1: Barcode Scanner */}
          <div
          className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
                <Barcode className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg">Штрих-код</h3>
                <p className="text-xs text-slate-400">Пошук та сканування за кодом або назвою</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => startCamera('barcode')}
                className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
              >
                <Camera className="w-4 h-4" /> Камера
              </button>
              <label
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-teal-300 hover:bg-slate-700'
                    : 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                }`}
                title="Сфотографувати штрих-код камерою телефону"
              >
                <Barcode className="w-4 h-4" /> Фото коду
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageUpload('barcode')}
                  className="hidden"
                />
              </label>
            </div>
          </div>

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
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={isSearchingBarcode || !barcodeQuery.trim()}
              className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm disabled:opacity-50"
            >
              {isSearchingBarcode ? '...' : 'Знайти'}
            </button>
          </form>

          {scannedProduct && (
            <div
              ref={scannedCardRef}
              className={`p-5 rounded-2xl border space-y-4 ${
                darkMode ? 'bg-teal-950/30 border-teal-500/40' : 'bg-teal-50 border-teal-300'
              }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-teal-400 block">
                    {scannedProduct.kind === 'ingredient'
                      ? 'Інгредієнт'
                      : scannedProduct.kind === 'dish' || scannedProduct.barcode.startsWith('dish-')
                        ? scannedProduct.isCustom
                          ? 'Власна готова страва'
                          : 'Готова страва (офлайн база)'
                        : `Штрих-код: ${scannedProduct.barcode}`}
                  </span>
                  {scannedProduct.brand && (
                    <span className="text-[11px] text-slate-400 block mt-0.5">{scannedProduct.brand}</span>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="font-black text-teal-400 text-2xl">{adjustedScanned.calories}</span>
                  <span className="text-xs text-slate-400 block">ккал</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Власна назва:</label>
                <input
                  type="text"
                  value={scannedCustomName}
                  onChange={(e) => setScannedCustomName(e.target.value)}
                  placeholder="Введіть назву продукту або страви"
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm font-semibold ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {scannedProduct.ingredients && scannedProduct.ingredients.length > 0 && (
                <div className="text-[11px] text-slate-400 bg-slate-800/40 rounded-xl px-3 py-2">
                  <span className="font-semibold text-slate-300">Склад: </span>
                  {scannedProduct.ingredients.map((i) => `${i.name} (${i.weight} г)`).join(', ')}
                </div>
              )}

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
                    onChange={(e) => setScannedWeight(toFiniteNumber(e.target.value, 1, 1))}
                    className={`w-24 text-center py-2 rounded-xl border font-bold text-base ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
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
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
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
                  onChange={(e) => setScannedCategory(e.target.value)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  {mealSections.length > 0 ? (
                    mealSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.title}
                      </option>
                    ))
                  ) : (
                    <option value="snack">Перекус</option>
                  )}
                </select>
                <button
                  onClick={addScannedToDiary}
                  className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-sm shadow-lg shadow-teal-600/30"
                >
                  Додати {scannedWeight} г в щоденник
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => saveScannedAs('dish')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    darkMode
                      ? 'bg-slate-800 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                      : 'bg-white border-emerald-400 text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  <span>Як готову страву</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveScannedAs('ingredient')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    darkMode
                      ? 'bg-slate-800 border-amber-500/40 text-amber-300 hover:bg-amber-500/15'
                      : 'bg-white border-amber-400 text-amber-700 hover:bg-amber-50'
                  }`}
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>Як інгредієнт</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Card 2: Photo Food (directly underneath Barcode) */}
        <div
          className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Camera className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg">Фото страв</h3>
                <p className="text-xs text-slate-400">
                  {staticAiUnavailable
                    ? 'Розпізнавання штрих-кодів на фото та швидкий підбір'
                    : 'Зробіть фото для розпізнавання страви'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => startCamera('food')}
              className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25"
            >
              <Camera className="w-5 h-5" />
              <span>Камера</span>
            </button>

            <label
              className={`p-4 rounded-2xl border-2 border-dashed flex items-center justify-center gap-2 cursor-pointer font-bold text-sm transition-all ${
                darkMode
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-700'
              }`}
            >
              <Camera className="w-5 h-5" />
              <span>Фото з телефону</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageUpload('food')}
                className="hidden"
              />
            </label>
          </div>

          {scanningImage && (
            <div className="relative rounded-2xl overflow-hidden aspect-video border border-slate-700">
              <img src={scanningImage} alt="Фото страви" className="w-full h-full object-cover" />
              <button
                onClick={() => {
                  setScanningImage(null);
                  setAiAnalysisResult(null);
                  setShowPhotoFallbackMatcher(false);
                }}
                className="absolute top-2 right-2 p-2 rounded-xl bg-slate-900/80 text-white hover:bg-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Offline/Instant Dish Matcher when photo taken without online AI */}
          {showPhotoFallbackMatcher && (
            <div
              className={`p-4 rounded-2xl border space-y-3 ${
                darkMode ? 'bg-slate-800/60 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">Оберіть страву з фото (швидкий підбір):</span>
                <button
                  type="button"
                  onClick={onOpenManualMeal}
                  className="text-xs font-semibold text-teal-400 hover:underline"
                >
                  Ввести вручну
                </button>
              </div>

              <input
                type="text"
                placeholder="Введіть назву страви, напр. борщ, омлет, курка..."
                value={photoMatchQuery}
                onChange={(e) => setPhotoMatchQuery(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-xs ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />

              <div className="flex flex-wrap gap-1.5">
                {QUICK_DISH_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setPhotoMatchQuery(chip)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      photoMatchQuery.toLowerCase() === chip.toLowerCase()
                        ? 'bg-emerald-600 text-white'
                        : darkMode
                          ? 'bg-slate-900 text-slate-300 hover:bg-slate-700'
                          : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {photoMatchedProducts.map((prod) => (
                  <button
                    key={prod.barcode}
                    type="button"
                    onClick={() => {
                      setScannedProduct(prod);
                      setScannedWeight(prod.defaultWeight);
                      setBarcodeQuery(prod.name);
                      onShowToast(`✅ Обрано "${prod.name}" — відкорегуйте вагу та додайте`);
                      scannedCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className={`w-full p-2 rounded-xl border text-left flex justify-between items-center text-xs transition-all ${
                      darkMode
                        ? 'bg-slate-900/70 border-slate-700 hover:border-emerald-500'
                        : 'bg-white border-slate-200 hover:border-emerald-500'
                    }`}
                  >
                    <span className="font-semibold">{prod.name}</span>
                    <span className="text-emerald-400 font-bold ml-2 whitespace-nowrap">
                      {prod.caloriesPer100g} ккал / 100г
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        </div>

        {/* Right Column: Dish Database + Separate AI Analysis card */}
        <div className="space-y-6">
          {/* Card 3: Separate Dish Database Block */}
          <div
            className={`p-6 rounded-3xl border shadow-xl space-y-4 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg">База страв</h3>
                <p className="text-xs text-slate-400">Готові страви, інгредієнти та продукти</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'Усі' },
                { id: 'dish', label: 'Страви' },
                { id: 'ingredient', label: 'Інгредієнти' },
                { id: 'product', label: 'Продукти' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatalogFilter(f.id as 'all' | 'dish' | 'ingredient' | 'product')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    catalogFilter === f.id
                      ? 'bg-teal-600 text-white'
                      : darkMode
                        ? 'bg-slate-800 text-slate-400 hover:text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {filteredProducts.length === 0 ? (
                <p className="text-center py-4 text-xs text-slate-400">
                  {catalogFilter === 'ingredient'
                    ? 'Ще немає збережених інгредієнтів. Відскануйте продукт і натисніть «Як інгредієнт».'
                    : 'Нічого не знайдено.'}
                </p>
              ) : (
                filteredProducts.map((prod) => (
                  <div
                    key={prod.barcode}
                    className={`w-full p-2.5 rounded-xl border flex justify-between items-center gap-2 text-xs transition-all ${
                      darkMode
                        ? 'bg-slate-800/50 border-slate-700 hover:border-teal-500'
                        : 'bg-slate-50 border-slate-200 hover:border-teal-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setBarcodeQuery(prod.kind === 'dish' || prod.kind === 'ingredient' ? prod.name : prod.barcode);
                        setScannedProduct(prod);
                        setScannedWeight(prod.defaultWeight);
                        scannedCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <span className="font-semibold block truncate">{prod.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {prod.kind === 'ingredient'
                          ? 'Інгредієнт'
                          : prod.isCustom
                            ? 'Власна страва'
                            : prod.kind === 'dish'
                              ? 'Готова страва'
                              : prod.barcode}{' '}
                        {prod.brand ? `• ${prod.brand}` : ''}
                      </span>
                    </button>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-teal-400 font-bold whitespace-nowrap">
                        {prod.caloriesPer100g} ккал/100г
                      </span>
                      {prod.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomProduct(prod.barcode)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                          aria-label={`Видалити ${prod.name}`}
                          title="Видалити зі збережених"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Card 4: Separate AI Analysis Card */}
          <div
            ref={aiCardRef}
            className={`p-6 rounded-3xl border shadow-xl space-y-5 ${
              darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-violet-500/20 text-violet-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg">Допомога ШІ</h3>
                <p className="text-xs text-slate-400">
                  {staticAiUnavailable
                    ? 'Швидкий пошук страви за назвою'
                    : 'Опишіть страву текстом або перегляньте результат фото'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400">
                {staticAiUnavailable ? 'Швидкий пошук страви за назвою:' : 'Опишіть страву текстом для ШІ:'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Наприклад: тарілка борщу з куркою 350г..."
                  value={foodDescription}
                  onChange={(e) => setFoodDescription(e.target.value)}
                  className={`flex-1 min-w-0 px-4 py-2.5 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
                <button
                  onClick={() => {
                    if (staticAiUnavailable) {
                      setBarcodeQuery(foodDescription.trim());
                      setPhotoMatchQuery(foodDescription.trim());
                      setShowPhotoFallbackMatcher(true);
                      handleBarcodeSearch(foodDescription);
                    } else {
                      analyzeFoodWithAI(undefined, foodDescription);
                    }
                  }}
                  disabled={isAnalyzing || !foodDescription.trim()}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm disabled:opacity-50 shrink-0"
                >
                  {staticAiUnavailable ? 'Знайти' : 'Визначити'}
                </button>
              </div>
            </div>

            {isAnalyzing && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center text-emerald-400 flex items-center justify-center gap-3">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span className="font-medium text-sm">Аналізуємо харчову цінність страви...</span>
              </div>
            )}

            {aiAnalysisResult && (
              <div
                className={`p-5 rounded-2xl border space-y-4 ${
                  darkMode ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-emerald-50 border-emerald-300'
                }`}
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Розпізнано камерою
                    </span>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="font-black text-emerald-400 text-2xl">{adjustedAi.calories}</span>
                    <span className="text-xs text-slate-400 block">ккал</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 mb-1 block">Власна назва:</label>
                  <input
                    type="text"
                    value={aiCustomName}
                    onChange={(e) => setAiCustomName(e.target.value)}
                    placeholder="Введіть назву продукту або страви"
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm font-semibold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">Корегувати вагу порції (г):</label>
                    <span className="text-xs text-slate-400">Оцінка: {aiAnalysisResult.weightGrams}г</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAiAdjustedWeight(Math.max(10, aiAdjustedWeight - 50))}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                    >
                      -50
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiAdjustedWeight(Math.max(1, aiAdjustedWeight - 10))}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={aiAdjustedWeight}
                      onChange={(e) => setAiAdjustedWeight(toFiniteNumber(e.target.value, 1, 1))}
                      className={`w-24 text-center py-2 rounded-xl border font-bold text-base ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setAiAdjustedWeight(aiAdjustedWeight + 10)}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiAdjustedWeight(aiAdjustedWeight + 50)}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                    >
                      +50
                    </button>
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
                    onChange={(e) => setAiMealCategory(e.target.value)}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {mealSections.length > 0 ? (
                      mealSections.map((section) => (
                        <option key={section.id} value={section.id}>
                          {section.title}
                        </option>
                      ))
                    ) : (
                      <option value="lunch">Обід</option>
                    )}
                  </select>
                  <button
                    onClick={addAiResultToDiary}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/30"
                  >
                    Додати {aiAdjustedWeight} г в щоденник
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => saveAiResultAs('dish')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      darkMode
                        ? 'bg-slate-800 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                        : 'bg-white border-emerald-400 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>Як готову страву</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => saveAiResultAs('ingredient')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      darkMode
                        ? 'bg-slate-800 border-amber-500/40 text-amber-300 hover:bg-amber-500/15'
                        : 'bg-white border-amber-400 text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>Як інгредієнт</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compose dish button placed below all cards, full width on mobile and wider on desktop */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => setShowDishBuilder(true)}
          className={`w-full sm:w-auto sm:min-w-[300px] px-10 py-3.5 rounded-2xl border font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-md transition-all ${
            darkMode
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
              : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
          }`}
        >
          <ChefHat className="w-5 h-5" />
          <span>Скласти страву</span>
        </button>
      </div>

      {showLiveCamera && (
        <ModalPortal onClose={stopCamera}>
          <div className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/95 flex flex-col items-center justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] overflow-hidden overscroll-none">
            <div className="w-full max-w-lg flex justify-between items-center text-white shrink-0">
              <h3 className="font-bold text-base sm:text-lg truncate pr-2">
                {cameraMode === 'food' ? '📷 Зйомка страви камерою' : '📦 Сканування штрих-коду'}
              </h3>
              <button
                type="button"
                onClick={stopCamera}
                className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600 transition-colors shrink-0"
                aria-label="Закрити камеру"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 min-h-0 w-full max-w-lg flex items-center justify-center">
              <div className="relative h-full w-full max-h-[68dvh] rounded-3xl overflow-hidden border-2 border-emerald-500 bg-black shadow-2xl">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                {cameraMode === 'barcode' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4">
                    <div className="w-3/4 h-32 border-2 border-dashed border-teal-400 rounded-2xl flex items-center justify-center">
                      <span className="bg-slate-900/85 text-teal-300 px-3 py-1.5 rounded-lg text-xs font-bold text-center">
                        Наведіть на штрих-код (автосканування працює без інтернету)
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="w-full max-w-lg flex gap-3 shrink-0">
              <button
                type="button"
                onClick={capturePhoto}
                className="flex-1 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-500/40 flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" /> Зробити знімок
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="px-5 py-3.5 rounded-2xl bg-slate-800 text-slate-300 font-bold text-sm hover:bg-slate-700 shrink-0"
              >
                Скасувати
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {showDishBuilder && (
        <DishBuilderModal
          darkMode={darkMode}
          allProducts={allProducts}
          mealSections={mealSections}
          onClose={() => setShowDishBuilder(false)}
          onSaveDish={(dish) => onSaveCustomProduct(dish)}
          onSaveAndAddMeal={(dish, meal) => {
            onSaveCustomProduct(dish);
            onAddMeal(meal);
          }}
        />
      )}
    </div>
  );
};

export default ScannerTab;
