// Готовит компактные данные плана для серверной функции уведомлений
import { readFileSync, writeFileSync } from "node:fs";
const plans = JSON.parse(readFileSync(new URL("../src/data/plans.json", import.meta.url)));
const dishes = JSON.parse(readFileSync(new URL("../src/data/dishes.json", import.meta.url)));
const out = {};
// Приём пищи → названия блюд (для текста уведомления)
const menu = (d) => Object.fromEntries(d.meals.map((m) => [m.meal, m.dishes.map((id) => dishes[id].name).join(" + ")]));
for (const [k, p] of Object.entries(plans)) {
  out[k] = {
    kcal: p.kcal, kcalTrain: p.train.kcal, stretch: !!p.stretch, waterMl: p.waterMl, waterTrainingMl: p.waterTrainingMl, sex: p.sex,
    workouts: Object.fromEntries(p.workouts.map((w) => [w.key, w.title])),
    days: p.days.map(menu),
    daysTrain: p.daysTrain.map(menu),
  };
}
writeFileSync(new URL("../supabase/functions/send-reminders/plans_min.json", import.meta.url), JSON.stringify(out));
console.log("ok");
