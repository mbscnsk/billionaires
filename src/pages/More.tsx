// Раздел «Ещё» (на телефоне) и экран воды
import { QuickWater } from "../components/QuickWater";
import { Link } from "react-router-dom";
import { Icon } from "../components/ui";
import { insert, remove, useTable } from "../lib/db";
import { iso, num, nowHM } from "../lib/dates";
import { useSession } from "../lib/session";

const LINKS = [
  { to: "/menu", label: "Меню на 14 дней", sub: "рецепты и замены", icon: Icon.menu },
  { to: "/shopping", label: "Покупки", sub: "общий список на двоих", icon: Icon.cart },
  { to: "/supplements", label: "БАДы", sub: "время приёма и сочетания", icon: Icon.pill },
  { to: "/water", label: "Вода", sub: "график по часам", icon: Icon.drop },
  { to: "/stats", label: "Статистика", sub: "неделя, месяц, 3 месяца", icon: Icon.chart },
  { to: "/profile", label: "Профиль и уведомления", sub: "нормы, напоминания, копия данных", icon: Icon.user },
];

export default function More() {
  return (
    <div className="fadeIn">
      <div className="eyebrow">Разделы</div>
      <h1 style={{ margin: "6px 0 16px" }}>Ещё</h1>
      <div className="grid g2">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="card row" style={{ color: "inherit", gap: 14 }}>
            <div className="iconBtn" style={{ width: 44, height: 44, color: "var(--gold)" }}><l.icon /></div>
            <div className="grow"><div>{l.label}</div><div className="small muted">{l.sub}</div></div>
            <Icon.right />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function Water() {
  const { plan, t, profile, isTraining } = useSession();
  const date = iso();
  const water = useTable("water", { date }, { order: "created_at" });
  if (!plan || !t || !profile) return null;
  const total = water.rows.reduce((a, r) => a + r.ml, 0);
  const goal = t.water + (isTraining(date) ? plan.waterTrainingMl : 0);
  return (
    <div className="fadeIn">
      <div className="eyebrow">Вода</div>
      <h1 style={{ margin: "6px 0 16px" }}><span className="goldText num">{num(total)}</span> <span className="muted" style={{ fontSize: 22 }}>/ {num(goal)} мл</span></h1>
      <div className="card lux">
        <div className="bar" style={{ height: 10 }}><i style={{ width: `${Math.min(100, (total / goal) * 100)}%`, background: "linear-gradient(90deg,#9fd6f2,#4fa3cf)" }} /></div>
        <div className="row wrap" style={{ marginTop: 14 }}>
          {[150, 250, 330, 500].map((ml) => <button key={ml} className="btn sm" onClick={() => insert("water", { date, ml, at: nowHM() })}>+ {ml} мл</button>)}
        </div>
        {plan.gastritis && <div className="note tip" style={{ marginTop: 12 }}>Тёплая вода, не ледяная и не газированная. Пить за 20–30 минут до еды и через 30–60 минут после.</div>}
      </div>
      <div className="grid g2 section">
        <div className="card">
          <div className="cardHead"><span className="eyebrow">План на день</span></div>
          <div className="list">{plan.water.map((w) => <div className="item" key={w.time}><span className="gold num" style={{ width: 92 }}>{w.time}</span><div className="grow small">{w.what}</div><span className="small muted num">{w.ml ? `${w.ml} мл` : "—"}</span></div>)}</div>
        </div>
        <div className="card">
          <div className="cardHead"><span className="eyebrow">Сегодня выпито</span></div>
          {water.rows.length ? <div className="list">{water.rows.map((r) => <div className="item" key={r.id}><span className="num muted" style={{ width: 60 }}>{r.at}</span><div className="grow">{r.ml} мл</div><button className="iconBtn" onClick={() => remove("water", r.id)}><Icon.trash /></button></div>)}</div>
            : <div className="muted small">Пока ничего. Начните со стакана тёплой воды.</div>}
        </div>
      </div>
      <QuickWater />
    </div>
  );
}
