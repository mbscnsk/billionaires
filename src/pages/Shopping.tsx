// Общий список покупок на неделю (по меню обоих)
import { useMemo, useState } from "react";
import { Icon } from "../components/ui";
import { PLANS, PRODUCTS } from "../lib/data";
import { insert, remove, upsert, useTable } from "../lib/db";
import { addDays, mondayOf, iso, ru, num } from "../lib/dates";
import { planDayIndex, workoutFor } from "../lib/nutrition";
import { useSession } from "../lib/session";

const DEPTS = ["Мясо и рыба", "Молочное и яйца", "Крупы, хлеб", "Овощи", "Фрукты и ягоды", "Прочее"];

function qty(key: string, total: number) {
  const u = PRODUCTS[key].unit;
  if (u === "шт") return `${Math.ceil(total)} шт.`;
  const step = total > 100 ? 50 : 10;
  const t = Math.ceil(total / step) * step;
  if (t >= 1000) return `≈ ${num(t / 1000, 2).replace(/0+$/, "").replace(/,$/, "")} ${u === "мл" ? "л" : "кг"}`;
  return `${t} ${u}`;
}

export default function Shopping() {
  const { profile, isTraining } = useSession();
  // В воскресенье по умолчанию показываем следующую неделю — закупка обычно на неё
  const [weekShift, setWeekShift] = useState(new Date().getDay() === 0 ? 1 : 0);
  const [both, setBoth] = useState(true);
  const [newItem, setNewItem] = useState("");
  const monday = addDays(mondayOf(iso()), weekShift * 7);
  const checks = useTable("shopping", { week: monday });

  const totals = useMemo(() => {
    if (!profile) return {} as Record<string, number>;
    const keys: ("masha" | "vitya")[] = both ? ["masha", "vitya"] : [profile.plan_key];
    const res: Record<string, number> = {};
    for (let i = 0; i < 7; i++) {
      const date = addDays(monday, i);
      const idx = planDayIndex(profile, date);
      // Свой тип дня — по отметкам, у второго человека — по расписанию тренировок
      for (const k of keys) {
        const tr = k === profile.plan_key ? isTraining(date) : workoutFor(profile, date) !== null;
        for (const m of (tr ? PLANS[k].daysTrain : PLANS[k].days)[idx].meals) for (const it of m.items) res[it.key] = (res[it.key] || 0) + it.amount;
      }
    }
    return res;
  }, [profile, both, monday, isTraining]);

  if (!profile) return null;
  const checked = (key: string) => checks.rows.find((r) => r.key === key)?.checked;
  const toggle = (key: string) => upsert("shopping", { id: `${monday}:${key}`, week: monday, key, checked: !checked(key) });
  const custom = checks.rows.filter((r) => r.custom);
  const doneCount = Object.keys(totals).filter((k) => checked(k)).length;

  return (
    <div className="fadeIn">
      <div className="eyebrow">Список покупок</div>
      <h1 style={{ margin: "6px 0 14px" }}>{ru(monday)} — {ru(addDays(monday, 6))}</h1>
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <div className="chips">
          <button className={"chip" + (weekShift === 0 ? " on" : "")} onClick={() => setWeekShift(0)}>Эта неделя</button>
          <button className={"chip" + (weekShift === 1 ? " on" : "")} onClick={() => setWeekShift(1)}>Следующая</button>
          <button className={"chip" + (both ? " on" : "")} onClick={() => setBoth(true)}>На двоих</button>
          <button className={"chip" + (!both ? " on" : "")} onClick={() => setBoth(false)}>Только мне</button>
        </div>
      </div>
      <div className="card lux">
        <div className="row between"><span>Куплено <span className="gold num">{doneCount}</span> из {Object.keys(totals).length}</span>
          <span className="small muted">Список общий — отметки видят оба</span></div>
        <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${(doneCount / Math.max(1, Object.keys(totals).length)) * 100}%`, background: "var(--goldGrad)" }} /></div>
        <div className="row wrap small" style={{ marginTop: 12, gap: 14 }}>
          <a href="https://apps.apple.com/us/app/-/id1612339265" target="_blank" rel="noreferrer">«Семечка» («Подсолнух») →</a>
          <a href="https://apps.apple.com/us/app/id1535011268" target="_blank" rel="noreferrer">«Жар.Птица» →</a>
        </div>
      </div>
      {DEPTS.map((dept) => {
        const keys = Object.keys(totals).filter((k) => PRODUCTS[k].dept === dept).sort((a, b) => PRODUCTS[a].name.localeCompare(PRODUCTS[b].name));
        if (!keys.length) return null;
        return (
          <div key={dept}>
            <div className="sectionTitle"><h3>{dept}</h3></div>
            <div className="card" style={{ padding: "6px 16px" }}>
              <div className="list">
                {keys.map((k) => (
                  <div className="item" key={k} onClick={() => toggle(k)} style={{ cursor: "pointer", opacity: checked(k) ? 0.45 : 1 }}>
                    <span className={"check" + (checked(k) ? " on" : "")}>{checked(k) && <Icon.check />}</span>
                    <div className="grow" style={{ textDecoration: checked(k) ? "line-through" : "none" }}>{PRODUCTS[k].name}</div>
                    <span className="small num gold">{qty(k, totals[k])}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
      <div className="sectionTitle"><h3>Дополнительно</h3></div>
      <div className="card">
        <div className="list">
          {custom.map((r) => (
            <div className="item" key={r.id}>
              <button className={"check" + (r.checked ? " on" : "")} onClick={() => upsert("shopping", { ...r, checked: !r.checked })}>{r.checked && <Icon.check />}</button>
              <div className="grow" style={{ textDecoration: r.checked ? "line-through" : "none" }}>{r.name}</div>
              <button className="iconBtn" onClick={() => remove("shopping", r.id)}><Icon.trash /></button>
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <input placeholder="Корица, зелёный чай…" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
          <button className="btn" onClick={async () => { if (newItem.trim()) { await insert("shopping", { week: monday, key: "custom", name: newItem.trim(), custom: true, checked: false }); setNewItem(""); } }}>Добавить</button>
        </div>
      </div>
      <div className="note section small">Цены магазины не публикуют — смотрите в приложениях. Если нет оленины — берите индейку; нет горбуши — сига, муксуна или треску.</div>
    </div>
  );
}
