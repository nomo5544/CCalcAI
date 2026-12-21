import { ProductItem } from './data/products';

export const APP_VERSION = '0.9.3-beta.31';

export type TabId = 'diary' | 'scanner' | 'weight' | 'coach' | 'user';

export interface MealSection {
  id: string;
  title: string;
  desc: string;
}

export interface MealItem {
  id: string;
  date?: string;
  category: string;
  name: string;
  weight: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  time: string;
}

export interface WeightEntry {
  date: string;
  weight: number;
  bodyFat?: number;
}

export interface UserProfile {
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

export interface MealPlan {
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

export interface AiFoodResult {
  name: string;
  weightGrams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  ingredients?: string[];
  advice?: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export const DEFAULT_MEAL_SECTIONS: MealSection[] = [
  { id: 'breakfast', title: '🍳 Сніданок', desc: 'Енергія на весь ранок' },
  { id: 'lunch', title: '🍲 Обід', desc: 'Основний прийом їжі' },
  { id: 'dinner', title: '🥗 Вечеря', desc: 'Легкі протеїни та овочі' },
  { id: 'snack', title: '🍎 Перекус', desc: 'Протягом дня' },
];

export const CATEGORY_LABELS: Record<string, string> = {
  breakfast: 'Сніданок',
  lunch: 'Обід',
  dinner: 'Вечеря',
  snack: 'Перекус',
};

export const toLocalISO = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayISO = (): string => toLocalISO(new Date());

export const toFiniteNumber = (val: unknown, fallback: number, min = 0): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, num);
};

export const DEFAULT_PROFILE: UserProfile = {
  id: 'default-user',
  name: 'Олег',
  age: 28,
  gender: 'male',
  height: 180,
  initialWeight: 79.5,
  weight: 78,
  targetWeight: 74,
  activityLevel: 'moderate',
  goal: 'lose',
  calorieTarget: 2200,
  proteinTarget: 150,
  fatTarget: 70,
  carbsTarget: 220,
};

export function sanitizeProfile(raw: unknown, idx = 0): UserProfile {
  const p = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<UserProfile>;
  const weight = toFiniteNumber(p.weight, DEFAULT_PROFILE.weight, 20);
  const initialWeight = toFiniteNumber(p.initialWeight, weight, 20);
  return {
    id: typeof p.id === 'string' && p.id.trim() ? p.id : `profile-${idx + 1}`,
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : DEFAULT_PROFILE.name,
    age: toFiniteNumber(p.age, DEFAULT_PROFILE.age, 10),
    gender: p.gender === 'female' ? 'female' : 'male',
    height: toFiniteNumber(p.height, DEFAULT_PROFILE.height, 100),
    initialWeight,
    weight,
    targetWeight: toFiniteNumber(p.targetWeight, DEFAULT_PROFILE.targetWeight, 20),
    activityLevel: ['sedentary', 'light', 'moderate', 'active', 'very_active'].includes(String(p.activityLevel))
      ? (p.activityLevel as UserProfile['activityLevel'])
      : DEFAULT_PROFILE.activityLevel,
    goal: ['lose', 'maintain', 'gain'].includes(String(p.goal))
      ? (p.goal as UserProfile['goal'])
      : DEFAULT_PROFILE.goal,
    calorieTarget: toFiniteNumber(p.calorieTarget, DEFAULT_PROFILE.calorieTarget, 800),
    proteinTarget: toFiniteNumber(p.proteinTarget, DEFAULT_PROFILE.proteinTarget, 10),
    fatTarget: toFiniteNumber(p.fatTarget, DEFAULT_PROFILE.fatTarget, 10),
    carbsTarget: toFiniteNumber(p.carbsTarget, DEFAULT_PROFILE.carbsTarget, 10),
  };
}

export function sanitizeMealSections(raw: unknown): MealSection[] {
  if (!Array.isArray(raw)) return DEFAULT_MEAL_SECTIONS;
  const cleaned = raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((s, idx) => ({
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `section-${idx + 1}`,
      title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Прийом їжі',
      desc: typeof s.desc === 'string' ? s.desc.trim() : '',
    }));
  const seen = new Set<string>();
  return cleaned.filter((s) => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });
}

export function sanitizeMeals(raw: unknown): MealItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((m, idx) => ({
      id: typeof m.id === 'string' && m.id ? m.id : `meal-${idx}-${Date.now()}`,
      date: typeof m.date === 'string' && m.date ? m.date : undefined,
      category: typeof m.category === 'string' && m.category.trim() ? m.category.trim() : 'snack',
      name: typeof m.name === 'string' && m.name.trim() ? m.name : 'Страва',
      weight: toFiniteNumber(m.weight, 100, 1),
      calories: toFiniteNumber(m.calories, 0, 0),
      protein: toFiniteNumber(m.protein, 0, 0),
      fat: toFiniteNumber(m.fat, 0, 0),
      carbs: toFiniteNumber(m.carbs, 0, 0),
      time: typeof m.time === 'string' ? m.time : '12:00',
    }));
}

export function sanitizeWeightHistory(raw: unknown): WeightEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is WeightEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as WeightEntry).date === 'string' &&
        Number.isFinite(Number((item as WeightEntry).weight)) &&
        Number((item as WeightEntry).weight) > 0
    )
    .map((item) => ({
      date: item.date,
      weight: Number(item.weight),
      bodyFat: Number.isFinite(Number(item.bodyFat)) ? Number(item.bodyFat) : undefined,
    }));
}

export function sanitizeCustomProducts(raw: unknown): ProductItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((p, idx) => {
      const barcode =
        typeof p.barcode === 'string' && p.barcode.trim()
          ? p.barcode.trim()
          : `custom-${idx}-${Date.now()}`;
      const kind: ProductItem['kind'] =
        p.kind === 'dish' || p.kind === 'ingredient' || p.kind === 'product'
          ? p.kind
          : 'ingredient';
      const ingredients = Array.isArray(p.ingredients)
        ? p.ingredients
            .filter(
              (ing): ing is { name: string; weight: number } =>
                typeof ing === 'object' &&
                ing !== null &&
                typeof (ing as { name?: unknown }).name === 'string' &&
                Number.isFinite(Number((ing as { weight?: unknown }).weight))
            )
            .map((ing) => ({
              name: ing.name.trim(),
              weight: Math.max(1, Number(ing.weight)),
            }))
        : undefined;
      return {
        barcode,
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Власний продукт',
        brand: typeof p.brand === 'string' && p.brand.trim() ? p.brand.trim() : undefined,
        kind,
        caloriesPer100g: Math.round(toFiniteNumber(p.caloriesPer100g, 0, 0) * 10) / 10,
        proteinPer100g: Math.round(toFiniteNumber(p.proteinPer100g, 0, 0) * 10) / 10,
        fatPer100g: Math.round(toFiniteNumber(p.fatPer100g, 0, 0) * 10) / 10,
        carbsPer100g: Math.round(toFiniteNumber(p.carbsPer100g, 0, 0) * 10) / 10,
        defaultWeight: Math.max(1, Math.round(toFiniteNumber(p.defaultWeight, 100, 1))),
        isCustom: true,
        ingredients: ingredients && ingredients.length > 0 ? ingredients : undefined,
      };
    })
    .filter((item) => {
      if (seen.has(item.barcode)) return false;
      seen.add(item.barcode);
      return true;
    });
}

export function stripLeadingEmoji(title: string): string {
  return title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim() || title;
}
