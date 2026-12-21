import React, { useMemo, useState } from 'react';
import { ChefHat, Minus, Plus, Search, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { ProductItem } from '../data/products';
import { MealItem, MealSection, toFiniteNumber } from '../types';
import ModalPortal from './ModalPortal';

interface SelectedIngredient {
  product: ProductItem;
  weight: number;
}

interface DishBuilderModalProps {
  darkMode: boolean;
  allProducts: ProductItem[];
  mealSections: MealSection[];
  onClose: () => void;
  onSaveDish: (dish: ProductItem) => void;
  onSaveAndAddMeal: (dish: ProductItem, meal: Omit<MealItem, 'id' | 'date' | 'time'>) => void;
}

export const DishBuilderModal: React.FC<DishBuilderModalProps> = ({
  darkMode,
  allProducts,
  mealSections,
  onClose,
  onSaveDish,
  onSaveAndAddMeal,
}) => {
  const [dishName, setDishName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ingredient' | 'all'>('ingredient');
  const [selected, setSelected] = useState<SelectedIngredient[]>([]);
  const [targetCategory, setTargetCategory] = useState<string>(mealSections[0]?.id || 'lunch');

  const savedIngredientsCount = useMemo(
    () => allProducts.filter((p) => p.kind === 'ingredient').length,
    [allProducts]
  );

  const effectiveFilter = savedIngredientsCount === 0 && sourceFilter === 'ingredient' ? 'all' : sourceFilter;

  const availableProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (effectiveFilter === 'ingredient' && p.kind !== 'ingredient') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        p.barcode.includes(q)
      );
    });
  }, [allProducts, effectiveFilter, searchQuery]);

  const totals = useMemo(() => {
    let weight = 0;
    let calories = 0;
    let protein = 0;
    let fat = 0;
    let carbs = 0;
    for (const item of selected) {
      const f = Math.max(0, item.weight) / 100;
      weight += Math.max(0, item.weight);
      calories += item.product.caloriesPer100g * f;
      protein += item.product.proteinPer100g * f;
      fat += item.product.fatPer100g * f;
      carbs += item.product.carbsPer100g * f;
    }
    const per100Factor = weight > 0 ? 100 / weight : 0;
    return {
      weight: Math.round(weight),
      calories: Math.round(calories),
      protein: Math.round(protein * 10) / 10,
      fat: Math.round(fat * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      caloriesPer100g: Math.round(calories * per100Factor),
      proteinPer100g: Math.round(protein * per100Factor * 10) / 10,
      fatPer100g: Math.round(fat * per100Factor * 10) / 10,
      carbsPer100g: Math.round(carbs * per100Factor * 10) / 10,
    };
  }, [selected]);

  const addIngredient = (product: ProductItem) => {
    setSelected((prev) => {
      const existing = prev.find((i) => i.product.barcode === product.barcode);
      if (existing) {
        return prev.map((i) =>
          i.product.barcode === product.barcode
            ? { ...i, weight: i.weight + product.defaultWeight }
            : i
        );
      }
      return [...prev, { product, weight: product.defaultWeight || 100 }];
    });
  };

  const updateIngredientWeight = (barcode: string, weight: number) => {
    const clean = Math.max(1, Math.round(weight));
    setSelected((prev) =>
      prev.map((i) => (i.product.barcode === barcode ? { ...i, weight: clean } : i))
    );
  };

  const removeIngredient = (barcode: string) => {
    setSelected((prev) => prev.filter((i) => i.product.barcode !== barcode));
  };

  const buildDishObject = (): ProductItem | null => {
    const cleanName = dishName.trim();
    if (!cleanName || selected.length === 0 || totals.weight <= 0) return null;
    return {
      barcode: `custom-dish-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      brand: 'Власна страва',
      kind: 'dish',
      caloriesPer100g: totals.caloriesPer100g,
      proteinPer100g: totals.proteinPer100g,
      fatPer100g: totals.fatPer100g,
      carbsPer100g: totals.carbsPer100g,
      defaultWeight: totals.weight,
      isCustom: true,
      ingredients: selected.map((i) => ({ name: i.product.name, weight: i.weight })),
    };
  };

  const canSave = dishName.trim().length > 0 && selected.length > 0 && totals.weight > 0;

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`animate-scaleIn my-auto w-full max-w-xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-3 ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0">
              <ChefHat className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold truncate">Конструктор страви</h3>
              <p className="text-xs text-slate-400">Зберіть страву з інгредієнтів та збережіть</p>
            </div>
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

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Dish Name */}
          <div>
            <label className="text-xs font-semibold text-slate-400 mb-1 block">Назва нової страви</label>
            <input
              type="text"
              placeholder="Наприклад: Вівсянка з йогуртом і бананом"
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          {/* Selected Ingredients & Totals */}
          {selected.length > 0 && (
            <div
              className={`p-4 rounded-2xl border space-y-3 ${
                darkMode ? 'bg-emerald-950/25 border-emerald-500/35' : 'bg-emerald-50/70 border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">
                  Обрані інгредієнти ({selected.length})
                </span>
                <span className="text-xs font-bold tabular-nums">
                  Разом: {totals.weight} г • <span className="text-emerald-400">{totals.calories} ккал</span>
                </span>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {selected.map(({ product, weight }) => {
                  const kcal = Math.round((product.caloriesPer100g * weight) / 100);
                  return (
                    <div
                      key={product.barcode}
                      className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                        darkMode ? 'bg-slate-900/70 border-slate-700/80' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold block truncate">{product.name}</span>
                        <span className="text-[11px] text-slate-400">{kcal} ккал</span>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => updateIngredientWeight(product.barcode, weight - 10)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                          aria-label="Зменшити вагу на 10 г"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={weight}
                          onChange={(e) =>
                            updateIngredientWeight(product.barcode, toFiniteNumber(e.target.value, 1, 1))
                          }
                          className={`w-16 text-center py-1 rounded-lg border font-bold text-xs ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                          }`}
                        />
                        <span className="text-[11px] text-slate-400">г</span>
                        <button
                          type="button"
                          onClick={() => updateIngredientWeight(product.barcode, weight + 10)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                          aria-label="Збільшити вагу на 10 г"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeIngredient(product.barcode)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                          aria-label="Прибрати інгредієнт"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
                <div className="p-2 rounded-xl bg-slate-800/60 text-blue-300">Б: {totals.protein}г</div>
                <div className="p-2 rounded-xl bg-slate-800/60 text-amber-300">Ж: {totals.fat}г</div>
                <div className="p-2 rounded-xl bg-slate-800/60 text-emerald-300">В: {totals.carbs}г</div>
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                На 100 г страви: {totals.caloriesPer100g} ккал (Б:{totals.proteinPer100g} Ж:{totals.fatPer100g} В:{totals.carbsPer100g})
              </p>
            </div>
          )}

          {/* Pick Ingredients */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-400">Додати інгредієнти:</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setSourceFilter('ingredient')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    effectiveFilter === 'ingredient'
                      ? 'bg-amber-600 text-white'
                      : darkMode
                        ? 'bg-slate-800 text-slate-400 hover:text-white'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Інгредієнти ({savedIngredientsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSourceFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    effectiveFilter === 'all'
                      ? 'bg-amber-600 text-white'
                      : darkMode
                        ? 'bg-slate-800 text-slate-400 hover:text-white'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Усі продукти
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                placeholder="Пошук інгредієнта..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {availableProducts.length === 0 ? (
                <p className="text-center py-5 text-xs text-slate-400">
                  Нічого не знайдено. Оберіть «Усі продукти» або збережіть інгредієнт після сканування.
                </p>
              ) : (
                availableProducts.slice(0, 30).map((prod) => (
                  <button
                    key={prod.barcode}
                    type="button"
                    onClick={() => addIngredient(prod)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition-all ${
                      darkMode
                        ? 'bg-slate-800/50 border-slate-700/80 hover:border-amber-500/60'
                        : 'bg-slate-50 border-slate-200 hover:border-amber-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold block truncate">{prod.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {prod.kind === 'ingredient' ? 'Інгредієнт' : prod.brand || 'Продукт'} • {prod.caloriesPer100g} ккал/100г
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 font-bold whitespace-nowrap flex items-center gap-1 flex-shrink-0">
                      <Plus className="w-3.5 h-3.5" /> Додати
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Save Actions */}
          <div className="space-y-2.5 pt-2 border-t border-slate-700/40">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-400 whitespace-nowrap">Прийом їжі:</label>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className={`flex-1 px-3 py-2 rounded-xl border text-xs font-semibold ${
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
                  <option value="lunch">Обід</option>
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canSave}
                onClick={() => {
                  const dish = buildDishObject();
                  if (!dish) return;
                  onSaveDish(dish);
                  onClose();
                }}
                className={`py-2.5 px-4 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-45 transition-all ${
                  darkMode
                    ? 'bg-slate-800 border-amber-500/50 text-amber-300 hover:bg-amber-500/15'
                    : 'bg-amber-50 border-amber-400 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>Зберегти як страву</span>
              </button>

              <button
                type="button"
                disabled={!canSave}
                onClick={() => {
                  const dish = buildDishObject();
                  if (!dish) return;
                  onSaveAndAddMeal(dish, {
                    category: targetCategory,
                    name: dish.name,
                    weight: totals.weight,
                    calories: totals.calories,
                    protein: totals.protein,
                    fat: totals.fat,
                    carbs: totals.carbs,
                  });
                  onClose();
                }}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-45 shadow-lg shadow-emerald-600/25 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Зберегти і в щоденник</span>
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};

export default DishBuilderModal;
