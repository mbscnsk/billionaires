// Меню на 14 дней с рецептами и заменами
import { useState } from "react";
import { Icon, toast } from "../components/ui";
import { logPlanMeal } from "../lib/actions";
import { DISHES, PLANS, PRODUCTS, SWAPS } from "../lib/data";
import { addDays, iso, num, ru, WEEKDAYS } from "../lib/dates";
import { planDayIndex } from "../lib/nutrition";
import { useSession } from "../lib/session";
import { fromIso } from "../lib/dates";

export default function Menu() {
  const { profile } = useSession();
  const today = iso();
  const [day, setDay] = useState(() => (profile ? planDayIndex(profile, today) : 0));
  const [open, setOpen] = useState<string | null>(null);
  if (!profile) return null;
  const plan = PLANS[profile.plan_key];
  const todayIdx = planDayIndex(profile, today);
  const d = plan.days[day];
  const dateFor = addDays(today, day - todayIdx);

  return (
    <div className="fadeIn">
      <div className="eyebrow">Меню на 14 дней</div>
      <h1 style={{ margin: "6px 0 16px" }}>День {day + 1}</h1>
      <div className="chips" style={{ marginBottom: 16 }}>
        {plan.days.map((_, i) => (
          <button key={i} className={"chip" + (i === day ? " on" : "")} onClick={() => setDay(i)}>
            {i === todayIdx ? "Сегодня" : `День ${i + 1}`}
          </button>
        ))}
      </div>
      <div className="card lux">
        <div className="row between wrap">
          <div><div className="small muted">{WEEKDAYS[fromIso(dateFor).getDay()]}, {ru(dateFor)}</div><div className="kpi num">{num(d.kcal)} ккал</div></div>
          <div className="small num">Б {num(d.p)} · Ж {num(d.f)} · У {num(d.c)} г</div>
        </div>
      </div>
      {d.meals.map((m) => (
        <div key={m.meal}>
          <div className="sectionTitle"><h2>{m.meal}</h2><span className="small muted num">{num(m.kcal)} ккал</span></div>
          <div className="card">
            {m.dishes.map((id) => (
              <div key={id} style={{ marginBottom: 10 }}>
                <h3>{DISHES[id].name}</h3>
              </div>
            ))}
            <div className="list">
              {m.items.map((it) => (
                <div className="item" key={it.key} style={{ padding: "8px 2px" }}>
                  <div className="grow small">{PRODUCTS[it.key].short}</div>
                  <div className="small num gold">{it.amount} {PRODUCTS[it.key].unit === "шт" ? "шт." : PRODUCTS[it.key].unit}</div>
                </div>
              ))}
            </div>
            <div className="row wrap" style={{ marginTop: 12 }}>
              <button className="btn sm" onClick={() => setOpen(open === m.meal ? null : m.meal)}>{open === m.meal ? "Скрыть рецепт" : "Рецепт и замены"}</button>
              {day === todayIdx && <button className="btn primary sm" onClick={async () => { await logPlanMeal(profile, today, m.meal); toast("Записано в дневник"); }}><Icon.check /> В дневник</button>}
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
      <div className="note section">Крупы и макароны — вес в сухом виде, мясо и рыба — в сыром. Масло: 1 чайная ложка ≈ 5 мл.</div>
    </div>
  );
}
