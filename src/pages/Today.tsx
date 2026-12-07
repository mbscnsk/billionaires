// Экран «Сегодня»: калории, БЖУ, вода, следующий приём пищи, тренировка, БАДы
import { PushPrompt } from "../components/PushPrompt";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AddFood, mealByTime } from "../components/AddFood";
import { Icon, MacroBar, Ring, ThemeButton, toast } from "../components/ui";
import { dishTitle, logPlanMeal, planMeals, totals } from "../lib/actions";
import { PLANS } from "../lib/data";
import { insert, remove, update, useTable } from "../lib/db";
import { human, iso, num, nowHM } from "../lib/dates";
import { programWeek, stepsGoal, stretchPhase, weekFromStart, workoutKeyFor } from "../lib/nutrition";
import { DayModeSwitch } from "../components/DayMode";
import { useSession } from "../lib/session";
import { slotLabel, SLOTS } from "../lib/supplements";
import { ate } from "./Diary";

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Доброй ночи";
  if (h < 12) return "Доброе утро";
  if (h < 18) return "Добрый день";
  return "Добрый вечер";
}

export default function Today() {
  const { profile, t, plan, weight, isTraining } = useSession();
  const date = iso();
  const diary = useTable("diary", { date });
  const water = useTable("water", { date });
  const steps = useTable("steps", { date });
  const supps = useTable("supplements", { active: true });
  const slog = useTable("supp_log", { date });
  const wlog = useTable("workout_log", { date });
  const [add, setAdd] = useState<string | null>(null);
  if (!profile || !t || !plan) return null;

  const eaten = totals(diary.rows);
  const left = Math.round(t.kcal - eaten.kcal);
  const training = isTraining(date);
  const wk = workoutKeyFor(profile, date, training);
  const week = programWeek(profile, date);
  const waterGoal = t.water + (wk ? plan.waterTrainingMl : 0);
  const waterNow = water.rows.reduce((a, r) => a + (r.ml || 0), 0);
  const meals = planMeals(profile, date, training);
  const loggedMeals = new Set(diary.rows.map((r) => r.meal));
  // Следующий приём — текущий по времени или позже; пропущенные раньше — отдельно
  const ORDER = ["Завтрак", "Обед", "Перекус", "Ужин"];
  const ci = meals.findIndex((m) => ORDER.indexOf(m.meal) >= ORDER.indexOf(mealByTime()));
  const curIdx = ci < 0 ? meals.length : ci; // у Вити в день без тренировки перекуса нет
  const nextMeal = meals.find((m, i) => i >= curIdx && !loggedMeals.has(m.meal));
  const missed = meals.filter((m, i) => i < curIdx && !loggedMeals.has(m.meal));
  const stepsNow = steps.rows[0]?.steps ?? 0;
  const sGoal = stepsGoal(plan, week);
  const workout = wk ? plan.workouts.find((w) => w.key === wk) : null;
  const workoutDone = wlog.rows.some((r) => r.done);

  const addWater = async (ml: number) => {
    if (ml > 0) await insert("water", { date, ml, at: nowHM() });
    else {
      const last = [...water.rows].sort((a, b) => (a.created_at > b.created_at ? 1 : -1)).pop();
      if (last) await remove("water", last.id);
    }
  };
  const setSteps = async () => {
    const v = prompt("Сколько шагов сегодня?", String(stepsNow || ""));
    if (v === null) return;
    const n = parseInt(v.replace(/\D/g, "")) || 0;
    if (steps.rows[0]) await update("steps", steps.rows[0].id, { steps: n });
    else await insert("steps", { date, steps: n });
  };

  const todaySupps = supps.rows.flatMap((s) => (s.slots || []).map((slot: string) => ({ s, slot })))
    .sort((a, b) => SLOTS.findIndex((x) => x.key === a.slot) - SLOTS.findIndex((x) => x.key === b.slot));
  const taken = (sid: string, slot: string) => slog.rows.find((r) => r.supplement_id === sid && r.slot === slot);
  const toggleSupp = async (sid: string, slot: string) => {
    const r = taken(sid, slot);
    if (r) await remove("supp_log", r.id);
    else { await insert("supp_log", { supplement_id: sid, slot, date, at: nowHM() }); toast("Отмечено"); }
  };

  return (
    <div className="fadeIn">
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div>
          <div className="eyebrow">{human(date)}</div>
          <h1 style={{ margin: "6px 0 18px" }}>{greeting()}, <span className="goldText">{profile.name}</span></h1>
        </div>
        <ThemeButton className="mobileOnly" />
      </div>
      <PushPrompt />
      <DayModeSwitch date={date} />

      <div className="grid gHero">
        <div className="card lux">
          <div className="row wrap" style={{ gap: 22, justifyContent: "center" }}>
            <Ring value={eaten.kcal} max={t.kcal} size={196} stroke={13}>
              <div className="big num">{num(Math.abs(left))}</div>
              <div className="small muted">{left >= 0 ? "ккал осталось" : "ккал сверх нормы"}</div>
            </Ring>
            <div style={{ flex: 1, minWidth: 200 }} className="stack">
              <div className="row between"><span className="muted small">Съедено</span><span className="num">{num(eaten.kcal)} / {num(t.kcal)} ккал</span></div>
              <MacroBar label="Белки" value={eaten.p} max={t.p} color="var(--p)" />
              <MacroBar label="Жиры" value={eaten.f} max={t.f} color="var(--f)" />
              <MacroBar label="Углеводы" value={eaten.c} max={t.c} color="var(--c)" />
            </div>
          </div>
        </div>

        <div className="stack" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {nextMeal ? (
            <div className="card">
              <div className="cardHead"><span className="eyebrow">Следующий приём · {nextMeal.meal}</span><span className="small muted num">{num(nextMeal.kcal)} ккал</span></div>
              <h3 style={{ marginBottom: 10 }}>{dishTitle(nextMeal.dishes)}</h3>
              <div className="row wrap">
                <button className="btn primary sm" onClick={async () => { await logPlanMeal(profile, date, nextMeal.meal, training); toast("Записано по плану"); }}><Icon.check /> {ate(profile.sex)} по плану</button>
                <button className="btn sm" onClick={() => setAdd(nextMeal.meal)}><Icon.plus /> Другое</button>
                <Link className="btn ghost sm" to="/menu">Рецепт</Link>
              </div>
            </div>
          ) : (
            <div className="card"><span className="eyebrow">Питание</span><h3 style={{ marginTop: 8 }}>{missed.length ? "Остальные приёмы пищи записаны" : "Все приёмы пищи на сегодня записаны ✨"}</h3></div>
          )}
          {missed.length > 0 && (
            <div className="card">
              <span className="eyebrow">Не записано</span>
              <div className="row wrap" style={{ marginTop: 10 }}>
                {missed.map((m) => <button key={m.meal} className="btn sm ghost" onClick={async () => { await logPlanMeal(profile, date, m.meal, training); toast(`${m.meal} записан по плану`); }}>{m.meal} по плану</button>)}
                <Link className="btn sm ghost" to="/diary">Дневник</Link>
              </div>
            </div>
          )}

          <div className="card">
            <div className="cardHead"><span className="eyebrow">Вода</span><span className="small num"><span className="gold">{num(waterNow)}</span> / {num(waterGoal)} мл</span></div>
            <div className="row wrap" style={{ gap: 8 }}>
              {Array.from({ length: Math.ceil(waterGoal / 250) }).map((_, i) => {
                const fill = Math.max(0, Math.min(1, (waterNow - i * 250) / 250));
                return <button key={i} className="water-glass" onClick={() => addWater(250)} aria-label="Стакан воды"><i style={{ height: `${fill * 100}%` }} /></button>;
              })}
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn sm" onClick={() => addWater(250)}>+ 250 мл</button>
              <button className="btn sm ghost" onClick={() => addWater(500)}>+ 500 мл</button>
              <button className="iconBtn" onClick={() => addWater(-1)} aria-label="Убрать"><Icon.minus /></button>
            </div>
          </div>
        </div>
      </div>

      <div className={"grid section " + (plan.stretch ? "g2" : "g3")}>
        <Link to="/workout" className="card" style={{ color: "inherit" }}>
          <div className="eyebrow">Тренировка · неделя {week}</div>
          {workout ? (
            <>
              <h3 style={{ marginTop: 8 }}>{workoutDone ? "Выполнена ✓" : workout.title}</h3>
              <div className="small muted" style={{ marginTop: 6 }}>{workout.exercises.length} упражнений · 40–50 минут</div>
            </>
          ) : (
            <>
              <h3 style={{ marginTop: 8 }}>День восстановления</h3>
              <div className="small muted" style={{ marginTop: 6 }}>{plan.week[(new Date().getDay() + 6) % 7]?.what}</div>
            </>
          )}
        </Link>
        {plan.stretch && (() => {
          const ph = stretchPhase(plan, weekFromStart(profile, date));
          return (
            <Link to="/stretch" className="card" style={{ color: "inherit" }}>
              <div className="eyebrow">Шпагат к лету 2027</div>
              <h3 style={{ marginTop: 8 }}>{training ? "Растяжка 10 минут после силовой" : new Date().getDay() === 0 ? "Сегодня отдых" : "Растяжка на шпагат"}</h3>
              <div className="small muted" style={{ marginTop: 6 }}>Этап «{ph?.name}» · {training ? "4 упражнения по 30 с" : new Date().getDay() === 0 ? "занятие — во вторник" : "25–35 минут"}</div>
            </Link>
          );
        })()}
        <button className="card" style={{ textAlign: "left", cursor: "pointer", color: "inherit" }} onClick={setSteps}>
          <div className="eyebrow">Шаги</div>
          <div className="row between" style={{ marginTop: 8 }}><span className="kpi num">{num(stepsNow)}</span><span className="small muted">цель {num(sGoal)}</span></div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${Math.min(100, (stepsNow / sGoal) * 100)}%`, background: "var(--goldGrad)" }} /></div>
          <div className="tiny dim" style={{ marginTop: 8 }}>Нажмите, чтобы ввести. Позже — автоматически из «Здоровья».</div>
        </button>
        <Link to="/body" className="card" style={{ color: "inherit" }}>
          <div className="eyebrow">Вес</div>
          <div className="row between" style={{ marginTop: 8 }}><span className="kpi num">{num(weight ?? profile.start_weight, 1)} <span className="small muted">кг</span></span>
            <span className="small muted">цель {num(profile.goal_weight, 0)} кг</span></div>
          <div className="tiny dim" style={{ marginTop: 8 }}>Взвешивание — утром натощак, 1–2 раза в неделю</div>
        </Link>
      </div>

      <div className="sectionTitle"><h2>БАДы сегодня</h2><Link to="/supplements" className="small">Все</Link></div>
      <div className="card">
        {todaySupps.length ? (
          <div className="list">
            {todaySupps.map(({ s, slot }) => {
              const on = !!taken(s.id, slot);
              return (
                <div className="item" key={s.id + slot}>
                  <button className={"check" + (on ? " on" : "")} onClick={() => toggleSupp(s.id, slot)}>{on && <Icon.check />}</button>
                  <div className="grow"><div className="title">{s.name}</div><div className="sub">{slotLabel(slot as any)}{s.dose ? ` · ${s.dose}` : ""}</div></div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="row between wrap"><span className="muted">БАДы не добавлены. Сначала — анализы и врач.</span><Link className="btn sm" to="/supplements">Добавить</Link></div>
        )}
      </div>

      <AddFood open={!!add} onClose={() => setAdd(null)} date={date} meal={add || undefined} />
    </div>
  );
}
