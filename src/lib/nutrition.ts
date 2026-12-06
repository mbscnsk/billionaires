// Расчёт норм: формула Миффлина — Сан Жеора, активность 1,375
import { PLANS, Plan } from "./data";
import { addDays, diffDays, iso, weekday } from "./dates";

export type Profile = {
  id: string; name: string; plan_key: "masha" | "vitya"; sex: "f" | "m"; age: number; height: number;
  start_weight: number; goal_weight: number; start_date: string; settings: Settings;
  /** Личный ключ для записи воды без входа в приложение (только в облаке) */
  quick_token?: string | null;
};
export type Settings = {
  water: { on: boolean; from: string; to: string; everyMin: number };
  meals: { on: boolean; times: Record<string, string> };
  supps: { on: boolean };
  workout: { on: boolean; time: string };
  weigh: { on: boolean; weekday: number; time: string };
  summary: { on: boolean; time: string };
  quiet: { from: string; to: string };
  workoutDays: number[]; // дни недели (0 — вс) для тренировок А, Б, В
};

export const DEFAULT_SETTINGS: Settings = {
  water: { on: true, from: "08:00", to: "21:00", everyMin: 120 },
  meals: { on: true, times: { Завтрак: "08:00", Обед: "13:00", Перекус: "16:00", Ужин: "19:30" } },
  supps: { on: true },
  workout: { on: true, time: "17:30" },
  weigh: { on: true, weekday: 1, time: "07:40" },
  summary: { on: true, time: "21:30" },
  quiet: { from: "22:30", to: "07:00" },
  workoutDays: [1, 3, 5],
};

export const PLAN_START = "2026-12-07";

export function defaultProfile(id: string, planKey: "masha" | "vitya"): Profile {
  const p = PLANS[planKey];
  const s = structuredClone(DEFAULT_SETTINGS);
  if (planKey === "vitya") {
    // Перекус у Вити — только в день тренировки, за 1–1,5 часа до неё
    (s.meals.times as any)["Перекус"] = "16:30";
  }
  return {
    id, name: p.name, plan_key: planKey, sex: p.sex, age: p.age, height: p.height,
    start_weight: p.weight, goal_weight: p.goalWeight, start_date: PLAN_START, settings: s,
  };
}

export function bmr(w: number, h: number, age: number, sex: "f" | "m") {
  return 10 * w + 6.25 * h - 5 * age + (sex === "m" ? 5 : -161);
}

export type Targets = { kcal: number; p: number; f: number; c: number; bmr: number; tdee: number; water: number };

/** Норма на текущий вес и тип дня (с тренировкой или без). Если вес не менялся — ровно как в документе. */
export function targets(profile: Profile, weight: number | null, training = false): Targets {
  const plan = PLANS[profile.plan_key];
  const w = weight ?? profile.start_weight;
  const b = bmr(w, profile.height, profile.age, profile.sex);
  const tdee = b * 1.3 + (training ? plan.trainKcal : 0); // день без тренировки — ×1,3; тренировка добавляет расход
  const water = Math.round((w * 30) / 50) * 50;
  const n = training ? plan.train : { kcal: plan.kcal, p: plan.p, f: plan.f, c: plan.c };
  if (Math.abs(w - plan.weight) < 0.5) return { ...n, bmr: b, tdee, water };
  let kcal: number;
  if (plan.goal === "lose") kcal = Math.max(profile.sex === "f" ? 1400 : 1600, Math.round((tdee * 0.83) / (training ? 50 : 10)) * (training ? 50 : 10));
  else kcal = Math.round(tdee / 50) * 50;
  const c = Math.round((kcal - 4 * n.p - 9 * n.f) / 4);
  return { kcal, p: n.p, f: n.f, c, bmr: b, tdee, water };
}

/** Номер дня меню (0–13) для даты */
export function planDayIndex(profile: Profile, date: string): number {
  const d = diffDays(date, profile.start_date || PLAN_START);
  return ((d % 14) + 14) % 14;
}

/** Неделя программы тренировок (1–8, дальше повторяем недели 7–8) */
export function programWeek(profile: Profile, date: string = iso()): number {
  const d = Math.max(0, diffDays(date, profile.start_date || PLAN_START));
  const w = Math.floor(d / 7) + 1;
  return w <= 8 ? w : 7 + ((w - 9) % 2);
}

/** Какая тренировка сегодня: A, B, C или null */
export function workoutFor(profile: Profile, date: string): string | null {
  const days = profile.settings?.workoutDays ?? DEFAULT_SETTINGS.workoutDays;
  const i = days.indexOf(weekday(date));
  return i >= 0 ? "ABC"[i] : null;
}

/** Какая силовая в день с тренировкой: по расписанию, а если день перенесён — ближайшая следующая по расписанию */
export function workoutKeyFor(profile: Profile, date: string, training: boolean): string | null {
  if (!training) return null;
  for (let i = 0; i < 7; i++) {
    const k = workoutFor(profile, addDays(date, i));
    if (k) return k;
  }
  return "A";
}

/** Неделя от старта плана без ограничения (для растяжки) */
export function weekFromStart(profile: Profile, date: string = iso()): number {
  return Math.floor(Math.max(0, diffDays(date, profile.start_date || PLAN_START)) / 7) + 1;
}

/** Этап растяжки по неделе от старта; после последнего этапа — поддержание на последнем */
export function stretchPhase(plan: Plan, week: number) {
  const ph = plan.stretch?.phases ?? [];
  return ph.find((p) => {
    const [a, b] = p.weeks.split("–").map(Number);
    return week >= a && week <= (b || a);
  }) ?? ph[ph.length - 1] ?? null;
}

export function progressionFor(plan: Plan, week: number) {
  return plan.progression.find((p) => {
    const [a, b] = p.weeks.split("–").map(Number);
    return week >= a && week <= (b || a);
  }) ?? plan.progression[plan.progression.length - 1];
}

/** Количество подходов: берём верхнее значение из «3–4» */
export function setsCount(s: string): number {
  const parts = s.split("–").map(Number);
  return parts[parts.length - 1] || 3;
}

export function stepsGoal(plan: Plan, week: number) {
  return plan.steps[Math.min(plan.steps.length - 1, week - 1)];
}

export { addDays };
