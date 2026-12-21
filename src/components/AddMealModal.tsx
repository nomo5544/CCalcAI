import React, { useMemo, useState } from 'react';
import { ArrowLeft, Camera, Minus, PencilLine, Plus, Search, X } from 'lucide-react';
import { PRODUCTS_DB, ProductItem } from '../data/products';
import { MealItem, MealSection, toFiniteNumber } from '../types';
import ModalPortal from './ModalPortal';

interface AddMealModalProps {
  darkMode: boolean;
  mealSections: MealSection[];
  customProducts?: ProductItem[];
  initialCategory: string;
  onClose: () => void;
  onOpenCamera: () => void;
  onAdd: (meal: Omit<MealItem, 'id' | 'date' | 'time'>) => void;
}

const AddMealModal: React.FC<AddMealModalProps> = ({
  darkMode,
  mealSections,
  customProducts = [],
  initialCategory,
  onClose,
  onOpenCamera,
  onAdd,
}) => {
  const defaultCategory = mealSections.some((s) => s.id === initialCategory)
    ? initialCategory
    : mealSections[0]?.id || 'breakfast';

  const [mode, setMode] = useState<'list' | 'manual'>('list');
  const [category, setCategory] = useState<string>(defaultCategory);

  // Ready-made catalog state
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'dish' | 'ingredient' | 'all' | 'product'>('dish');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [selectedWeight, setSelectedWeight] = useState<string>('100');

  // Manual form state
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('200');
  const [calories, setCalories] = useState('300');
  const [protein, setProtein] = useState('15');
  const [fat, setFat] = useState('10');
  const [carbs, setCarbs] = useState('35');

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

  const filteredProducts = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (catalogFilter !== 'all' && (p.kind || 'product') !== catalogFilter) return false;
      if (!trimmed) return true;
      return (
        p.name.toLowerCase().includes(trimmed) ||
        (p.brand && p.brand.toLowerCase().includes(trimmed)) ||
        p.barcode.includes(trimmed)
      );
    });
  }, [allProducts, searchQuery, catalogFilter]);

  const numericSelectedWeight = toFiniteNumber(selectedWeight, 0, 0);
  const adjustedMacros = useMemo(() => {
    if (!selectedProduct) return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    const factor = numericSelectedWeight / 100;
    return {
      calories: Math.round(selectedProduct.caloriesPer100g * factor),
      protein: Math.round(selectedProduct.proteinPer100g * factor * 10) / 10,
      fat: Math.round(selectedProduct.fatPer100g * factor * 10) / 10,
      carbs: Math.round(selectedProduct.carbsPer100g * factor * 10) / 10,
    };
  }, [selectedProduct, numericSelectedWeight]);

  const handleAddProduct = () => {
    if (!selectedProduct) return;
    const finalWeight = Math.max(1, numericSelectedWeight || selectedProduct.defaultWeight);
    const factor = finalWeight / 100;
    onAdd({
      category,
      name:
        selectedProduct.kind === 'dish' || !selectedProduct.brand
          ? selectedProduct.name
          : `${selectedProduct.name} (${selectedProduct.brand})`,
      weight: finalWeight,
      calories: Math.round(selectedProduct.caloriesPer100g * factor),
      protein: Math.round(selectedProduct.proteinPer100g * factor * 10) / 10,
      fat: Math.round(selectedProduct.fatPer100g * factor * 10) / 10,
      carbs: Math.round(selectedProduct.carbsPer100g * factor * 10) / 10,
    });
  };

  const handleSubmitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({
      category,
      name: name.trim(),
      weight: toFiniteNumber(weight, 100, 1),
      calories: toFiniteNumber(calories, 0, 0),
      protein: toFiniteNumber(protein, 0, 0),
      fat: toFiniteNumber(fat, 0, 0),
      carbs: toFiniteNumber(carbs, 0, 0),
    });
  };

  const stepWeight = (delta: number) => {
    const next = Math.max(1, (numericSelectedWeight || 0) + delta);
    setSelectedWeight(String(next));
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`animate-scaleIn my-auto w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[88dvh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between gap-2 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-2 min-w-0">
            {mode === 'manual' && (
              <button
                type="button"
                onClick={() => setMode('list')}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
                aria-label="Назад до списку страв"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h3 className="text-lg font-bold truncate">
              {mode === 'manual' ? 'Додати страву вручну' : 'Додати страву'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {mode === 'list' ? (
            <>
              {/* Quick Actions: Camera & Manual */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
                >
                  <Camera className="w-4 h-4" />
                  <span>Камера</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('manual')}
                  className={`py-3 px-4 rounded-2xl border font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                      : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  <PencilLine className="w-4 h-4 text-emerald-400" />
                  <span>Додати вручну</span>
                </button>
              </div>

              {/* Target Meal Card Select */}
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Прийом їжі</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {mealSections.length > 0 ? (
                    mealSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.title}
                      </option>
                    ))
                  ) : (
                    <option value="breakfast">Сніданок</option>
                  )}
                </select>
              </div>

              {/* Selected Dish Weight Adjustment Card */}
              {selectedProduct && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 animate-scaleIn ${
                    darkMode ? 'bg-emerald-950/35 border-emerald-500/40' : 'bg-emerald-50 border-emerald-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm truncate">{selectedProduct.name}</h4>
                      <span className="text-[11px] text-slate-400">
                        На 100г: {selectedProduct.caloriesPer100g} ккал
                      </span>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="font-black text-emerald-400 text-xl">{adjustedMacros.calories}</span>
                      <span className="text-[11px] text-slate-400 block">ккал</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => stepWeight(-50)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                    >
                      -50
                    </button>
                    <button
                      type="button"
                      onClick={() => stepWeight(-10)}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                      aria-label="Зменшити на 10 г"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={selectedWeight}
                      onChange={(e) => setSelectedWeight(e.target.value)}
                      className={`flex-1 min-w-[64px] text-center py-1.5 rounded-xl border font-bold text-sm ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => stepWeight(10)}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white"
                      aria-label="Збільшити на 10 г"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepWeight(50)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                    >
                      +50
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
                    <div className="p-1.5 rounded-lg bg-slate-800/60 text-blue-300">Б: {adjustedMacros.protein}г</div>
                    <div className="p-1.5 rounded-lg bg-slate-800/60 text-amber-300">Ж: {adjustedMacros.fat}г</div>
                    <div className="p-1.5 rounded-lg bg-slate-800/60 text-emerald-300">В: {adjustedMacros.carbs}г</div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      className="px-3.5 py-2 rounded-xl border border-slate-600 text-xs font-semibold"
                    >
                      Скасувати
                    </button>
                    <button
                      type="button"
                      onClick={handleAddProduct}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/25"
                    >
                      Додати {Math.max(1, numericSelectedWeight || selectedProduct.defaultWeight)} г
                    </button>
                  </div>
                </div>
              )}

              {/* Search & Filter */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="Пошук готової страви або продукту..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">Збережені та готові позиції</span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { id: 'dish', label: 'Страви' },
                      { id: 'ingredient', label: 'Інгредієнти' },
                      { id: 'product', label: 'Продукти' },
                      { id: 'all', label: 'Усі' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCatalogFilter(f.id as 'dish' | 'ingredient' | 'all' | 'product')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                          catalogFilter === f.id
                            ? 'bg-emerald-600 text-white'
                            : darkMode
                              ? 'bg-slate-800 text-slate-400 hover:text-white'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dish List */}
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {filteredProducts.length === 0 ? (
                  <div className="text-center py-6 text-slate-400 text-xs">
                    Нічого не знайдено. Спробуйте іншу назву або додайте вручну.
                  </div>
                ) : (
                  filteredProducts.map((prod) => {
                    const isSelected = selectedProduct?.barcode === prod.barcode;
                    return (
                      <button
                        key={prod.barcode}
                        type="button"
                        onClick={() => {
                          setSelectedProduct(prod);
                          setSelectedWeight(String(prod.defaultWeight));
                        }}
                        className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition-all ${
                          isSelected
                            ? darkMode
                              ? 'bg-emerald-950/40 border-emerald-500'
                              : 'bg-emerald-50 border-emerald-500'
                            : darkMode
                              ? 'bg-slate-800/50 border-slate-700/70 hover:border-emerald-500/50'
                              : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-sm block truncate">{prod.name}</span>
                          <span className="text-[11px] text-slate-400">
                            {prod.kind === 'ingredient'
                              ? 'Інгредієнт'
                              : prod.isCustom
                                ? 'Власна страва'
                                : prod.kind === 'dish'
                                  ? 'Готова страва'
                                  : prod.brand || 'Продукт'}{' '}
                            • {prod.defaultWeight} г • Б:{prod.proteinPer100g} Ж:{prod.fatPer100g} В:{prod.carbsPer100g}
                          </span>
                        </div>
                        <span className="font-bold text-emerald-400 whitespace-nowrap flex-shrink-0">
                          {prod.caloriesPer100g} ккал / 100г
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmitManual} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Прийом їжі</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {mealSections.length > 0 ? (
                    mealSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.title}
                      </option>
                    ))
                  ) : (
                    <option value="breakfast">Сніданок</option>
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Назва страви / продукту</label>
                <input
                  type="text"
                  required
                  placeholder="Наприклад: Омега-3 салат"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Вага (г)</label>
                  <input
                    type="number"
                    min={1}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Калорії (ккал)</label>
                  <input
                    type="number"
                    min={0}
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Білки (г)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Жири (г)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Вуглеводи (г)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 font-semibold text-sm"
                >
                  Назад
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
                >
                  Додати страву
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default AddMealModal;
