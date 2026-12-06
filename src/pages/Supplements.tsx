// БАДы: карточки, подсказки по времени и сочетаниям, отметки приёма
import { useMemo, useState } from "react";
import { Icon, Sheet, toast } from "../components/ui";
import { mealTags } from "../lib/actions";
import { insert, remove, Row, update, useTable } from "../lib/db";
import { iso, ru } from "../lib/dates";
import { useSession } from "../lib/session";
import { adviceFor, checkSupps, kindByKey, KINDS, Slot, slotLabel, SLOTS, Supp } from "../lib/supplements";

export default function Supplements() {
  const { profile, plan } = useSession();
  const supps = useTable("supplements", {}, { order: "created_at" });
  const diary = useTable("diary", { date: iso() });
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const warnings = useMemo(() => checkSupps(supps.rows as any as Supp[], mealTags(diary.rows), !!plan?.gastritis), [supps.rows, diary.rows, plan]);
  if (!profile || !plan) return null;

  return (
    <div className="fadeIn">
      <div className="eyebrow">Биологически активные добавки</div>
      <div className="row between" style={{ margin: "6px 0 14px" }}><h1>БАДы</h1><button className="btn primary" onClick={() => setEdit("new")}><Icon.plus /> Добавить</button></div>
      <div className="note warn">Это справка, а не назначение. Начинать приём — после анализов и консультации врача{plan.gastritis ? ", при подозрении на гастрит — обязательно" : ""}.</div>

      {supps.rows.length ? supps.rows.map((s) => {
        const k = kindByKey(s.kind);
        const w = warnings[s.id] || [];
        return (
          <div className="card section" key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
            <div className="row between">
              <div><div className="eyebrow">{k?.name ?? "Добавка"}</div><h3 style={{ marginTop: 4 }}>{s.name}</h3>
                <div className="small muted">{(s.slots || []).map((x: Slot) => slotLabel(x)).join(" · ")}{s.dose ? ` · ${s.dose}` : ""}{s.end_date ? ` · до ${ru(s.end_date)}` : ""}</div></div>
              <button className="btn sm ghost" onClick={() => setEdit(s)}>Изменить</button>
            </div>
            {k && <div className="small" style={{ marginTop: 10 }}><span className="gold">Как принимать:</span> {k.how}</div>}
            {w.length > 0 && <div style={{ marginTop: 10 }}>{w.map((x, i) => <div key={i} className={"note " + x.level}>{x.text}</div>)}</div>}
          </div>
        );
      }) : <div className="card section"><div className="muted">Добавьте БАД — сайт подскажет время приёма и проверит сочетания с другими добавками и с едой в дневнике.</div></div>}

      <div className="sectionTitle"><h2>Сначала анализы</h2></div>
      <div className="card"><ul style={{ margin: 0, paddingLeft: 18 }}>{plan.tests.map((t) => <li key={t} className="small" style={{ marginBottom: 4 }}>{t}</li>)}</ul></div>

      <div className="sectionTitle"><h2>Справочник</h2></div>
      <div className="grid g2">
        {KINDS.slice(0, 6).map((k) => (
          <div className="card" key={k.key}>
            <h3>{k.name}</h3>
            <div className="small muted" style={{ marginTop: 6 }}>{k.why}</div>
            <div className="small" style={{ marginTop: 8 }}><span className="gold">Когда:</span> {k.slots.map(slotLabel).join(", ").toLowerCase()}. {k.how}</div>
            {k.avoid.length > 0 && <div className="small" style={{ marginTop: 6 }}><span className="gold">Не вместе с:</span> {k.avoid.map((a) => (a.kind ? kindByKey(a.kind)?.name : a.tag === "dairy" ? "молочным" : "чаем и кофе")).join(", ").toLowerCase()} — интервал 2 ч.</div>}
          </div>
        ))}
      </div>
      <div className="note bad section">Не покупать: жиросжигатели, «таблетки для похудения», мочегонные и слабительные чаи, «детокс». Вред есть, пользы для похудения нет.</div>

      <EditSupp row={edit} onClose={() => setEdit(null)} gastritis={plan.gastritis} />
    </div>
  );
}

