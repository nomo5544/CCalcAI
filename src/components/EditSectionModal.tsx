import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { MealItem, MealSection, toFiniteNumber } from '../types';
import ModalPortal from './ModalPortal';

interface EditSectionModalProps {
  darkMode: boolean;
  section: MealSection;
  items: MealItem[];
  allowDeleteSection?: boolean;
  onClose: () => void;
  onAddMeal: () => void;
  onUpdateMeal: (meal: MealItem) => void;
  onDeleteMeal: (id: string) => void;
  onDeleteSection: () => void;
}

const EditSectionModal: React.FC<EditSectionModalProps> = ({
  darkMode,
  section,
  items,
  allowDeleteSection = true,
  onClose,
  onAddMeal,
  onUpdateMeal,
  onDeleteMeal,
  onDeleteSection,
}) => {
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [confirmDeleteCard, setConfirmDeleteCard] = useState(false);

  const startEditMeal = (item: MealItem) => {
    setEditingMealId(item.id);
    setEditName(item.name);
    setEditWeight(String(item.weight));
    setEditCalories(String(item.calories));
    setEditProtein(String(item.protein));
    setEditFat(String(item.fat));
    setEditCarbs(String(item.carbs));
  };

  const saveEditMeal = (item: MealItem) => {
    if (!editName.trim()) return;
    onUpdateMeal({
      ...item,
      name: editName.trim(),
      weight: toFiniteNumber(editWeight, item.weight, 1),
      calories: toFiniteNumber(editCalories, 0, 0),
      protein: toFiniteNumber(editProtein, 0, 0),
      fat: toFiniteNumber(editFat, 0, 0),
      carbs: toFiniteNumber(editCarbs, 0, 0),
    });
    setEditingMealId(null);
  };

  const totalCalories = items.reduce((acc, m) => acc + m.calories, 0);

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-50 h-[100dvh] w-screen bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`animate-scaleIn my-auto w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[88dvh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between gap-3 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="min-w-0">
            <h3 className="text-lg font-bold truncate">{section.title}</h3>
            <p className="text-xs text-slate-400">
              Редагування картки • <strong className="text-emerald-400">{totalCalories} ккал</strong>
            </p>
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
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddMeal();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all"
          >
            <Plus className="w-4 h-4" /> Додати страву
          </button>

          {items.length === 0 ? (
            <div className="text-center py-6 text-slate-500 text-sm border-2 border-dashed border-slate-700/60 rounded-2xl">
              У цій картці ще немає страв
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const isEditing = editingMealId === item.id;
                if (isEditing) {
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        darkMode ? 'bg-slate-800/70 border-emerald-500/40' : 'bg-emerald-50/60 border-emerald-300'
                      }`}
                    >
                      <div>
                        <label className="text-[11px] font-semibold text-slate-400 block mb-1">Назва страви</label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className={`w-full px-3 py-2 rounded-xl border text-sm ${
                            darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Вага (г)</label>
                          <input
                            type="number"
                            min={1}
                            value={editWeight}
                            onChange={(e) => setEditWeight(e.target.value)}
                            className={`w-full px-3 py-2 rounded-xl border text-sm ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Калорії (ккал)</label>
                          <input
                            type="number"
                            min={0}
                            value={editCalories}
                            onChange={(e) => setEditCalories(e.target.value)}
                            className={`w-full px-3 py-2 rounded-xl border text-sm ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Білки (г)</label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={editProtein}
                            onChange={(e) => setEditProtein(e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-xl border text-xs ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Жири (г)</label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={editFat}
                            onChange={(e) => setEditFat(e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-xl border text-xs ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Вуглеводи (г)</label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={editCarbs}
                            onChange={(e) => setEditCarbs(e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-xl border text-xs ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingMealId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-600 text-xs font-semibold"
                        >
                          Скасувати
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditMeal(item)}
                          disabled={!editName.trim()}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" /> Зберегти
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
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
                        <span>{item.calories} ккал</span>
                        <span>•</span>
                        <span>Б:{item.protein} Ж:{item.fat} В:{item.carbs}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditMeal(item)}
                        className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                        title="Редагувати страву"
                        aria-label={`Редагувати страву ${item.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMeal(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Видалити страву"
                        aria-label={`Видалити страву ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Delete Card */}
        {allowDeleteSection && (
          <div className={`px-6 py-4 border-t ${darkMode ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50/70'}`}>
            {!confirmDeleteCard ? (
              <button
                type="button"
                onClick={() => {
                  if (items.length > 0) {
                    setConfirmDeleteCard(true);
                  } else {
                    onDeleteSection();
                    onClose();
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" /> Видалити картку
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-amber-400 text-center">
                  У цій картці є страви. Вони залишаться в історії харчування.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCard(false)}
                    className={`flex-1 py-2 rounded-xl border text-xs font-semibold ${
                      darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Скасувати
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSection();
                      onClose();
                    }}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    Так, видалити
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </ModalPortal>
  );
};

export default EditSectionModal;
