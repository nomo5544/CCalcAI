export interface ProductItem {
  barcode: string;
  name: string;
  brand?: string;
  /** Nutrition values per 100g */
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  defaultWeight: number;
}

export const PRODUCTS_DB: ProductItem[] = [
  { barcode: "4820001234567", name: "Молоко ультрапастеризоване 2.5%", brand: "Селянське", caloriesPer100g: 52, proteinPer100g: 2.9, fatPer100g: 2.5, carbsPer100g: 4.6, defaultWeight: 250 },
  { barcode: "4820007654321", name: "Вівсяні пластівці Classic", brand: "Bruggen", caloriesPer100g: 366, proteinPer100g: 12.0, fatPer100g: 7.0, carbsPer100g: 60.0, defaultWeight: 80 },
  { barcode: "4820009876543", name: "Куряче філе охолоджене", brand: "Наша Ряба", caloriesPer100g: 113, proteinPer100g: 23.6, fatPer100g: 1.9, carbsPer100g: 0.4, defaultWeight: 180 },
  { barcode: "4820005554433", name: "Протеїновий батончик Chocolate", brand: "Power Pro", caloriesPer100g: 350, proteinPer100g: 33.3, fatPer100g: 10.8, carbsPer100g: 30.0, defaultWeight: 60 },
  { barcode: "4820003332211", name: "Грецький йогурт 2%", brand: "Молокія", caloriesPer100g: 65, proteinPer100g: 5.5, fatPer100g: 2.0, carbsPer100g: 6.0, defaultWeight: 200 },
  { barcode: "4820011223344", name: "Сир кисломолочний 5%", brand: "Яготинський", caloriesPer100g: 121, proteinPer100g: 17.0, fatPer100g: 5.0, carbsPer100g: 2.0, defaultWeight: 180 },
  { barcode: "4820022334455", name: "Кефір 2.5%", brand: "Галичина", caloriesPer100g: 50, proteinPer100g: 2.8, fatPer100g: 2.5, carbsPer100g: 4.0, defaultWeight: 250 },
  { barcode: "4820033445566", name: "Крупа гречана ядриця", brand: "Хуторок", caloriesPer100g: 343, proteinPer100g: 12.6, fatPer100g: 3.3, carbsPer100g: 62.1, defaultWeight: 80 },
  { barcode: "4820044556677", name: "Рис басматі довгозернистий", brand: "Жменька", caloriesPer100g: 348, proteinPer100g: 7.5, fatPer100g: 0.6, carbsPer100g: 77.0, defaultWeight: 80 },
  { barcode: "4820055667788", name: "Яйце куряче (1 шт ~55г)", brand: "Ясенсвіт", caloriesPer100g: 155, proteinPer100g: 12.7, fatPer100g: 10.9, carbsPer100g: 0.7, defaultWeight: 110 },
  { barcode: "4820066778899", name: "Хліб цільнозерновий", brand: "Київхліб", caloriesPer100g: 230, proteinPer100g: 8.5, fatPer100g: 2.5, carbsPer100g: 43.0, defaultWeight: 60 },
  { barcode: "4820077889900", name: "Сир твердий Голландський 45%", brand: "Комо", caloriesPer100g: 352, proteinPer100g: 26.0, fatPer100g: 26.8, carbsPer100g: 0.0, defaultWeight: 40 },
  { barcode: "4820088990011", name: "Тунець у власному соку", brand: "Rio Mare", caloriesPer100g: 103, proteinPer100g: 24.0, fatPer100g: 0.8, carbsPer100g: 0.0, defaultWeight: 120 },
  { barcode: "4820099001122", name: "Банан свіжий (без шкірки)", brand: "Еквадор", caloriesPer100g: 89, proteinPer100g: 1.1, fatPer100g: 0.3, carbsPer100g: 22.8, defaultWeight: 120 },
  { barcode: "4820100112233", name: "Яблуко Голден", brand: "Україна", caloriesPer100g: 52, proteinPer100g: 0.3, fatPer100g: 0.2, carbsPer100g: 13.8, defaultWeight: 180 },
  { barcode: "4820111223344", name: "Авокадо Хасс", brand: "Імпорт", caloriesPer100g: 160, proteinPer100g: 2.0, fatPer100g: 14.7, carbsPer100g: 8.5, defaultWeight: 100 },
  { barcode: "4820122334455", name: "Шоколад чорний 78%", brand: "Millennium", caloriesPer100g: 545, proteinPer100g: 9.2, fatPer100g: 41.0, carbsPer100g: 32.0, defaultWeight: 25 },
  { barcode: "4820133445566", name: "Лосось слабосолений філе", brand: "Norven", caloriesPer100g: 202, proteinPer100g: 20.5, fatPer100g: 13.2, carbsPer100g: 0.0, defaultWeight: 100 },
  { barcode: "4820144556677", name: "Мигдаль сирий", brand: "Горіховий дім", caloriesPer100g: 579, proteinPer100g: 21.2, fatPer100g: 49.9, carbsPer100g: 21.6, defaultWeight: 30 },
  { barcode: "5449000000996", name: "Coca-Cola Zero Sugar", brand: "Coca-Cola", caloriesPer100g: 0.3, proteinPer100g: 0.0, fatPer100g: 0.0, carbsPer100g: 0.0, defaultWeight: 330 },
];

export function safeLoadJson<T>(key: string, fallback: T, validator?: (val: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (validator && !validator(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function calculateDailyTargets(params: {
  age: number;
  gender: 'male' | 'female';
  height: number;
  weight: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'lose' | 'maintain' | 'gain';
}) {
  const bmr =
    params.gender === 'male'
      ? 10 * params.weight + 6.25 * params.height - 5 * params.age + 5
      : 10 * params.weight + 6.25 * params.height - 5 * params.age - 161;

  const multipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };

  let tdee = Math.round(bmr * (multipliers[params.activityLevel] || 1.55));
  if (params.goal === 'lose') tdee = Math.max(1200, tdee - 400);
  if (params.goal === 'gain') tdee = tdee + 350;

  const proteinTarget = Math.round(params.weight * (params.goal === 'lose' ? 2.0 : 1.8));
  const fatTarget = Math.round((tdee * 0.27) / 9);
  const carbsTarget = Math.max(50, Math.round((tdee - proteinTarget * 4 - fatTarget * 9) / 4));

  return {
    calorieTarget: tdee,
    proteinTarget,
    fatTarget,
    carbsTarget,
  };
}