function EditSupp({ row, onClose, gastritis }: { row: Row | "new" | null; onClose: () => void; gastritis: boolean }) {
  const isNew = row === "new";
  const init = isNew || !row ? { name: "", dose: "", slots: [] as Slot[], active: true, end_date: "", prescribed: "", notes: "" } : (row as any);
  const [v, setV] = useState<any>(init);
  const [rid, setRid] = useState<any>(null);
  if (row && rid !== (isNew ? "new" : (row as Row).id)) { setRid(isNew ? "new" : (row as Row).id); setV(init); }
  const adv = adviceFor(v.name || "", gastritis);
  const toggleSlot = (s: Slot) => setV({ ...v, slots: v.slots.includes(s) ? v.slots.filter((x: Slot) => x !== s) : [...v.slots, s] });

  const save = async () => {
    if (!v.name.trim()) return;
    const data = { name: v.name.trim(), kind: adv.kind?.key ?? null, dose: v.dose, slots: v.slots.length ? v.slots : adv.slots, active: v.active, end_date: v.end_date || null, prescribed: v.prescribed, notes: v.notes };
    if (isNew) await insert("supplements", data);
    else await update("supplements", (row as Row).id, data);
    toast("Сохранено"); setRid(null); onClose();
  };

  return (
    <Sheet open={!!row} onClose={() => { setRid(null); onClose(); }} title={isNew ? "Новый БАД" : "Изменить"}>
      <div className="stack">
        <label className="field"><span>Название (как на упаковке)</span><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Например: Магний цитрат, Аквадетрим, Омега-3" /></label>
        {v.name && (adv.kind || adv.bad) && (
          <div className="fadeIn">
            {adv.bad && <div className="note bad">{adv.bad}</div>}
            {adv.kind && <>
              <div className="note tip"><b>{adv.kind.name}.</b> {adv.kind.why} <br /><b>Как:</b> {adv.kind.how}</div>
              <div className="note"><b>Лучшее время:</b> {adv.kind.slots.map(slotLabel).join(" или ").toLowerCase()}.
                {adv.kind.avoid.length > 0 && <> <b>Не вместе с:</b> {adv.kind.avoid.map((a) => (a.kind ? kindByKey(a.kind)?.name : a.tag === "dairy" ? "молочными продуктами" : "чаем и кофе")).join(", ").toLowerCase()} — интервал {adv.kind.avoid[0].hours} ч.</>}
                {adv.kind.good.length > 0 && <> <b>Хорошо с:</b> {adv.kind.good.map((g) => kindByKey(g)?.name).filter(Boolean).join(", ")}.</>}</div>
              {adv.gastritisNote && <div className="note warn"><b>При гастрите:</b> {adv.gastritisNote}</div>}
              {adv.kind.needsTests && <div className="note warn">{adv.kind.needsTests}</div>}
            </>}
          </div>
        )}
        <label className="field"><span>Доза (как назначено)</span><input value={v.dose} onChange={(e) => setV({ ...v, dose: e.target.value })} placeholder="1 капсула, 2 000 МЕ, 200 мг…" /></label>
        <div><div className="small muted" style={{ margin: "0 0 6px 4px" }}>Когда принимать {adv.kind && !v.slots.length && <span className="gold">· по умолчанию: {slotLabel(adv.slots[0]).toLowerCase()}</span>}</div>
          <div className="chips" style={{ flexWrap: "wrap" }}>{SLOTS.map((s) => <button key={s.key} className={"chip" + (v.slots.includes(s.key) ? " on" : "")} onClick={() => toggleSlot(s.key)}>{s.label}</button>)}</div></div>
        <div className="fields">
          <label className="field"><span>Курс до</span><input type="date" value={v.end_date || ""} onChange={(e) => setV({ ...v, end_date: e.target.value })} /></label>
          <label className="field"><span>Кто назначил</span><input value={v.prescribed || ""} onChange={(e) => setV({ ...v, prescribed: e.target.value })} placeholder="Терапевт, …" /></label>
        </div>
        <label className="row between"><span>Принимаю сейчас</span><button className={"toggle" + (v.active ? " on" : "")} onClick={() => setV({ ...v, active: !v.active })} /></label>
        <button className="btn primary block" onClick={save}>Сохранить</button>
        {!isNew && row && <button className="btn danger block" onClick={async () => { await remove("supplements", (row as Row).id); setRid(null); onClose(); }}>Удалить</button>}
      </div>
    </Sheet>
  );
}
