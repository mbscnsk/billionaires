// Тренировка: подходы, повторы, вес, таймер отдыха, техника, история
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, Sheet, toast } from "../components/ui";
import { EXERCISES } from "../lib/data";
import { insert, update, useTable } from "../lib/db";
import { iso, num, ru } from "../lib/dates";
import { programWeek, progressionFor, setsCount, workoutKeyFor } from "../lib/nutrition";
import { Link } from "react-router-dom";
import { Rich } from "../components/ui";
import { useSession } from "../lib/session";

type SetRec = { reps: string; kg: string; done: boolean };

export default function Workout() {
  const { profile, plan, isTraining } = useSession();
  const date = iso();
  const training = isTraining(date);
  const todayKey = profile ? workoutKeyFor(profile, date, training) : null;
  const [key, setKey] = useState<string>(todayKey || "A");
  const log = useTable("workout_log", {}, { order: "date" });
  const week = profile ? programWeek(profile, date) : 1;
  const prog = plan ? progressionFor(plan, week) : null;
  const workout = plan?.workouts.find((w) => w.key === key);
  const nSets = prog ? setsCount(prog.sets) : 3;
  const restSec = prog ? parseInt(prog.rest) || 75 : 75;
  const existing = log.rows.find((r) => r.date === date && r.workout_key === key);
  const [sets, setSets] = useState<Record<string, SetRec[]>>({});
  const [tech, setTech] = useState<string | null>(null);
  const [rest, setRest] = useState(0);
  const timer = useRef<number | null>(null);

  // Прошлые веса для подсказки
  const lastWeights = useMemo(() => {
    const res: Record<string, string> = {};
    log.rows.filter((r) => r.workout_key === key && r.date !== date).forEach((r) => {
      Object.entries(r.sets || {}).forEach(([ex, arr]: any) => { const w = arr.filter((s: SetRec) => s.kg).pop(); if (w) res[ex] = w.kg; });
    });
    return res;
  }, [log.rows, key, date]);

  useEffect(() => {
    if (!workout) return;
    if (existing?.sets) { setSets(existing.sets); return; }
    const s: Record<string, SetRec[]> = {};
    workout.exercises.forEach((e) => (s[e.name] = Array.from({ length: nSets }, () => ({ reps: "", kg: lastWeights[e.name] || "", done: false }))));
    setSets(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, existing?.id, nSets, workout?.key]);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const startRest = () => {
    if (timer.current) clearInterval(timer.current);
    setRest(restSec);
    timer.current = window.setInterval(() => setRest((r) => { if (r <= 1) { clearInterval(timer.current!); navigator.vibrate?.(300); return 0; } return r - 1; }), 1000);
  };

  if (!profile || !plan || !workout || !prog) return null;
  const total = Object.values(sets).flat().length;
  const done = Object.values(sets).flat().filter((s) => s.done).length;

  const setVal = (ex: string, i: number, patch: Partial<SetRec>) => {
    const next = { ...sets, [ex]: sets[ex].map((s, j) => (j === i ? { ...s, ...patch } : s)) };
    setSets(next);
    if (patch.done) startRest();
    persist(next, false);
  };
  const persist = async (s: Record<string, SetRec[]>, finished: boolean) => {
    if (existing) await update("workout_log", existing.id, { sets: s, done: finished || existing.done });
    else await insert("workout_log", { date, workout_key: key, week, sets: s, done: finished });
  };
  const history = [...log.rows].filter((r) => r.done).reverse().slice(0, 8);

  return (
    <div className="fadeIn">
      <div className="eyebrow">Неделя {week} из 8 · {prog.sets} подхода · отдых {prog.rest}</div>
      <h1 style={{ margin: "6px 0 14px" }}>Тренировка {workout.title}</h1>
      {!training && <div className="note tip" style={{ marginBottom: 14 }}>Сегодня день без силовой — день восстановления. {plan.stretch ? <>Сделайте <Link to="/stretch">растяжку на шпагат</Link> и прогуляйтесь.</> : "Быстрая ходьба 30 минут и сон."} Если решили тренироваться сегодня — переключите день на «С тренировкой» на главной: меню и норма подстроятся.</div>}
      <div className="chips" style={{ marginBottom: 14 }}>
        {plan.workouts.map((w) => <button key={w.key} className={"chip" + (w.key === key ? " on" : "")} onClick={() => setKey(w.key)}>{w.title.split(" ")[0]}{w.key === todayKey ? " · сегодня" : ""}</button>)}
      </div>
      <div className="card lux">
        <div className="row between wrap" style={{ gap: 10 }}>
          <div><div className="kpi num">{done} / {total}</div><div className="small muted">подходов выполнено</div></div>
          {rest > 0 ? <div className="timer goldText num">{Math.floor(rest / 60)}:{String(rest % 60).padStart(2, "0")}</div>
            : <button className="btn sm" onClick={startRest}>Таймер отдыха {restSec} с</button>}
        </div>
        <div className="note tip" style={{ marginTop: 12 }}>{prog.note}</div>
      </div>

      <details className="card section">
        <summary style={{ cursor: "pointer" }}><b>Разминка 5–7 минут</b></summary>
        <ul className="small muted">{EXERCISES.warmup.map((w) => <li key={w}>{w}</li>)}</ul>
      </details>

      {workout.exercises.map((e, idx) => (
        <div className="card" key={e.name}>
          <div className="row between">
            <div><div className="eyebrow">{idx + 1} · {e.reps}</div><h3 style={{ marginTop: 4 }}>{e.name}</h3></div>
            <button className="btn sm ghost" onClick={() => setTech(e.name)}>Техника</button>
          </div>
          <div className="setRow tiny dim" style={{ marginTop: 10 }}><span>#</span><span style={{ textAlign: "center" }}>Повторы</span><span style={{ textAlign: "center" }}>Вес, кг</span><span /></div>
          {(sets[e.name] || []).map((s, i) => (
            <div className="setRow" key={i}>
              <span className="muted num">{i + 1}</span>
              <input inputMode="numeric" placeholder={e.reps.split(" ")[0]} value={s.reps} onChange={(ev) => setVal(e.name, i, { reps: ev.target.value })} />
              <input inputMode="decimal" placeholder={lastWeights[e.name] || "—"} value={s.kg} onChange={(ev) => setVal(e.name, i, { kg: ev.target.value })} />
              <button className={"check" + (s.done ? " on" : "")} onClick={() => setVal(e.name, i, { done: !s.done })}>{s.done && <Icon.check />}</button>
            </div>
          ))}
        </div>
      ))}

      <details className="card">
        <summary style={{ cursor: "pointer" }}><b>Заминка 5–10 минут</b></summary>
        {plan.stretch
          ? <><ul className="small muted">{plan.stretch.after.map((w) => <li key={w.name}>{w.name} — {w.dose}</li>)}</ul><Link className="small" to="/stretch">Техника — в разделе «Растяжка» →</Link></>
          : <ul className="small muted">{EXERCISES.cooldown.map((w) => <li key={w}>{w}</li>)}</ul>}
      </details>

      <button className="btn primary block section" onClick={async () => { await persist(sets, true); toast("Тренировка сохранена. Отлично!"); }}>
        {existing?.done ? "Сохранено ✓ — обновить" : "Завершить тренировку"}
      </button>

      <div className="sectionTitle"><h2>История</h2></div>
      <div className="card">
        {history.length ? (
          <div className="list">{history.map((r) => (
            <div className="item" key={r.id}><div className="grow"><div className="title">Тренировка {r.workout_key} · неделя {r.week}</div>
              <div className="sub">{ru(r.date)} · {Object.values(r.sets || {}).flat().filter((s: any) => s.done).length} подходов</div></div></div>
          ))}</div>
        ) : <div className="muted small">Здесь появятся выполненные тренировки.</div>}
      </div>

      {plan.stretch && <Link to="/stretch" className="card lux section" style={{ display: "block", color: "inherit" }}><div className="eyebrow">Шпагат к лету 2027</div><h3 style={{ marginTop: 6 }}>Растяжка: упражнения этапа, таймер и прогресс →</h3></Link>}

      <div className="sectionTitle"><h2>Восстановление</h2></div>
      <div className="card">
        <ul style={{ margin: 0, paddingLeft: 18 }}>{plan.recovery.map((r) => <li key={r} className="small" style={{ marginBottom: 6 }}><Rich text={r} /></li>)}</ul>
        <div className="eyebrow" style={{ marginTop: 12 }}>Признаки, что вы не восстанавливаетесь</div>
        <ul className="small muted" style={{ paddingLeft: 18 }}>{plan.recoverySigns.map((r) => <li key={r}>{r}</li>)}</ul>
        <div className="note warn">{plan.recoveryDo}</div>
      </div>

      <div className="sectionTitle"><h2>Неделя</h2></div>
      <div className="card"><div className="list">{plan.week.map((w) => <div className="item" key={w.day}><div className="grow">{w.day}</div><div className="small muted">{w.what}</div></div>)}</div></div>

      <Sheet open={!!tech} onClose={() => setTech(null)} title={tech || ""}>
        <p style={{ marginTop: 0 }}>{tech && EXERCISES.tech[tech]}</p>
        {plan.gastritis && <div className="note warn">Тренируйтесь через 1,5–2 часа после еды. Усилие — на выдохе.</div>}
      </Sheet>
    </div>
  );
}

export { num };
