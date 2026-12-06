// Статистика: калории, БЖУ, вода, вес, тренировки, БАДы за период
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTable } from "../lib/db";
import { addDays, iso, num, ru } from "../lib/dates";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";


export default function Stats() {
  const { c } = useTheme();
  const tip = { contentStyle: { background: c.card2, border: `1px solid ${c.line2}`, borderRadius: 12, color: c.text }, cursor: { fill: c.cursor } };
  const { t, profile } = useSession();
  const [days, setDays] = useState(7);
  const from = addDays(iso(), -(days - 1));
  const diary = useTable("diary", {}, { gte: ["date", from] });
  const water = useTable("water", {}, { gte: ["date", from] });
  const body = useTable("body", {}, { gte: ["date", from], order: "date" });
  const wl = useTable("workout_log", {}, { gte: ["date", from] });
  const slog = useTable("supp_log", {}, { gte: ["date", from] });
  const supps = useTable("supplements", { active: true });
  const steps = useTable("steps", {}, { gte: ["date", from] });

  const data = useMemo(() => Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i);
    const dr = diary.rows.filter((r) => r.date === d);
    const sum = (k: string) => dr.reduce((a, r) => a + (r[k] || 0), 0);
    return { d: ru(d).slice(0, 5), kcal: Math.round(sum("kcal")), p: Math.round(sum("p")), f: Math.round(sum("f")), c: Math.round(sum("c")),
      water: water.rows.filter((r) => r.date === d).reduce((a, r) => a + r.ml, 0), steps: steps.rows.find((r) => r.date === d)?.steps || 0, logged: dr.length > 0 };
  }), [days, from, diary.rows, water.rows, steps.rows]);
  if (!t || !profile) return null;

  const logged = data.filter((x) => x.logged);
  const avg = (k: "kcal" | "p" | "f" | "c" | "water" | "steps", list = logged) => (list.length ? list.reduce((a, x) => a + x[k], 0) / list.length : 0);
  const workoutsDone = wl.rows.filter((r) => r.done).length;
  const workoutsPlanned = Math.round((days / 7) * 3);
  const suppPlanned = supps.rows.reduce((a, s) => a + (s.slots?.length || 0), 0) * days;
  const weights = body.rows.filter((r) => r.weight).map((r) => ({ d: ru(r.date).slice(0, 5), w: r.weight }));
  const dW = weights.length >= 2 ? weights[weights.length - 1].w - weights[0].w : null;
  const inRange = logged.filter((x) => Math.abs(x.kcal - t.kcal) <= t.kcal * 0.1).length;

  return (
    <div className="fadeIn">
      <div className="eyebrow">Статистика</div>
      <h1 style={{ margin: "6px 0 14px" }}>Прогресс</h1>
      <div className="chips" style={{ marginBottom: 16 }}>
        {[7, 30, 90].map((n) => <button key={n} className={"chip" + (days === n ? " on" : "")} onClick={() => setDays(n)}>{n === 7 ? "Неделя" : n === 30 ? "Месяц" : "3 месяца"}</button>)}
      </div>
      <div className="grid g4">
        <Kpi label="Ккал в среднем" value={num(avg("kcal"))} sub={`норма ${num(t.kcal)}`} />
        <Kpi label="Дней в норме ±10 %" value={`${inRange} / ${logged.length}`} sub="по заполненным дням" />
        <Kpi label="Тренировки" value={`${workoutsDone} / ${workoutsPlanned}`} sub="выполнено / по плану" />
        <Kpi label="Вес" value={dW === null ? "—" : `${dW > 0 ? "+" : ""}${num(dW, 1)} кг`} sub="за период" />
      </div>

      <Chart title="Калории по дням" note={`золотая линия — норма ${num(t.kcal)} ккал`}>
        <BarChart data={data} margin={{ left: -14, right: 6, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="d" tickLine={false} axisLine={false} interval="preserveStartEnd" /><YAxis tickLine={false} axisLine={false} />
          <Tooltip {...tip} /><ReferenceLine y={t.kcal} stroke={c.gold} strokeDasharray="4 4" /><Bar dataKey="kcal" name="Ккал" fill={c.gold2} radius={[6, 6, 0, 0]} /></BarChart>
      </Chart>
      <Chart title="Белки, жиры, углеводы" note={`норма: Б ${t.p} · Ж ${t.f} · У ${t.c} г`}>
        <BarChart data={data} margin={{ left: -14, right: 6, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="d" tickLine={false} axisLine={false} interval="preserveStartEnd" /><YAxis tickLine={false} axisLine={false} />
          <Tooltip {...tip} /><Bar dataKey="p" stackId="m" name="Белки" fill={c.p} /><Bar dataKey="f" stackId="m" name="Жиры" fill={c.f} /><Bar dataKey="c" stackId="m" name="Углеводы" fill={c.c} radius={[6, 6, 0, 0]} /></BarChart>
      </Chart>
      <div className="grid g2">
        <Chart title="Вода, мл" note={`в среднем ${num(avg("water", data))} мл`} h={180}>
          <BarChart data={data} margin={{ left: -14, right: 6, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="d" tickLine={false} axisLine={false} interval="preserveStartEnd" /><YAxis tickLine={false} axisLine={false} />
            <Tooltip {...tip} /><ReferenceLine y={t.water} stroke={c.water} strokeDasharray="4 4" /><Bar dataKey="water" name="Вода" fill={c.water2} radius={[6, 6, 0, 0]} /></BarChart>
        </Chart>
        <Chart title="Вес" note={weights.length < 2 ? "нужно 2 записи за период" : ""} h={180}>
          <LineChart data={weights} margin={{ left: -14, right: 6, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="d" tickLine={false} axisLine={false} /><YAxis domain={["dataMin - 1", "dataMax + 1"]} tickLine={false} axisLine={false} />
            <Tooltip {...tip} /><Line dataKey="w" stroke={c.gold} strokeWidth={2.5} dot={{ r: 3 }} name="Вес" /></LineChart>
        </Chart>
      </div>
      <div className="grid g2 section">
        <Kpi label="Шаги в среднем" value={num(avg("steps", data))} sub="в день" />
        <Kpi label="БАДы по графику" value={suppPlanned ? `${Math.round((slog.rows.length / suppPlanned) * 100)} %` : "—"} sub={suppPlanned ? `${slog.rows.length} из ${suppPlanned} приёмов` : "БАДы не добавлены"} />
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="card"><div className="eyebrow">{label}</div><div className="kpi num" style={{ marginTop: 8 }}>{value}</div><div className="small muted">{sub}</div></div>;
}
function Chart({ title, note, children, h = 220 }: { title: string; note?: string; children: any; h?: number }) {
  return (
    <div className="card section">
      <div className="cardHead"><span className="eyebrow">{title}</span>{note && <span className="tiny dim">{note}</span>}</div>
      <div style={{ height: h }}><ResponsiveContainer>{children}</ResponsiveContainer></div>
    </div>
  );
}
