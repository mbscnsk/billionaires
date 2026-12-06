// Действия и подсчёты по дневнику
import { DISHES, macrosOf, PLANS, PRODUCTS, sumMacros, tagsOf } from "./data";
import { insert, Row } from "./db";
import { Profile, planDayIndex } from "./nutrition";

/** Меню дня: для дня с тренировкой — второе меню (больше углеводов, у Вити — перекус) */
export function planDay(profile: Profile, date: string, training: boolean) {
  const plan = PLANS[profile.plan_key];
  return (training ? plan.daysTrain : plan.days)[planDayIndex(profile, date)];
}
export function planMeals(profile: Profile, date: string, training: boolean) {
  return planDay(profile, date, training).meals;
}

export function dishTitle(ids: string[]) {
  return ids.map((d) => DISHES[d]?.name ?? d).join(" + ");
}

/** Записать приём пищи «как в плане» */
export async function logPlanMeal(profile: Profile, date: string, mealName: string, training: boolean, factor = 1) {
  const m = planMeals(profile, date, training).find((x) => x.meal === mealName);
  if (!m) return;
  const items = m.items.map((it) => {
    const amount = Math.round(it.amount * factor * (PRODUCTS[it.key]?.pieceGrams ? 1 : 1));
    const mm = macrosOf(it.key, amount);
    return { key: it.key, name: PRODUCTS[it.key]?.short ?? it.key, amount, unit: PRODUCTS[it.key]?.unit ?? "г", ...mm };
  });
  const t = sumMacros(items);
  await insert("diary", { date, meal: mealName, name: dishTitle(m.dishes), source: "plan", items, ...t, tags: tagsOf(m.items.map((i) => i.key)) });
}

export function totals(rows: Row[]) {
  return rows.reduce((a, r) => ({ kcal: a.kcal + (r.kcal || 0), p: a.p + (r.p || 0), f: a.f + (r.f || 0), c: a.c + (r.c || 0) }), { kcal: 0, p: 0, f: 0, c: 0 });
}

export function mealTags(rows: Row[]): Record<string, string[]> {
  const res: Record<string, string[]> = {};
  rows.forEach((r) => {
    const s = new Set(res[r.meal] || []);
    (r.tags || []).forEach((t: string) => s.add(t));
    res[r.meal] = [...s];
  });
  return res;
}

/** Сжать фото до ~800 px по длинной стороне (JPEG) */
export function compressImage(file: File, max = 800, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
