// Дневник питания по дням и приёмам пищи
import { useState } from "react";
import { AddFood } from "../components/AddFood";
import { Icon, Sheet, toast } from "../components/ui";
import { dishTitle, logPlanMeal, planMeals, totals } from "../lib/actions";
import { remove, Row, update, useTable } from "../lib/db";
import { DayModeSwitch } from "../components/DayMode";
import { addDays, human, iso, num, ru } from "../lib/dates";
import { useSession } from "../lib/session";

export const ate = (sex?: string) => (sex === "m" ? "Съел" : "Съела");

export default function Diary() {
  const { profile, targetsFor, isTraining } = useSession();
  const [date, setDate] = useState(iso());
  const diary = useTable("diary", { date }, { order: "created_at" });
  const [add, setAdd] = useState<string | null>(null);
  const [edit, setEdit] = useState<Row | null>(null);
  if (!profile) return null;
  const training = isTraining(date);
  const t = targetsFor(date)!;
  const meals = planMeals(profile, date, training);
  const all = totals(diary.rows);

  return (
    <div className="fadeIn">
      <div className="row between" style={{ marginBottom: 14 }}>
        <button className="iconBtn" onClick={() => setDate(addDays(date, -1))} aria-label="Назад"><Icon.left /></button>
        <div style={{ textAlign: "center" }}><div className="eyebrow">{ru(date)}</div><h1 style={{ fontSize: 30 }}>{human(date)}</h1></div>
        <button className="iconBtn" onClick={() => setDate(addDays(date, 1))} aria-label="Вперёд"><Icon.right /></button>
      </div>
      <DayModeSwitch date={date} />

      <div className="card lux">
        <div className="row between wrap" style={{ gap: 12 }}>
          <div><div className="eyebrow">Итого за день</div><div className="kpi num" style={{ marginTop: 4 }}>{num(all.kcal)} <span className="small muted">из {num(t.kcal)} ккал</span></div></div>
          <div className="row small num" style={{ gap: 16 }}>
            <span><span style={{ color: "var(--p)" }}>Б</span> {num(all.p)}/{t.p}</span>
            <span><span style={{ color: "var(--f)" }}>Ж</span> {num(all.f)}/{t.f}</span>
            <span><span style={{ color: "var(--c)" }}>У</span> {num(all.c)}/{t.c}</span>
          </div>
        </div>
      </div>

      {meals.map((m) => {
        const rows = diary.rows.filter((r) => r.meal === m.meal);
        const tt = totals(rows);
        return (
          <div key={m.meal}>
            <div className="sectionTitle"><h2>{m.meal}</h2><span className="small muted num">{num(tt.kcal)} / {num(m.kcal)} ккал</span></div>
            <div className="card">
              {rows.length > 0 && (
                <div className="list">
                  {rows.map((r) => (
                    <div className="item" key={r.id}>
                      <div className="grow" onClick={() => setEdit(r)} style={{ cursor: "pointer" }}>
                        <div className="title">{r.name}</div>
                        <div className="sub">{(r.items || []).map((i: any) => `${i.name} ${num(i.amount)} ${i.unit === "шт" ? "шт." : i.unit}`).join(", ")}</div>
                        <div className="sub num">{num(r.kcal)} ккал · Б {num(r.p)} · Ж {num(r.f)} · У {num(r.c)}</div>
                      </div>
                      <button className="iconBtn" onClick={() => remove("diary", r.id)} aria-label="Удалить"><Icon.trash /></button>
                    </div>
                  ))}
                </div>
              )}
              {!rows.length && (
                <div className="stack">
                  <div className="small muted">По плану: <span style={{ color: "var(--text)" }}>{dishTitle(m.dishes)}</span> · {num(m.kcal)} ккал</div>
                </div>
              )}
              <div className="row wrap" style={{ marginTop: 12 }}>
                {!rows.length && <button className="btn primary sm" onClick={async () => { await logPlanMeal(profile, date, m.meal, training); toast("Записано по плану"); }}><Icon.check /> {ate(profile.sex)} по плану</button>}
                {!rows.length && <button className="btn sm ghost" onClick={async () => { await logPlanMeal(profile, date, m.meal, training, 0.5); toast("Записана половина порции"); }}>Половину</button>}
                <button className="btn sm" onClick={() => setAdd(m.meal)}><Icon.plus /> Добавить</button>
              </div>
            </div>
          </div>
        );
      })}

      <AddFood open={!!add} onClose={() => setAdd(null)} date={date} meal={add || undefined} />
      <EditEntry row={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

/** Правка граммов в записи */
function EditEntry({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [rid, setRid] = useState<string | null>(null);
  if (row && row.id !== rid) { setRid(row.id); setItems((row.items || []).map((i: any) => ({ ...i }))); }
  if (!row) return null;
  const save = async () => {
    const next = items.map((i) => {
      const base = (row.items || []).find((x: any) => x.key === i.key);
      const k = base && base.amount ? i.amount / base.amount : 1;
      return { ...i, kcal: base.kcal * k, p: base.p * k, f: base.f * k, c: base.c * k };
    });
    const t = next.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.p, f: a.f + i.f, c: a.c + i.c }), { kcal: 0, p: 0, f: 0, c: 0 });
    await update("diary", row.id, { items: next, ...t });
    setRid(null);
    onClose();
  };
  return (
    <Sheet open={!!row} onClose={() => { setRid(null); onClose(); }} title="Изменить порцию">
      <div className="stack">
        <div className="muted small">{row.name}</div>
        {items.map((i, idx) => (
          <label className="field" key={i.key + idx}><span>{i.name}, {i.unit}</span>
            <input inputMode="decimal" value={i.amount} onChange={(e) => { const v = [...items]; v[idx] = { ...i, amount: parseFloat(e.target.value.replace(",", ".")) || 0 }; setItems(v); }} />
          </label>
        ))}
        <button className="btn primary block" onClick={save}>Сохранить</button>
      </div>
    </Sheet>
  );
}
