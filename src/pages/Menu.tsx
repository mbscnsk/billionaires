// Меню на 14 дней: два варианта (с тренировкой и без), КБЖУ каждого продукта, рецепты и замены
import { useState } from "react";
import { DayModeSwitch } from "../components/DayMode";
import { Icon, toast } from "../components/ui";
import { logPlanMeal, planDay } from "../lib/actions";
import { DISHES, macrosOf, PRODUCTS, SWAPS } from "../lib/data";
import { addDays, fromIso, iso, num, ru, WEEKDAYS } from "../lib/dates";
import { planDayIndex } from "../lib/nutrition";
import { useSession } from "../lib/session";

export default function Menu() {
  const { profile, isTraining } = useSession();
  const today = iso();
  const [day, setDay] = useState(() => (profile ? planDayIndex(profile, today) : 0));
  const [open, setOpen] = useState<string | null>(null);
  if (!profile) return null;
  const todayIdx = planDayIndex(profile, today);
  // Дата выбранного дня меню в текущем 14-дневном круге
  const dateFor = addDays(today, day - todayIdx);
  const training = isTraining(dateFor);
  const d = planDay(profile, dateFor, training);
  const unit = (k: string) => (PRODUCTS[k].unit === "шт" ? "шт." : PRODUCTS[k].unit);

  return (
    <div className="fadeIn">
      <div className="eyebrow">Меню на 14 дней</div>
      <h1 style={{ margin: "6px 0 16px" }}>День {day + 1}</h1>
      <div className="chips" style={{ marginBottom: 16 }}>
        {Array.from({ length: 14 }).map((_, i) => {
          const dt = addDays(today, i - todayIdx);
          return (
            <button key={i} className={"chip" + (i === day ? " on" : "")} onClick={() => setDay(i)}>
              {i === todayIdx ? "Сегодня" : `День ${i + 1}`}{isTraining(dt) ? " 💪" : ""}
            </button>
          );
        })}
      </div>
      <DayModeSwitch date={dateFor} />
      <div className="card lux">
        <div className="row between wrap">
          <div><div className="small muted">{WEEKDAYS[fromIso(dateFor).getDay()]}, {ru(dateFor)} · {training ? "меню дня с тренировкой" : "меню дня без тренировки"}</div>
            <div className="kpi num">{num(d.kcal)} ккал</div></div>
          <div className="small num">Б {num(d.p)} · Ж {num(d.f)} · У {num(d.c)} г</div>
        </div>
        {training && <div className="small muted" style={{ marginTop: 8 }}>{profile.plan_key === "vitya" ? "Добавлен перекус за 1–1,5 часа до тренировки, больше крупы и хлеба." : "Больше крупы, хлеба и фруктов; перекус — за 1,5–2 часа до тренировки, ужин — после."}</div>}
      </div>
      {d.meals.map((m) => (
        <div key={m.meal}>
          <div className="sectionTitle"><h2>{m.meal}</h2><span className="small muted num">{num(m.kcal)} ккал · Б {num(m.p)} · Ж {num(m.f)} · У {num(m.c)}</span></div>
          <div className="card">
            {m.dishes.map((id) => <h3 key={id} style={{ marginBottom: 8 }}>{DISHES[id].name}</h3>)}
            <div>
              {m.items.map((it) => {
                const mm = macrosOf(it.key, it.amount);
                return (
                  <div className="ingRow" key={it.key}>
                    <div className="small">{PRODUCTS[it.key].short}</div>
                    <div className="small num gold">{it.amount} {unit(it.key)}</div>
                    <div className="macros"><b>{num(mm.kcal)} ккал</b> · Б {num(mm.p, 1)} · Ж {num(mm.f, 1)} · У {num(mm.c, 1)} г</div>
                  </div>
                );
              })}
            </div>
            <div className="row wrap" style={{ marginTop: 12 }}>
              <button className="btn sm" onClick={() => setOpen(open === m.meal ? null : m.meal)}>{open === m.meal ? "Скрыть рецепт" : "Рецепт и замены"}</button>
              {dateFor === today && <button className="btn primary sm" onClick={async () => { await logPlanMeal(profile, today, m.meal, training); toast("Записано в дневник"); }}><Icon.check /> В дневник</button>}
            </div>
            {open === m.meal && (
              <div className="stack fadeIn" style={{ marginTop: 14 }}>
                {m.dishes.map((id) => <p key={id} className="small" style={{ margin: 0 }}><b className="gold">{DISHES[id].name}.</b> {DISHES[id].how}</p>)}
                <div className="note tip">
                  <b>Чем заменить:</b>{" "}
                  {m.items.map((it) => SWAPS.find((g) => g.includes(it.key))).filter(Boolean).map((g, i) => (
                    <span key={i}>{g!.map((k) => PRODUCTS[k].short.toLowerCase()).join(" ↔ ")}{"; "}</span>
                  ))}
                  граммовку сохраняйте.
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
      <div className="note section">Крупы и макароны — вес в сухом виде, мясо и рыба — в сыром. Масло: 1 чайная ложка ≈ 5 мл. 💪 — день с тренировкой.</div>
    </div>
  );
}
