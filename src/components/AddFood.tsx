// Добавление еды в дневник: поиск, штрихкод, свой продукт
import { useEffect, useMemo, useRef, useState } from "react";
import { insert, useTable } from "../lib/db";
import { byBarcode, Food, foodMacros, searchLocal, searchOff } from "../lib/food";
import { num } from "../lib/dates";
import { Icon, Sheet, toast } from "./ui";

export const MEALS = ["Завтрак", "Обед", "Перекус", "Ужин"];

export function mealByTime(): string {
  const h = new Date().getHours();
  if (h < 11) return "Завтрак";
  if (h < 15) return "Обед";
  if (h < 18) return "Перекус";
  return "Ужин";
}

export function AddFood({ open, onClose, date, meal: meal0 }: { open: boolean; onClose: () => void; date: string; meal?: string }) {
  const [tab, setTab] = useState<"search" | "scan" | "manual">("search");
  const [q, setQ] = useState("");
  const [off, setOff] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Food | null>(null);
  const [amount, setAmount] = useState("100");
  const [meal, setMeal] = useState(meal0 || mealByTime());
  const custom = useTable("custom_foods");
  const customFoods: Food[] = useMemo(() => custom.rows.map((r) => ({ key: "custom:" + r.id, name: r.name, kcal: r.kcal, p: r.p, f: r.f, c: r.c, unit: "г", tags: r.tags || [], source: "custom" as const })), [custom.rows]);
  const local = useMemo(() => searchLocal(q, customFoods), [q, customFoods]);

  useEffect(() => { if (open) { setMeal(meal0 || mealByTime()); setPicked(null); setQ(""); setOff([]); setTab("search"); } }, [open, meal0]);

  // Поиск в открытой базе — с задержкой, чтобы не спамить запросами
  useEffect(() => {
    if (tab !== "search" || q.trim().length < 3) { setOff([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try { setOff(await searchOff(q)); } catch { setOff([]); } finally { setLoading(false); }
    }, 600);
    return () => clearTimeout(t);
  }, [q, tab]);

  const pick = (f: Food) => {
    setPicked(f);
    setAmount(f.unit === "шт" ? "1" : "100");
  };

  const save = async () => {
    if (!picked) return;
    const a = parseFloat(amount.replace(",", ".")) || 0;
    const m = foodMacros(picked, a);
    await insert("diary", {
      date, meal, name: picked.name + (picked.brand ? ` (${picked.brand})` : ""), source: picked.source,
      items: [{ key: picked.key, name: picked.name, amount: a, unit: picked.unit, ...m }],
      kcal: m.kcal, p: m.p, f: m.f, c: m.c, tags: picked.tags,
    });
    toast(`Записано: ${picked.name}`);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Добавить еду">
      <div className="chips" style={{ marginBottom: 14 }}>
        {MEALS.map((m) => <button key={m} className={"chip" + (meal === m ? " on" : "")} onClick={() => setMeal(m)}>{m}</button>)}
      </div>
      {picked ? (
        <AmountStep food={picked} amount={amount} setAmount={setAmount} onBack={() => setPicked(null)} onSave={save} />
      ) : (
        <>
          <div className="chips" style={{ marginBottom: 14 }}>
            <button className={"chip" + (tab === "search" ? " on" : "")} onClick={() => setTab("search")}>Поиск</button>
            <button className={"chip" + (tab === "scan" ? " on" : "")} onClick={() => setTab("scan")}>Штрихкод</button>
            <button className={"chip" + (tab === "manual" ? " on" : "")} onClick={() => setTab("manual")}>Свой продукт</button>
          </div>
          {tab === "search" && (
            <>
              <input autoFocus placeholder="Творог, гречка, йогурт «Простоквашино»…" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="list" style={{ marginTop: 8 }}>
                {local.map((f) => <FoodRow key={f.key} f={f} onClick={() => pick(f)} />)}
                {loading && <div className="muted small" style={{ padding: 12 }}>Ищу в базе Open Food Facts…</div>}
                {off.map((f) => <FoodRow key={f.key} f={f} onClick={() => pick(f)} />)}
                {q.length >= 3 && !loading && !local.length && !off.length && <div className="empty">Ничего не нашлось — добавьте свой продукт.</div>}
              </div>
            </>
          )}
          {tab === "scan" && <Scanner onFound={pick} />}
          {tab === "manual" && <ManualFood onCreated={pick} />}
        </>
      )}
    </Sheet>
  );
}

function FoodRow({ f, onClick }: { f: Food; onClick: () => void }) {
  return (
    <button className="item" style={{ background: "none", border: "none", borderBottom: "1px solid var(--line)", textAlign: "left", cursor: "pointer", width: "100%" }} onClick={onClick}>
      <div className="grow">
        <div className="title">{f.name}{f.brand && <span className="dim"> · {f.brand}</span>}</div>
        <div className="sub">{num(f.kcal)} ккал · Б {num(f.p, 1)} · Ж {num(f.f, 1)} · У {num(f.c, 1)} на {f.unit === "шт" ? "100 г" : `100 ${f.unit}`}</div>
      </div>
      {f.source !== "plan" && <span className="pill">{f.source === "off" ? "база" : "мой"}</span>}
    </button>
  );
}

function AmountStep({ food, amount, setAmount, onBack, onSave }: { food: Food; amount: string; setAmount: (s: string) => void; onBack: () => void; onSave: () => void }) {
  const a = parseFloat(amount.replace(",", ".")) || 0;
  const m = foodMacros(food, a);
  const presets = food.unit === "шт" ? [1, 2, 3] : [50, 100, 150, 200, 250];
  return (
    <div className="stack fadeIn">
      <button className="btn ghost sm" onClick={onBack}><Icon.left /> Назад</button>
      <h3>{food.name}</h3>
      <label className="field"><span>Количество, {food.unit}</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
      </label>
      <div className="chips">{presets.map((p) => <button key={p} className="chip" onClick={() => setAmount(String(p))}>{p} {food.unit}</button>)}</div>
      <div className="card" style={{ padding: 14 }}>
        <div className="row between"><span className="kpi num">{num(m.kcal)} <span className="small muted">ккал</span></span>
          <span className="small num"><span style={{ color: "var(--p)" }}>Б {num(m.p, 1)}</span> · <span style={{ color: "var(--f)" }}>Ж {num(m.f, 1)}</span> · <span style={{ color: "var(--c)" }}>У {num(m.c, 1)}</span></span></div>
      </div>
      <button className="btn primary block" onClick={onSave}>Записать</button>
    </div>
  );
}

function ManualFood({ onCreated }: { onCreated: (f: Food) => void }) {
  const [v, setV] = useState({ name: "", kcal: "", p: "", f: "", c: "" });
  const n = (s: string) => parseFloat(s.replace(",", ".")) || 0;
  const save = async () => {
    if (!v.name || !v.kcal) return;
    const r = await insert("custom_foods", { name: v.name, kcal: n(v.kcal), p: n(v.p), f: n(v.f), c: n(v.c), tags: [] });
    onCreated({ key: "custom:" + r.id, name: v.name, kcal: n(v.kcal), p: n(v.p), f: n(v.f), c: n(v.c), unit: "г", tags: [], source: "custom" });
  };
  return (
    <div className="fields">
      <label className="field full"><span>Название</span><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Например, сырник из кулинарии" /></label>
      <label className="field"><span>Ккал на 100 г</span><input inputMode="decimal" value={v.kcal} onChange={(e) => setV({ ...v, kcal: e.target.value })} /></label>
      <label className="field"><span>Белки, г</span><input inputMode="decimal" value={v.p} onChange={(e) => setV({ ...v, p: e.target.value })} /></label>
      <label className="field"><span>Жиры, г</span><input inputMode="decimal" value={v.f} onChange={(e) => setV({ ...v, f: e.target.value })} /></label>
      <label className="field"><span>Углеводы, г</span><input inputMode="decimal" value={v.c} onChange={(e) => setV({ ...v, c: e.target.value })} /></label>
      <div className="full"><button className="btn primary block" onClick={save}>Сохранить и выбрать</button></div>
      <div className="full tiny dim">Цифры — с этикетки, «на 100 г». Продукт сохранится в «Мои продукты».</div>
    </div>
  );
}

function Scanner({ onFound }: { onFound: (f: Food) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState("Наведите камеру на штрихкод");
  const [code, setCode] = useState("");
  const done = useRef(false);

  const lookup = async (c: string) => {
    setStatus(`Код ${c}, ищу продукт…`);
    const f = await byBarcode(c).catch(() => null);
    if (f) onFound(f);
    else { setStatus(`Продукт ${c} не найден в базе — добавьте его как «Свой продукт».`); done.current = false; }
  };

  useEffect(() => {
    let controls: { stop: () => void } | null = null;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (res) => {
          if (res && !done.current) { done.current = true; lookup(res.getText()); }
        });
      } catch {
        setStatus("Камера недоступна. Введите цифры штрихкода вручную.");
      }
    })();
    return () => controls?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="stack">
      <video ref={video} playsInline muted style={{ width: "100%", borderRadius: 18, background: "#000", aspectRatio: "4/3", objectFit: "cover" }} />
      <div className="small muted">{status}</div>
      <div className="row"><input inputMode="numeric" placeholder="4600000000000" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn" onClick={() => code && lookup(code)}>Найти</button></div>
    </div>
  );
}
