// Общие элементы интерфейса: иконки, кольцо, полоски КБЖУ, нижний лист, уведомление
import { ReactNode, useEffect, useState } from "react";
import { num } from "../lib/dates";
import { useTheme } from "../lib/theme";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
export const Icon = {
  today: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg>,
  diary: () => <svg viewBox="0 0 24 24" {...P}><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M9 8h6M9 12h6" /></svg>,
  dumbbell: () => <svg viewBox="0 0 24 24" {...P}><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /></svg>,
  body: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 19l4-8 4 4 4-7 4 11" /></svg>,
  more: () => <svg viewBox="0 0 24 24" {...P}><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>,
  menu: () => <svg viewBox="0 0 24 24" {...P}><path d="M7 3v8a2 2 0 0 0 2 2v8M7 3v5M11 3v5M17 3c-2 2-2 6 0 8v10" /></svg>,
  cart: () => <svg viewBox="0 0 24 24" {...P}><path d="M3 4h2l2.4 11h10l2-8H6.3" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg>,
  pill: () => <svg viewBox="0 0 24 24" {...P}><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M10 9.5l4.6 6.5" /></svg>,
  drop: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 3.5s6 6.6 6 10.5a6 6 0 0 1-12 0c0-3.9 6-10.5 6-10.5z" /></svg>,
  chart: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  user: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>,
  plus: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 5v14M5 12h14" /></svg>,
  minus: () => <svg viewBox="0 0 24 24" {...P}><path d="M5 12h14" /></svg>,
  check: () => <svg viewBox="0 0 24 24" {...P} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  x: () => <svg viewBox="0 0 24 24" {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  left: () => <svg viewBox="0 0 24 24" {...P}><path d="M15 5l-7 7 7 7" /></svg>,
  right: () => <svg viewBox="0 0 24 24" {...P}><path d="M9 5l7 7-7 7" /></svg>,
  scan: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 9v6M10 9v6M13 9v6M17 9v6" /></svg>,
  search: () => <svg viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>,
  camera: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  bell: () => <svg viewBox="0 0 24 24" {...P}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>,
  trash: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>,
  sun: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></svg>,
  moon: () => <svg viewBox="0 0 24 24" {...P}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>,
  star: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z" /></svg>,
};

/** Кольцо прогресса */
export function Ring({ value, max, size = 180, stroke = 12, color = "url(#goldRing)", track = "var(--track)", children }: { value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const k = Math.max(0, Math.min(1, max ? value / max : 0));
  const over = max && value > max * 1.05;
  return (
    <div className="ringWrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <defs>
          <linearGradient id="goldRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3dcaa" /><stop offset="55%" stopColor="#d8b26e" /><stop offset="100%" stopColor="#a9823f" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} style={{ stroke: track }} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={over ? "#e8877a" : color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - k)} style={{ transition: "stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="ringCenter">{children}</div>
    </div>
  );
}

export function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const k = Math.min(100, max ? (value / max) * 100 : 0);
  return (
    <div className="macro">
      <div className="row between small"><span className="muted">{label}</span><span className="num">{num(value)} <span className="dim">/ {num(max)} г</span></span></div>
      <div className="bar"><i style={{ width: `${k}%`, background: color }} /></div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  return (
    <div className="sheetWrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {title && <div className="row between" style={{ marginBottom: 14 }}><h2>{title}</h2><button className="iconBtn" onClick={onClose} aria-label="Закрыть"><Icon.x /></button></div>}
        {children}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button className={"toggle" + (on ? " on" : "")} onClick={() => onChange(!on)} aria-pressed={on} />;
}

let toastFn: ((t: string) => void) | null = null;
export function toast(t: string) { toastFn?.(t); }
export function ToastHost() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    toastFn = (x) => { setT(x); setTimeout(() => setT(null), 2200); };
    return () => { toastFn = null; };
  }, []);
  return t ? <div className="toast">{t}</div> : null;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** Текст с **жирными** фрагментами */
export function Rich({ text }: { text: string }) {
  return <>{text.split("**").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>))}</>;
}

/** Кнопка «день / ночь»: переключает оформление одним нажатием */
export function ThemeButton({ className = "" }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  return (
    <button className={"iconBtn themeBtn " + className} onClick={toggle} aria-label={resolved === "dark" ? "Включить дневной режим" : "Включить ночной режим"} title={resolved === "dark" ? "Дневной режим" : "Ночной режим"}>
      {resolved === "dark" ? <Icon.sun /> : <Icon.moon />}
    </button>
  );
}
