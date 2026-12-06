// Растяжка на шпагат: этап по дате, упражнения с таймером, отметка занятия, замеры и график
import { useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Icon, Rich, Sheet, toast } from "../components/ui";
import { insert, remove, useTable } from "../lib/db";
import { iso, nowHM, ru } from "../lib/dates";
import { stretchPhase, weekFromStart } from "../lib/nutrition";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";

export default function Stretch() {
  const { profile, plan, isTraining } = useSession();
  const { c } = useTheme();
  const date = iso();
  const log = useTable("stretch_log", {}, { order: "date" });
  const [tech, setTech] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [total, setTotal] = useState(0);
  const timer = useRef<number | null>(null);
  const [m, setM] = useState({ left: "", right: "", side: "" });
  const [showAll, setShowAll] = useState(false);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const measures = useMemo(() => log.rows.filter((r) => r.left_cm != null || r.right_cm != null || r.side_cm != null)
    .map((r) => ({ date: ru(r.date).slice(0, 5), "Левая впереди": r.left_cm ?? undefined, "Правая впереди": r.right_cm ?? undefined, "Поперечный": r.side_cm ?? undefined })), [log.rows]);
  if (!profile || !plan) return null;
  const st = plan.stretch;
  if (!st) return <div className="card">Программа растяжки на шпагат составлена для Маши. Для восстановления — раздел «Тренировки».</div>;

  const week = weekFromStart(profile, date);
  const phase = stretchPhase(plan, week)!;
  const training = isTraining(date);
  const items = training ? st.after : phase.items;
  const doneToday = log.rows.find((r) => r.date === date && r.done);
  const sessions = log.rows.filter((r) => r.done).length;

  const startTimer = (sec: number) => {
    if (timer.current) clearInterval(timer.current);
    setLeft(sec); setTotal(sec);
    timer.current = window.setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(timer.current!); navigator.vibrate?.([200, 100, 200]); return 0; } return x - 1; }), 1000);
  };
  const toggleDone = async () => {
    if (doneToday) await remove("stretch_log", doneToday.id);
    else { await insert("stretch_log", { date, done: true, at: nowHM() }); toast("Растяжка отмечена ✨"); }
  };
  const save = async () => {
    const v = (s: string) => (s.trim() === "" ? null : parseFloat(s.replace(",", ".")));
    if (v(m.left) == null && v(m.right) == null && v(m.side) == null) return;
    await insert("stretch_log", { date, done: false, left_cm: v(m.left), right_cm: v(m.right), side_cm: v(m.side) });
    setM({ left: "", right: "", side: "" }); toast("Замер сохранён");
  };
  const last = [...log.rows].reverse().find((r) => r.left_cm != null || r.right_cm != null);

  return (
    <div className="fadeIn">
      <div className="eyebrow">Неделя {week} · этап «{phase.name}» · {phase.dates}</div>
      <h1 style={{ margin: "6px 0 14px" }}>Шпагат к лету 2027</h1>

      <div className="card lux">
        <div className="row between wrap" style={{ gap: 10 }}>
          <div><div className="kpi num">{sessions}</div><div className="small muted">занятий растяжкой</div></div>
          {last && <div><div className="kpi num">{last.left_cm ?? "—"} / {last.right_cm ?? "—"}</div><div className="small muted">см до пола: левая / правая, {ru(last.date)}</div></div>}
          {left > 0 ? <div className="timer goldText num">{left} с</div>
            : <div className="row" style={{ gap: 6 }}>{[30, 45, 60].map((s) => <button key={s} className="btn sm" onClick={() => startTimer(s)}>{s} с</button>)}</div>}
        </div>
        {left > 0 && <div className="bar" style={{ marginTop: 12 }}><i style={{ width: `${(1 - left / total) * 100}%`, background: "var(--goldGrad)" }} /></div>}
      </div>

      <div className="sectionTitle"><h2>{training ? "Сегодня — 10 минут после силовой" : "Сегодняшнее занятие"}</h2><span className="small muted">{training ? "" : phase.freq.split(";")[0]}</span></div>
      <div className="card">
        {!training && <div className="small muted" style={{ marginBottom: 8 }}>Сначала разминка 5–7 минут: ходьба на месте, вращения в суставах, приседания без веса.</div>}
        {items.map((it, i) => (
          <div className="stretchItem" key={it.name} onClick={() => setTech(it.name)}>
            <span className="muted num">{i + 1}</span>
            <div className="grow"><div>{it.name}</div><div className="small gold">{it.dose}</div></div>
            <span className="small muted">Техника</span>
          </div>
        ))}
        <button className={"btn block section " + (doneToday ? "" : "primary")} onClick={toggleDone}>
          {doneToday ? <><Icon.check /> Растяжка сегодня выполнена</> : "Отметить растяжку выполненной"}
        </button>
      </div>

      <div className="sectionTitle"><h2>Замер шпагата</h2><span className="small muted">раз в 2 недели, в субботу</span></div>
      <div className="card">
        <div className="small muted" style={{ marginBottom: 10 }}>{st.test[0]}</div>
        <div className="fields">
          <label className="field"><span>Левая впереди, см</span><input inputMode="decimal" value={m.left} onChange={(e) => setM({ ...m, left: e.target.value })} /></label>
          <label className="field"><span>Правая впереди, см</span><input inputMode="decimal" value={m.right} onChange={(e) => setM({ ...m, right: e.target.value })} /></label>
          <label className="field"><span>Поперечный, см</span><input inputMode="decimal" value={m.side} onChange={(e) => setM({ ...m, side: e.target.value })} /></label>
        </div>
        <button className="btn primary block section" onClick={save}>Сохранить замер</button>
        {measures.length > 0 && (
          <div style={{ height: 220, marginTop: 14 }}>
            <ResponsiveContainer>
              <LineChart data={measures} margin={{ left: -18, right: 8, top: 8 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="date" tick={{ fill: c.muted, fontSize: 11 }} />
                <YAxis tick={{ fill: c.muted, fontSize: 11 }} domain={[0, "auto"]} />
                <Tooltip contentStyle={{ background: c.card2, border: `1px solid ${c.line2}`, borderRadius: 12, color: c.text }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line dataKey="Левая впереди" stroke={c.gold} strokeWidth={2} dot connectNulls />
                <Line dataKey="Правая впереди" stroke={c.gold2} strokeWidth={2} dot connectNulls />
                <Line dataKey="Поперечный" stroke={c.grey} strokeWidth={2} dot connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="tiny dim" style={{ marginTop: 8 }}>Цель — 0 см: таз на полу. Чем ниже линия, тем ближе шпагат.</div>
      </div>

      <div className="sectionTitle"><h2>Цель и правила</h2></div>
      <div className="card">
        <ul style={{ margin: 0, paddingLeft: 18 }}>{st.goal.map((g) => <li key={g} className="small" style={{ marginBottom: 6 }}><Rich text={g} /></li>)}</ul>
        <div className="eyebrow" style={{ marginTop: 12 }}>Безопасность</div>
        <ul className="small muted" style={{ paddingLeft: 18 }}>{st.safety.map((g) => <li key={g}>{g}</li>)}</ul>
      </div>

      <div className="sectionTitle"><h2>Все этапы</h2><button className="btn sm ghost" onClick={() => setShowAll(!showAll)}>{showAll ? "Свернуть" : "Показать"}</button></div>
      {showAll && st.phases.map((p) => (
        <div className="card" key={p.weeks} style={{ opacity: p === phase ? 1 : 0.75 }}>
          <div className="eyebrow">Недели {p.weeks} · {p.dates}{p === phase ? " · сейчас" : ""}</div>
          <h3 style={{ margin: "6px 0" }}>{p.name}</h3>
          <div className="small muted" style={{ marginBottom: 6 }}>{p.freq}</div>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{p.items.map((it) => <li key={it.name}>{it.name} — {it.dose}</li>)}</ul>
        </div>
      ))}

      <Sheet open={!!tech} onClose={() => setTech(null)} title={tech || ""}>
        <p style={{ marginTop: 0 }}>{tech && st.tech[tech]}</p>
        <div className="row" style={{ gap: 6 }}>{[30, 45, 60].map((s) => <button key={s} className="btn sm" onClick={() => { startTimer(s); setTech(null); }}>Таймер {s} с</button>)}</div>
        <div className="note warn" style={{ marginTop: 12 }}>Натяжение — 6–7 из 10, без рывков. Резкая боль или «прострел» по ноге — выйти из позы.</div>
      </Sheet>
    </div>
  );
}
