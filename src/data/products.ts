export interface ProductIngredientRef {
  name: string;
  weight: number;
}

export interface ProductItem {
  barcode: string;
  name: string;
  brand?: string;
  kind?: 'product' | 'dish' | 'ingredient';
  /** Nutrition values per 100g */
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  defaultWeight: number;
  isCustom?: boolean;
  ingredients?: ProductIngredientRef[];
}

export const PRODUCTS_DB: ProductItem[] = [
  // Готові страви (працюють повністю офлайн без ШІ)
  { barcode: "dish-borscht", name: "Борщ український з куркою", brand: "Готова страва", kind: "dish", caloriesPer100g: 58, proteinPer100g: 3.8, fatPer100g: 2.1, carbsPer100g: 6.2, defaultWeight: 350 },
  { barcode: "dish-omelet", name: "Омлет з 2 яєць на молоці", brand: "Готова страва", kind: "dish", caloriesPer100g: 152, proteinPer100g: 10.6, fatPer100g: 11.4, carbsPer100g: 1.8, defaultWeight: 160 },
  { barcode: "dish-syrnyky", name: "Сирники з кисломолочного сиру", brand: "Готова страва", kind: "dish", caloriesPer100g: 215, proteinPer100g: 14.5, fatPer100g: 9.0, carbsPer100g: 19.0, defaultWeight: 180 },
  { barcode: "dish-pancakes-curd", name: "Млинці з сиром", brand: "Готова страва", kind: "dish", caloriesPer100g: 228, proteinPer100g: 9.8, fatPer100g: 8.5, carbsPer100g: 28.0, defaultWeight: 200 },
  { barcode: "dish-buckwheat-cutlet", name: "Гречка відварена з курячою котлетою", brand: "Готова страва", kind: "dish", caloriesPer100g: 146, proteinPer100g: 10.5, fatPer100g: 4.8, carbsPer100g: 15.2, defaultWeight: 320 },
  { barcode: "dish-plov", name: "Плов з курячим філе", brand: "Готова страва", kind: "dish", caloriesPer100g: 168, proteinPer100g: 9.2, fatPer100g: 5.4, carbsPer100g: 20.5, defaultWeight: 300 },
  { barcode: "dish-caesar", name: "Салат Цезар з куркою", brand: "Готова страва", kind: "dish", caloriesPer100g: 154, proteinPer100g: 11.2, fatPer100g: 9.5, carbsPer100g: 6.0, defaultWeight: 250 },
  { barcode: "dish-olivier", name: "Салат Олів'є класичний", brand: "Готова страва", kind: "dish", caloriesPer100g: 165, proteinPer100g: 5.5, fatPer100g: 12.2, carbsPer100g: 8.5, defaultWeight: 200 },
  { barcode: "dish-mashed-potato", name: "Пюре картопляне на молоці", brand: "Готова страва", kind: "dish", caloriesPer100g: 96, proteinPer100g: 2.2, fatPer100g: 3.1, carbsPer100g: 14.8, defaultWeight: 220 },
  { barcode: "dish-pasta-cooked", name: "Макарони відварені твердих сортів", brand: "Готова страва", kind: "dish", caloriesPer100g: 132, proteinPer100g: 4.5, fatPer100g: 0.8, carbsPer100g: 26.5, defaultWeight: 220 },
  { barcode: "dish-latte", name: "Кава лате без цукру", brand: "Напій", kind: "dish", caloriesPer100g: 42, proteinPer100g: 2.2, fatPer100g: 2.0, carbsPer100g: 3.6, defaultWeight: 250 },
  { barcode: "dish-cheese-sandwich", name: "Бутерброд з сиром та маслом", brand: "Готова страва", kind: "dish", caloriesPer100g: 295, proteinPer100g: 12.0, fatPer100g: 15.5, carbsPer100g: 26.5, defaultWeight: 90 },
  { barcode: "dish-mackerel", name: "Скумбрія запечена в духовці", brand: "Готова страва", kind: "dish", caloriesPer100g: 205, proteinPer100g: 19.5, fatPer100g: 14.0, carbsPer100g: 0.0, defaultWeight: 180 },
  { barcode: "dish-chicken-soup", name: "Суп курячий з локшиною", brand: "Готова страва", kind: "dish", caloriesPer100g: 49, proteinPer100g: 3.6, fatPer100g: 1.5, carbsPer100g: 5.2, defaultWeight: 350 },
  { barcode: "dish-varenyky-potato", name: "Вареники з картоплею", brand: "Готова страва", kind: "dish", caloriesPer100g: 178, proteinPer100g: 4.6, fatPer100g: 3.8, carbsPer100g: 31.2, defaultWeight: 250 },
  { barcode: "dish-oatmeal-cooked", name: "Вівсянка на воді готова", brand: "Готова страва", kind: "dish", caloriesPer100g: 88, proteinPer100g: 3.0, fatPer100g: 1.7, carbsPer100g: 15.0, defaultWeight: 250 },

  // Продукти зі штрих-кодами (EAN)
  { barcode: "4820001234567", name: "Молоко ультрапастеризоване 2.5%", brand: "Селянське", kind: "product", caloriesPer100g: 52, proteinPer100g: 2.9, fatPer100g: 2.5, carbsPer100g: 4.6, defaultWeight: 250 },
  { barcode: "4820007654321", name: "Вівсяні пластівці Classic", brand: "Bruggen", kind: "product", caloriesPer100g: 366, proteinPer100g: 12.0, fatPer100g: 7.0, carbsPer100g: 60.0, defaultWeight: 80 },
  { barcode: "4820009876543", name: "Куряче філе охолоджене", brand: "Наша Ряба", kind: "product", caloriesPer100g: 113, proteinPer100g: 23.6, fatPer100g: 1.9, carbsPer100g: 0.4, defaultWeight: 180 },
  { barcode: "4820005554433", name: "Протеїновий батончик Chocolate", brand: "Power Pro", kind: "product", caloriesPer100g: 350, proteinPer100g: 33.3, fatPer100g: 10.8, carbsPer100g: 30.0, defaultWeight: 60 },
  { barcode: "4820003332211", name: "Грецький йогурт 2%", brand: "Молокія", kind: "product", caloriesPer100g: 65, proteinPer100g: 5.5, fatPer100g: 2.0, carbsPer100g: 6.0, defaultWeight: 200 },
  { barcode: "4820011223344", name: "Сир кисломолочний 5%", brand: "Яготинський", kind: "product", caloriesPer100g: 121, proteinPer100g: 17.0, fatPer100g: 5.0, carbsPer100g: 2.0, defaultWeight: 180 },
  { barcode: "4820022334455", name: "Кефір 2.5%", brand: "Галичина", kind: "product", caloriesPer100g: 50, proteinPer100g: 2.8, fatPer100g: 2.5, carbsPer100g: 4.0, defaultWeight: 250 },
  { barcode: "4820033445566", name: "Крупа гречана ядриця", brand: "Хуторок", kind: "product", caloriesPer100g: 343, proteinPer100g: 12.6, fatPer100g: 3.3, carbsPer100g: 62.1, defaultWeight: 80 },
  { barcode: "4820044556677", name: "Рис басматі довгозернистий", brand: "Жменька", kind: "product", caloriesPer100g: 348, proteinPer100g: 7.5, fatPer100g: 0.6, carbsPer100g: 77.0, defaultWeight: 80 },
  { barcode: "4820055667788", name: "Яйце куряче (1 шт ~55г)", brand: "Ясенсвіт", kind: "product", caloriesPer100g: 155, proteinPer100g: 12.7, fatPer100g: 10.9, carbsPer100g: 0.7, defaultWeight: 110 },
  { barcode: "4820066778899", name: "Хліб цільнозерновий", brand: "Київхліб", kind: "product", caloriesPer100g: 230, proteinPer100g: 8.5, fatPer100g: 2.5, carbsPer100g: 43.0, defaultWeight: 60 },
  { barcode: "4820077889900", name: "Сир твердий Голландський 45%", brand: "Комо", kind: "product", caloriesPer100g: 352, proteinPer100g: 26.0, fatPer100g: 26.8, carbsPer100g: 0.0, defaultWeight: 40 },
  { barcode: "4820088990011", name: "Тунець у власному соку", brand: "Rio Mare", kind: "product", caloriesPer100g: 103, proteinPer100g: 24.0, fatPer100g: 0.8, carbsPer100g: 0.0, defaultWeight: 120 },
  { barcode: "4820099001122", name: "Банан свіжий (без шкірки)", brand: "Еквадор", kind: "product", caloriesPer100g: 89, proteinPer100g: 1.1, fatPer100g: 0.3, carbsPer100g: 22.8, defaultWeight: 120 },
  { barcode: "4820100112233", name: "Яблуко Голден", brand: "Україна", kind: "product", caloriesPer100g: 52, proteinPer100g: 0.3, fatPer100g: 0.2, carbsPer100g: 13.8, defaultWeight: 180 },
  { barcode: "4820111223344", name: "Авокадо Хасс", brand: "Імпорт", kind: "product", caloriesPer100g: 160, proteinPer100g: 2.0, fatPer100g: 14.7, carbsPer100g: 8.5, defaultWeight: 100 },
  { barcode: "4820122334455", name: "Шоколад чорний 78%", brand: "Millennium", kind: "product", caloriesPer100g: 545, proteinPer100g: 9.2, fatPer100g: 41.0, carbsPer100g: 32.0, defaultWeight: 25 },
  { barcode: "4820133445566", name: "Лосось слабосолений філе", brand: "Norven", kind: "product", caloriesPer100g: 202, proteinPer100g: 20.5, fatPer100g: 13.2, carbsPer100g: 0.0, defaultWeight: 100 },
  { barcode: "4820144556677", name: "Мигдаль сирий", brand: "Горіховий дім", kind: "product", caloriesPer100g: 579, proteinPer100g: 21.2, fatPer100g: 49.9, carbsPer100g: 21.6, defaultWeight: 30 },
  { barcode: "5449000000996", name: "Coca-Cola Zero Sugar", brand: "Coca-Cola", kind: "product", caloriesPer100g: 0.3, proteinPer100g: 0.0, fatPer100g: 0.0, carbsPer100g: 0.0, defaultWeight: 330 },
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
