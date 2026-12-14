import { MealPlan } from '../types';

export function buildOfflineMealPlan(calorieTarget: number, plannerDiet: string): MealPlan {
  const target = Math.max(1200, calorieTarget || 2000);
  const scale = target / 2000;
  const isVeg = plannerDiet === 'Вегетаріанська';
  const isHighProtein = plannerDiet === 'Високобілкова';
  const isMed = plannerDiet === 'Середземноморська';

  const templateMeals = isVeg
    ? [
        { type: 'Сніданок', title: 'Вівсянка на молоці з горіхами та бананом', calories: 480, protein: 16, fat: 15, carbs: 70, recipe: 'Зваріть вівсяні пластівці 8 хвилин, додайте нарізаний банан і жменю мигдалю.' },
        { type: 'Обід', title: 'Кіноа з нутом, авокадо та свіжим салатом', calories: 640, protein: 24, fat: 22, carbs: 86, recipe: 'Відваріть кіноа, змішайте з вареним нутом, нарізаним авокадо, огірком і оливковою олією.' },
        { type: 'Вечеря', title: 'Сирники запечені зі сметаною та ягодами', calories: 520, protein: 32, fat: 18, carbs: 56, recipe: 'Змішайте кисломолочний сир з яйцем і невеликою кількістю борошна, запікайте 20 хв при 180°C.' },
        { type: 'Перекус', title: 'Грецький йогурт з яблуком та насінням чіа', calories: 360, protein: 18, fat: 10, carbs: 48, recipe: 'Змішайте йогурт 2% з нарізаним яблуком та чайною ложкою насіння.' },
      ]
    : isMed
      ? [
          { type: 'Сніданок', title: 'Омлет з 2 яєць зі шпинатом, томатами та цільнозерновим хлібом', calories: 470, protein: 26, fat: 22, carbs: 40, recipe: 'Підсмажте шпинат з томатами 2 хв, залийте збитими яйцями, подавайте з тостом.' },
          { type: 'Обід', title: 'Запечена скумбрія або лосось з рисом басматі та овочами', calories: 670, protein: 42, fat: 26, carbs: 64, recipe: 'Запечіть рибу з лимоном і травами 20 хв, подавайте з відвареним рисом та салатом.' },
          { type: 'Вечеря', title: 'Салат з тунцем, оливками, авокадо та зеленню', calories: 500, protein: 38, fat: 24, carbs: 30, recipe: 'Поєднайте тунець у власному соку з міксом салату, авокадо, томатами та лимонним соком.' },
          { type: 'Перекус', title: 'Грецький йогурт з мигдалем та ягодами', calories: 360, protein: 19, fat: 16, carbs: 34, recipe: 'Додайте 20 г мигдалю до порції грецького йогурту.' },
        ]
      : isHighProtein
        ? [
            { type: 'Сніданок', title: 'Сир кисломолочний 5% з грецьким йогуртом та ягодами', calories: 460, protein: 42, fat: 12, carbs: 44, recipe: 'Змішайте 200 г сиру з йогуртом та жменею ягід або бананом.' },
            { type: 'Обід', title: 'Куряче філе гриль з гречкою та овочевим салатом', calories: 680, protein: 58, fat: 14, carbs: 76, recipe: 'Підсмажте замариноване куряче філе без зайвої олії, подавайте з гречкою та свіжими овочами.' },
            { type: 'Вечеря', title: 'Тунець у власному соку з яйцем та зеленим салатом', calories: 500, protein: 48, fat: 16, carbs: 38, recipe: 'Змішайте консервований тунець з вареним яйцем, огірком і цільнозерновим тостом.' },
            { type: 'Перекус', title: 'Протеїновий батончик або кефір з бананом', calories: 360, protein: 28, fat: 10, carbs: 38, recipe: 'Швидкий перекус для добору денної норми білка.' },
          ]
        : [
            { type: 'Сніданок', title: 'Вівсянка з яйцем пашот або ягодами та горіхами', calories: 480, protein: 18, fat: 14, carbs: 68, recipe: 'Запарьте або зваріть вівсяні пластівці, додайте ягоди або горіхи.' },
            { type: 'Обід', title: 'Гречка відварена з курячим філе та овочевим салатом', calories: 670, protein: 48, fat: 15, carbs: 82, recipe: 'Відваріть гречку, запечіть або обсмажте куряче філе зі спеціями, додайте салат зі свіжих овочів.' },
            { type: 'Вечеря', title: 'Сир кисломолочний 5% або запечена риба з овочами', calories: 500, protein: 38, fat: 16, carbs: 46, recipe: 'Легка білкова вечеря за 2-3 години до сну.' },
            { type: 'Перекус', title: 'Яблуко з грецьким йогуртом та мигдалем', calories: 350, protein: 14, fat: 14, carbs: 42, recipe: 'Наріжте яблуко та поєднайте з йогуртом і 15 г горіхів.' },
          ];

  const scaledMeals = templateMeals.map((m) => ({
    ...m,
    calories: Math.round(m.calories * scale),
    protein: Math.round(m.protein * scale),
    fat: Math.round(m.fat * scale),
    carbs: Math.round(m.carbs * scale),
  }));

  return {
    totalCalories: scaledMeals.reduce((acc, m) => acc + m.calories, 0),
    totalProtein: scaledMeals.reduce((acc, m) => acc + m.protein, 0),
    totalFat: scaledMeals.reduce((acc, m) => acc + m.fat, 0),
    totalCarbs: scaledMeals.reduce((acc, m) => acc + m.carbs, 0),
    meals: scaledMeals,
  };
}
