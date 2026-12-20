import React, { useState } from 'react';
import { MealItem, MealSection, toFiniteNumber } from '../types';

interface AddMealModalProps {
  darkMode: boolean;
  mealSections: MealSection[];
  initialCategory: string;
  onClose: () => void;
  onAdd: (meal: Omit<MealItem, 'id' | 'date' | 'time'>) => void;
}

const AddMealModal: React.FC<AddMealModalProps> = ({
  darkMode,
  mealSections,
  initialCategory,
  onClose,
  onAdd,
}) => {
  const defaultCategory = mealSections.some((s) => s.id === initialCategory)
    ? initialCategory
    : mealSections[0]?.id || 'breakfast';

  const [category, setCategory] = useState<string>(defaultCategory);
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('200');
  const [calories, setCalories] = useState('300');
  const [protein, setProtein] = useState('15');
  const [fat, setFat] = useState('10');
  const [carbs, setCarbs] = useState('35');

  const handleSubmit = (e: React.FormEvent) => {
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className={`animate-scaleIn w-full max-w-lg p-6 sm:p-8 rounded-3xl border shadow-2xl ${
          darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">Додати страву до щоденника</h3>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white" aria-label="Закрити">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 font-semibold text-sm"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
            >
              Додати страву
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddMealModal;
