// Оформление: дневной и ночной режим. «Авто» — как в настройках телефона (днём светлая, ночью тёмная).
import { useSyncExternalStore } from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type Resolved = "light" | "dark";
const KEY = "bl:theme";

/** Цвета для графиков (в SVG-атрибутах CSS-переменные не работают) */
export const PALETTE: Record<Resolved, Record<string, string>> = {
  dark: {
    bg: "#0a0a0c", card2: "#1c1c22", text: "#f4f0e8", muted: "#9b968b", grid: "rgba(255,255,255,.06)", cursor: "rgba(255,255,255,.04)",
    gold: "#e2c080", gold2: "#b8924f", grey: "#8a8a96", faint: "rgba(255,255,255,.35)",
    p: "#9fc3e6", f: "#e9b97a", c: "#a7d3a0", water: "#7fc4e8", water2: "#4fa3cf", ok: "rgba(143,209,158,.5)", line2: "rgba(226,192,128,.3)",
  },
  light: {
    bg: "#f6f1e8", card2: "#fffdf9", text: "#1d1913", muted: "#6c6558", grid: "rgba(40,30,10,.08)", cursor: "rgba(40,30,10,.04)",
    gold: "#a87b2f", gold2: "#c9a35c", grey: "#8b8478", faint: "rgba(40,30,10,.3)",
    p: "#3d7ab3", f: "#c47a1f", c: "#4b944a", water: "#2f8fc0", water2: "#2f8fc0", ok: "rgba(61,154,85,.55)", line2: "rgba(150,110,40,.35)",
  },
};

const mq = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
let mode: ThemeMode = ((typeof localStorage !== "undefined" && localStorage.getItem(KEY)) as ThemeMode) || "auto";
const listeners = new Set<() => void>();

function resolve(m: ThemeMode): Resolved {
  if (m === "auto") return mq?.matches === false ? "light" : "dark";
  return m;
}

/** Применить тему к странице: атрибут для CSS и цвет строки состояния */
function apply() {
  const r = resolve(mode);
  document.documentElement.dataset.theme = r;
  document.documentElement.style.colorScheme = r;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PALETTE[r].bg);
  listeners.forEach((l) => l());
}

export function initTheme() {
  apply();
  mq?.addEventListener("change", () => mode === "auto" && apply());
}

export function setTheme(m: ThemeMode) {
  mode = m;
  localStorage.setItem(KEY, m);
  apply();
}

function snapshot() {
  return `${mode}|${resolve(mode)}`;
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTheme() {
  const s = useSyncExternalStore(subscribe, snapshot);
  const [m, r] = s.split("|") as [ThemeMode, Resolved];
  return { mode: m, resolved: r, c: PALETTE[r], set: setTheme, toggle: () => setTheme(r === "dark" ? "light" : "dark") };
}
