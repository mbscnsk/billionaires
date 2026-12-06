// Сессия: кто вошёл, его профиль и нормы
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MODE, list, remove, setDbUser, supabase, upsert, useTable } from "./db";
import { defaultProfile, Profile, targets, Targets, DEFAULT_SETTINGS, workoutFor } from "./nutrition";
import { iso } from "./dates";
import { PLANS, Plan } from "./data";

type Ctx = {
  userId: string | null; email: string | null; profile: Profile | null; plan: Plan | null;
  weight: number | null; t: Targets | null; ready: boolean;
  /** Тип дня: с тренировкой или без. По умолчанию — по расписанию, можно переключить на любую дату */
  isTraining: (date: string) => boolean;
  setTraining: (date: string, on: boolean) => Promise<void>;
  targetsFor: (date: string) => Targets | null;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
  signOut: () => Promise<void>; localLogin: (key: "masha" | "vitya") => void;
};
const C = createContext<Ctx>(null as any);
export const useSession = () => useContext(C);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  // Вход: облако или локальный выбор пользователя
  useEffect(() => {
    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const u = data.session?.user;
        setDbUser(u?.id ?? null);
        setUserId(u?.id ?? null);
        setEmail(u?.email ?? null);
        if (!u) setReady(true);
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
        setDbUser(s?.user?.id ?? null);
        setUserId(s?.user?.id ?? null);
        setEmail(s?.user?.email ?? null);
        if (!s?.user) { setProfile(null); setReady(true); }
      });
      return () => sub.subscription.unsubscribe();
    } else {
      const k = localStorage.getItem("bl:localUser");
      if (k) { setDbUser(k); setUserId(k); }
      else setReady(true);
    }
  }, []);

  // Профиль
  const loadProfile = useCallback(async () => {
    if (!userId) return;
    const rows = await list("profiles", { id: userId });
    if (rows[0]) {
      const p = rows[0] as any as Profile;
      p.settings = { ...DEFAULT_SETTINGS, ...(p.settings || {}) };
      setProfile(p);
    } else if (MODE === "local") {
      const key = userId === "local-vitya" ? "vitya" : "masha";
      const p = defaultProfile(userId, key);
      await upsert("profiles", p as any);
      setProfile(p);
    } else setProfile(null); // в облаке — экран выбора плана
    setReady(true);
  }, [userId]);
  useEffect(() => { loadProfile(); }, [loadProfile]);

  // Последний вес
  const body = useTable("body", {}, { order: "date" });
  const weight = useMemo(() => {
    const w = body.rows.filter((r) => r.weight).map((r) => r.weight as number);
    return w.length ? w[w.length - 1] : null;
  }, [body.rows]);

  const plan = profile ? PLANS[profile.plan_key] : null;

  // Тип дня: отметки пользователя поверх расписания тренировок
  const modes = useTable("day_mode");
  const isTraining = useCallback((date: string) => {
    const r = modes.rows.find((x) => x.date === date);
    if (r) return !!r.training;
    return profile ? workoutFor(profile, date) !== null : false;
  }, [modes.rows, profile]);
  const setTraining = async (date: string, on: boolean) => {
    if (!profile) return;
    const r = modes.rows.find((x) => x.date === date);
    const byPlan = workoutFor(profile, date) !== null;
    if (on === byPlan) { if (r) await remove("day_mode", r.id); return; }
    await upsert("day_mode", { id: r?.id ?? `${profile.id}:${date}`, date, training: on } as any);
  };
  const targetsFor = (date: string) => (profile ? targets(profile, weight, isTraining(date)) : null);
  const t = targetsFor(iso());

  const saveProfile = async (patch: Partial<Profile>) => {
    if (!userId) return;
    const next = { ...(profile ?? {}), ...patch, id: userId } as Profile;
    await upsert("profiles", next as any);
    setProfile(next);
  };
  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    localStorage.removeItem("bl:localUser");
    setDbUser(null); setUserId(null); setProfile(null);
  };
  const localLogin = (key: "masha" | "vitya") => {
    const id = `local-${key}`;
    localStorage.setItem("bl:localUser", id);
    setDbUser(id); setReady(false); setUserId(id);
  };

  return <C.Provider value={{ userId, email, profile, plan, weight, t, ready, saveProfile, signOut, localLogin, isTraining, setTraining, targetsFor }}>{children}</C.Provider>;
}
