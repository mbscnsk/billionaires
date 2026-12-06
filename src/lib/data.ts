// Статические данные плана: продукты, блюда, меню на 14 дней, тренировки
import productsJson from "../data/products.json";
import dishesJson from "../data/dishes.json";
import plansJson from "../data/plans.json";
import exercisesJson from "../data/exercises.json";

export type Product = {
  key: string; name: string; short: string; kcal: number; p: number; f: number; c: number;
  unit: string; dept: string; cat: string; tags: string[]; pieceGrams: number | null;
};
export type Dish = { id: string; name: string; how: string; base: { key: string; amount: number }[] };
export type PlanItem = { key: string; amount: number };
export type PlanMeal = { meal: string; dishes: string[]; items: PlanItem[]; kcal: number; p: number; f: number; c: number };
export type PlanDay = { meals: PlanMeal[]; kcal: number; p: number; f: number; c: number };
export type Workout = { key: string; title: string; exercises: { name: string; reps: string }[] };
export type Norm = { kcal: number; p: number; f: number; c: number };
export type StretchItem = { name: string; dose: string };
export type Stretch = {
  goal: string[]; phases: { weeks: string; dates: string; name: string; freq: string; items: StretchItem[] }[];
  after: StretchItem[]; tech: Record<string, string>; safety: string[]; test: string[];
};
/** kcal/p/f/c — норма дня без тренировки, train — норма дня с тренировкой; days / daysTrain — два меню */
export type Plan = {
  key: "masha" | "vitya"; name: string; sex: "f" | "m"; age: number; height: number; weight: number;
  goalWeight: number; finalWeight: number; goal: "lose" | "maintain"; kcal: number; p: number; f: number; c: number;
  meals: number; waterMl: number; waterTrainingMl: number; days: PlanDay[]; workouts: Workout[];
  progression: { weeks: string; sets: string; rest: string; note: string }[];
  week: { day: string; what: string }[]; water: { time: string; what: string; ml: number }[];
  rules: string[]; doctor: string[]; tests: string[]; steps: number[]; gastritis: boolean;
  train: Norm; avgKcal: number; trainKcal: number; daysTrain: PlanDay[];
  recovery: string[]; recoverySigns: string[]; recoveryDo: string; stretch: Stretch | null;
};

export const PRODUCTS = productsJson as unknown as Record<string, Product>;
export const DISHES = dishesJson as unknown as Record<string, Dish>;
export const PLANS = plansJson as unknown as Record<"masha" | "vitya", Plan>;
export const EXERCISES = exercisesJson as unknown as { tech: Record<string, string>; warmup: string[]; cooldown: string[]; cardio: string[] };

export type Macros = { kcal: number; p: number; f: number; c: number };

/** КБЖУ количества продукта (яйца — в штуках) */
export function macrosOf(key: string, amount: number, product?: Product): Macros {
  const pr = product ?? PRODUCTS[key];
  if (!pr) return { kcal: 0, p: 0, f: 0, c: 0 };
  const g = pr.pieceGrams ? amount * pr.pieceGrams : amount;
  const k = g / 100;
  return { kcal: pr.kcal * k, p: pr.p * k, f: pr.f * k, c: pr.c * k };
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, f: a.f + b.f, c: a.c + b.c }), { kcal: 0, p: 0, f: 0, c: 0 });
}

export function tagsOf(keys: string[]): string[] {
  const s = new Set<string>();
  keys.forEach((k) => PRODUCTS[k]?.tags.forEach((t) => s.add(t)));
  return [...s];
}

/** Группы взаимозаменяемых продуктов (для замен в меню) */
export const SWAPS: string[][] = [
  ["buck", "rice", "bulgur", "pasta"],
  ["cod", "pollock", "salmon"],
  ["chicken", "turkey", "venison"],
  ["banana", "apple", "pear", "berries"],
  ["kefir", "yogurt", "milk"],
  ["walnut", "almond"],
  ["broccoli", "cauli", "zucchini", "spinach"],
  ["bread", "crisp"],
];
