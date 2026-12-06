// Быстрая запись воды без входа в приложение: «Команды» iPhone (виджет, Siri, кнопка действия),
// кнопки «Выпил(а)» в уведомлении на Android и компьютере.
// Вызов: …/functions/v1/quick-log?t=<личный ключ>&ml=250
//   ml=0 или без ml — только узнать, сколько выпито; undo=1 — убрать последнюю запись; format=json — ответ в JSON.
import { createClient } from "npm:@supabase/supabase-js@2";
import PLANS from "../_shared/plans_min.json" with { type: "json" };

const TZ = "Asia/Krasnoyarsk"; // норильское время
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };

function localNow() {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${String(+p.hour % 24).padStart(2, "0")}:${p.minute}`, wd };
}
// Числа с пробелом между разрядами: 1 250
const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const u = new URL(req.url);
  const json = u.searchParams.get("format") === "json";
  const reply = (text: string, status = 200, extra: Record<string, unknown> = {}) =>
    json
      ? new Response(JSON.stringify({ text, ...extra }), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } })
      : new Response(text, { status, headers: { ...CORS, "content-type": "text/plain; charset=utf-8" } });

  const token = u.searchParams.get("t") || "";
  if (token.length < 20) return reply("Нет личного ключа в ссылке", 403);
  const { data: pr } = await sb.from("profiles").select("id, plan_key, settings").eq("quick_token", token).maybeSingle();
  if (!pr) return reply("Ссылка устарела. Создайте новую на сайте: Вода → «Вода без входа в приложение»", 403);
  const plan = (PLANS as any)[pr.plan_key];
  const { date, hm, wd } = localNow();

  const ml = Math.max(0, Math.min(1500, parseInt(u.searchParams.get("ml") || "0", 10) || 0));
  let note = "";
  if (u.searchParams.get("undo") === "1") {
    const { data: last } = await sb.from("water").select("id, ml").eq("user_id", pr.id).eq("date", date).order("created_at", { ascending: false }).limit(1);
    if (last?.length) { await sb.from("water").delete().eq("id", last[0].id); note = `Убрано ${last[0].ml} мл. `; }
    else note = "Сегодня записей нет. ";
  } else if (ml > 0) {
    const { error } = await sb.from("water").insert({ id: crypto.randomUUID(), user_id: pr.id, date, ml, at: hm });
    if (error) return reply("Не получилось записать, попробуйте ещё раз", 500);
    note = `💧 +${ml} мл. `;
  }

  // Сколько выпито и сколько нужно сегодня (в день тренировки норма больше)
  const { data: rows } = await sb.from("water").select("ml").eq("user_id", pr.id).eq("date", date);
  const total = (rows ?? []).reduce((a: number, r: any) => a + r.ml, 0);
  const workoutDays: number[] = pr.settings?.workoutDays || [1, 3, 5];
  const { data: dm } = await sb.from("day_mode").select("training").eq("user_id", pr.id).eq("date", date);
  const training = dm?.length ? !!dm[0].training : workoutDays.includes(wd);
  const goal = (plan?.waterMl ?? 2000) + (training ? plan?.waterTrainingMl ?? 0 : 0);
  const glasses = Math.max(0, Math.ceil((goal - total) / 250));
  const text = `${note}Сегодня ${fmt(total)} из ${fmt(goal)} мл — ${glasses ? `осталось ${glasses} стак.` : "норма выполнена ✨"}`;
  return reply(text, 200, { total, goal, glasses });
});
