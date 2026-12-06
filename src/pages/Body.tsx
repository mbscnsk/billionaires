// Вес, замеры, давление (для Вити), фото прогресса
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Icon, Sheet, toast } from "../components/ui";
import { compressImage } from "../lib/actions";
import { insert, remove, useTable } from "../lib/db";
import { iso, num, ru } from "../lib/dates";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";

export default function Body() {
  const { profile, weight, plan } = useSession();
  const { c } = useTheme();
  const body = useTable("body", {}, { order: "date" });
  const photos = useTable("photos", {}, { order: "date" });
  const [open, setOpen] = useState(false);
  const isV = profile?.plan_key === "vitya";

  const chart = useMemo(() => {
    const rows = body.rows.filter((r) => r.weight);
    return rows.map((r, i) => {
      const win = rows.slice(Math.max(0, i - 6), i + 1).map((x) => x.weight);
      return { d: ru(r.date).slice(0, 5), w: r.weight, avg: +(win.reduce((a, b) => a + b, 0) / win.length).toFixed(1) };
    });
  }, [body.rows]);
  if (!profile || !plan) return null;
  const start = profile.start_weight;
  const delta = weight ? weight - start : 0;

  return (
    <div className="fadeIn">
      <div className="eyebrow">Тело</div>
      <div className="row between" style={{ margin: "6px 0 16px" }}><h1>Вес и замеры</h1><button className="btn primary" onClick={() => setOpen(true)}><Icon.plus /> Записать</button></div>

      <div className="grid g3">
        <div className="card lux"><div className="eyebrow">Сейчас</div><div className="big num" style={{ marginTop: 8 }}>{weight ? num(weight, 1) : num(start, 1)}</div><div className="small muted">кг</div></div>
        <div className="card"><div className="eyebrow">С начала</div><div className="kpi num" style={{ marginTop: 8, color: delta <= 0 ? "var(--ok)" : "var(--f)" }}>{delta > 0 ? "+" : ""}{num(delta, 1)} кг</div><div className="small muted">старт {num(start, 1)} кг</div></div>
        <div className="card"><div className="eyebrow">Цель</div><div className="kpi num" style={{ marginTop: 8 }}>{num(profile.goal_weight, 1)} кг</div>
          <div className="small muted">{plan.goal === "lose" ? `осталось ${num(Math.max(0, (weight ?? start) - profile.goal_weight), 1)} кг` : "держим вес ± 1 кг"}</div></div>
      </div>

      <div className="card section">
        <div className="cardHead"><span className="eyebrow">Динамика веса</span><span className="tiny dim">золотая линия — среднее за 7 записей</span></div>
        {chart.length >= 2 ? (
          <div style={{ height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={chart} margin={{ left: -18, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="d" tickLine={false} axisLine={false} />
                <YAxis domain={["dataMin - 1", "dataMax + 1"]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: c.card2, border: `1px solid ${c.line2}`, borderRadius: 12, color: c.text }} />
                <ReferenceLine y={profile.goal_weight} stroke={c.ok} strokeDasharray="4 4" />
                <Line dataKey="w" stroke={c.faint} dot={{ r: 2 }} strokeWidth={1} name="Вес" />
                <Line dataKey="avg" stroke={c.gold} dot={false} strokeWidth={2.5} name="Среднее" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="muted small">Нужно хотя бы две записи веса. Взвешивайтесь утром натощак, после туалета.</div>}
      </div>

      <div className="sectionTitle"><h2>Записи</h2></div>
      <div className="card" style={{ overflowX: "auto" }}>
        {body.rows.length ? (
          <table className="tbl num">
            <thead><tr><th>Дата</th><th className="r">Вес</th><th className="r">Талия</th>{isV ? <><th className="r">Давление</th><th className="r">Пульс</th></> : <><th className="r">Бёдра</th><th className="r">Грудь</th></>}<th /></tr></thead>
            <tbody>
              {[...body.rows].reverse().map((r) => (
                <tr key={r.id}><td>{ru(r.date)}</td><td className="r">{r.weight ? num(r.weight, 1) : "—"}</td><td className="r">{r.waist ?? "—"}</td>
                  {isV ? <><td className="r">{r.bp_sys ? `${r.bp_sys}/${r.bp_dia}` : "—"}</td><td className="r">{r.pulse ?? "—"}</td></> : <><td className="r">{r.hips ?? "—"}</td><td className="r">{r.chest ?? "—"}</td></>}
                  <td className="r"><button className="iconBtn" onClick={() => remove("body", r.id)}><Icon.trash /></button></td></tr>
              ))}
            </tbody>
          </table>
        ) : <div className="muted small">Пока нет записей.</div>}
      </div>

      <div className="sectionTitle"><h2>Фото прогресса</h2>
        <label className="btn sm"><Icon.camera /> Добавить<input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          const data = await compressImage(f, 900, 0.75);
          await insert("photos", { date: iso(), data }); toast("Фото сохранено");
        }} /></label></div>
      <div className="card">
        {photos.rows.length ? <div className="photoGrid">{photos.rows.map((p) => <div key={p.id}><img src={p.data} alt="" /><div className="tiny dim" style={{ marginTop: 4 }}>{ru(p.date)}</div></div>)}</div>
          : <div className="muted small">Раз в 2 недели в одной и той же одежде и при одинаковом свете. Видите их только вы.</div>}
      </div>

      <AddBody open={open} onClose={() => setOpen(false)} isV={isV} />
    </div>
  );
}

function AddBody({ open, onClose, isV }: { open: boolean; onClose: () => void; isV: boolean }) {
  const [v, setV] = useState<Record<string, string>>({ date: iso() });
  const n = (s?: string) => (s ? parseFloat(s.replace(",", ".")) : null);
  const save = async () => {
    await insert("body", { date: v.date, weight: n(v.weight), waist: n(v.waist), hips: n(v.hips), chest: n(v.chest), bp_sys: n(v.bp_sys), bp_dia: n(v.bp_dia), pulse: n(v.pulse) });
    toast("Записано"); setV({ date: iso() }); onClose();
  };
  const F = (k: string, label: string) => <label className="field"><span>{label}</span><input inputMode="decimal" value={v[k] || ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  return (
    <Sheet open={open} onClose={onClose} title="Новая запись">
      <div className="fields">
        <label className="field full"><span>Дата</span><input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></label>
        {F("weight", "Вес, кг")}{F("waist", "Талия, см")}
        {isV ? <>{F("bp_sys", "Давление верхнее")}{F("bp_dia", "Давление нижнее")}{F("pulse", "Пульс в покое")}</> : <>{F("hips", "Бёдра, см")}{F("chest", "Грудь, см")}</>}
        <div className="full"><button className="btn primary block" onClick={save}>Сохранить</button></div>
      </div>
    </Sheet>
  );
}
