export type TabId = 'diary' | 'scanner' | 'weight' | 'coach' | 'user' | 'support';

export interface MealItem {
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

export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  status: string;
  date: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export const CATEGORY_LABELS: Record<MealItem['category'], string> = {
  breakfast: 'Сніданок',
  lunch: 'Обід',
  dinner: 'Вечеря',
  snack: 'Перекус',
};

export const getTodayISO = (): string => new Date().toISOString().split('T')[0];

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

export function sanitizeMeals(raw: unknown): MealItem[] {
  if (!Array.isArray(raw)) return [];
  const validCategories = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((m, idx) => ({
      id: typeof m.id === 'string' && m.id ? m.id : `meal-${idx}-${Date.now()}`,
      date: typeof m.date === 'string' && m.date ? m.date : undefined,
      category: validCategories.has(String(m.category))
        ? (m.category as MealItem['category'])
        : 'snack',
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
