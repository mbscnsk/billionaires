// Серверная функция: каждые 5 минут проверяет расписание и шлёт push-уведомления.
// Время — норильское (Asia/Krasnoyarsk). Запускается по расписанию pg_cron.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import PLANS from "../_shared/plans_min.json" with { type: "json" };

const TZ = "Asia/Krasnoyarsk";
const WINDOW = 5; // минут — шаг запуска

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:noreply@billionaires.local", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

const SLOT_MEAL: Record<string, string> = { breakfast: "Завтрак", lunch: "Обед", snack: "Перекус", dinner: "Ужин" };
const SLOT_TIME: Record<string, string> = { morning: "07:30", bedtime: "22:00" };

function localNow() {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, wd };
}
const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const due = (t: string, now: number) => now >= toMin(t) && now < toMin(t) + WINDOW;
const inQuiet = (q: { from: string; to: string }, now: number) => {
  const a = toMin(q.from), b = toMin(q.to);
  return a > b ? now >= a || now < b : now >= a && now < b;
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

Deno.serve(async (req) => {
  // Защита: вызывать может только расписание с секретом
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return new Response("forbidden", { status: 403 });
  const { date, min, wd } = localNow();
  const { data: profiles } = await sb.from("profiles").select("*");
  let sent = 0;

  for (const pr of profiles ?? []) {
    const s = pr.settings || {};
    if (s.quiet && inQuiet(s.quiet, min)) continue;
    const plan = (PLANS as any)[pr.plan_key];
    if (!plan) continue;
    const { data: subs } = await sb.from("push_subs").select("*").eq("user_id", pr.id);
    if (!subs?.length) continue;
    const dayIdx = (((daysBetween(date, pr.start_date || "2026-12-07")) % 14) + 14) % 14;
    const workoutDays: number[] = s.workoutDays || [1, 3, 5];
    // Тип дня: отметка пользователя важнее расписания
    const { data: dm } = await sb.from("day_mode").select("training").eq("user_id", pr.id).eq("date", date);
    const training: boolean = dm?.length ? !!dm[0].training : workoutDays.includes(wd);
    // Какая силовая: по расписанию или ближайшая следующая, если день перенесён
    let wIdx = -1;
    if (training) for (let i = 0; i < 7 && wIdx < 0; i++) wIdx = workoutDays.indexOf((wd + i) % 7);
    if (training && wIdx < 0) wIdx = 0;
    const day = (training ? plan.daysTrain : plan.days)[dayIdx];
    const msgs: { kind: string; slot: string; title: string; body: string; url: string; badge?: number; quick?: string }[] = [];
    // Личная ссылка быстрой записи воды — для кнопок «Выпил(а)» в уведомлении
    const quick = pr.quick_token ? `${Deno.env.get("SUPABASE_URL")}/functions/v1/quick-log?t=${pr.quick_token}` : undefined;

    const diary = async () => (await sb.from("diary").select("meal,kcal").eq("user_id", pr.id).eq("date", date)).data ?? [];
    const water = async () => ((await sb.from("water").select("ml").eq("user_id", pr.id).eq("date", date)).data ?? []).reduce((a: number, r: any) => a + r.ml, 0);

    // Приёмы пищи
    if (s.meals?.on) for (const [meal, t] of Object.entries<string>(s.meals.times || {})) {
      if (!due(t, min) || !day[meal]) continue; // перекус у Вити — только в день тренировки
      const d = await diary();
      if (d.some((r: any) => r.meal === meal)) continue;
      msgs.push({ kind: "meal", slot: meal, title: `${meal} 🍽`, body: `По плану: ${day[meal]}`, url: "/diary" });
    }
    // Вода
    if (s.water?.on && min >= toMin(s.water.from) && min <= toMin(s.water.to) && (min - toMin(s.water.from)) % s.water.everyMin < WINDOW) {
      const w = await water();
      const goal = plan.waterMl + (training ? plan.waterTrainingMl : 0);
      const left = Math.ceil((goal - w) / 250);
      if (w < goal) msgs.push({ kind: "water", slot: String(Math.floor(min / WINDOW)), title: "Стакан воды 💧", body: `Сегодня ${w} из ${goal} мл, осталось ${left} стак.`, url: "/water", badge: left, quick });
    }
    // БАДы
    if (s.supps?.on) {
      const { data: supps } = await sb.from("supplements").select("*").eq("user_id", pr.id).eq("active", true);
      for (const sp of supps ?? []) for (const slot of sp.slots ?? []) {
        const t = SLOT_MEAL[slot] ? s.meals?.times?.[SLOT_MEAL[slot]] : SLOT_TIME[slot];
        if (!t || !due(t, min)) continue;
        const { data: log } = await sb.from("supp_log").select("id").eq("user_id", pr.id).eq("date", date).eq("supplement_id", sp.id).eq("slot", slot);
        if (log?.length) continue;
        msgs.push({ kind: "supp", slot: `${sp.id}:${slot}`, title: `Пора принять: ${sp.name} 💊`, body: SLOT_MEAL[slot] ? `Во время приёма пищи «${SLOT_MEAL[slot].toLowerCase()}»` : "Отметьте в приложении", url: "/" });
      }
    }
    // Тренировка
    if (s.workout?.on && training && due(s.workout.time, min))
      msgs.push({ kind: "workout", slot: "1", title: "Тренировка сегодня 💪", body: `${plan.workouts["ABC"[wIdx]]}. Разминка — 5 минут, после — растяжка.`, url: "/workout" });
    // Растяжка на шпагат в дни без силовой (кроме воскресенья)
    if (s.workout?.on && plan.stretch && !training && wd !== 0 && due(s.workout.time, min))
      msgs.push({ kind: "stretch", slot: "1", title: "Растяжка на шпагат 🤸‍♀️", body: "25–35 минут: разминка и упражнения этапа. Отметьте занятие на сайте.", url: "/stretch" });
    // Взвешивание
    if (s.weigh?.on && wd === s.weigh.weekday && due(s.weigh.time, min))
      msgs.push({ kind: "weigh", slot: "1", title: "Взвешивание ⚖️", body: "Утром натощак, после туалета. Запишите вес и талию.", url: "/body" });
    // Итог дня
    if (s.summary?.on && due(s.summary.time, min)) {
      const d = await diary();
      const kcal = Math.round(d.reduce((a: number, r: any) => a + (r.kcal || 0), 0));
      const w = await water();
      msgs.push({ kind: "summary", slot: "1", title: "Итог дня ✨", body: `Съедено ${kcal} из ${training ? plan.kcalTrain : plan.kcal} ккал, вода ${w} мл. Не забудьте отметить ужин и БАДы.`, url: "/stats" });
    }

    for (const m of msgs) {
      // Не отправлять повторно
      const { error } = await sb.from("push_log").insert({ user_id: pr.id, kind: m.kind, day: date, slot: m.slot });
      if (error) continue;
      for (const sub of subs) {
        try {
          await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.kind, badge: m.badge, quick: m.quick }));
          sent++;
        } catch (e: any) {
          // Подписка устарела — удаляем
          if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("push_subs").delete().eq("id", sub.id);
        }
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent, date, min }), { headers: { "content-type": "application/json" } });
});
