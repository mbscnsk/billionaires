// Профиль, нормы, напоминания, установка на iPhone, резервная копия
import { useEffect, useState } from "react";
import { Toggle, toast } from "../components/ui";
import { exportAll, MODE } from "../lib/db";
import { iso, num, WEEKDAYS_SHORT } from "../lib/dates";
import { Settings } from "../lib/nutrition";
import { enablePush, isIOS, isStandalone, pushState, PushState, testNotification } from "../lib/push";
import { useSession } from "../lib/session";
import { ThemeMode, useTheme } from "../lib/theme";

export default function Profile() {
  const { profile, t, plan, saveProfile, signOut, email, weight } = useSession();
  const [ps, setPs] = useState<PushState>("off");
  useEffect(() => { pushState().then(setPs); }, []);
  if (!profile || !t || !plan) return null;
  const s = profile.settings;
  const setS = (patch: Partial<Settings>) => saveProfile({ settings: { ...s, ...patch } });

  const download = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `billionaires_${profile.plan_key}_${iso()}.json`;
    a.click();
  };

  return (
    <div className="fadeIn">
      <div className="eyebrow">Профиль</div>
      <h1 style={{ margin: "6px 0 16px" }}>{profile.name}</h1>

      <div className="card lux">
        <div className="cardHead"><span className="eyebrow">Норма сейчас</span><span className="tiny dim">формула Миффлина — Сан Жеора, активность 1,375</span></div>
        <div className="grid g4">
          <div><div className="kpi num">{num(t.kcal)}</div><div className="small muted">ккал</div></div>
          <div><div className="kpi num" style={{ color: "var(--p)" }}>{t.p}</div><div className="small muted">белки, г</div></div>
          <div><div className="kpi num" style={{ color: "var(--f)" }}>{t.f}</div><div className="small muted">жиры, г</div></div>
          <div><div className="kpi num" style={{ color: "var(--c)" }}>{t.c}</div><div className="small muted">углеводы, г</div></div>
        </div>
        <div className="small muted" style={{ marginTop: 12 }}>Базовый обмен {num(t.bmr)} ккал · расход {num(t.tdee)} ккал · вода {num(t.water)} мл. Пересчитывается сама при новом весе{weight ? ` (сейчас ${num(weight, 1)} кг)` : ""}.</div>
      </div>

      <div className="sectionTitle"><h2>Данные</h2></div>
      <div className="card fields">
        <label className="field"><span>Имя</span><input defaultValue={profile.name} onBlur={(e) => saveProfile({ name: e.target.value })} /></label>
        <label className="field"><span>Возраст</span><input inputMode="numeric" defaultValue={profile.age} onBlur={(e) => saveProfile({ age: +e.target.value || profile.age })} /></label>
        <label className="field"><span>Рост, см</span><input inputMode="numeric" defaultValue={profile.height} onBlur={(e) => saveProfile({ height: +e.target.value || profile.height })} /></label>
        <label className="field"><span>Цель, кг</span><input inputMode="decimal" defaultValue={profile.goal_weight} onBlur={(e) => saveProfile({ goal_weight: parseFloat(e.target.value.replace(",", ".")) || profile.goal_weight })} /></label>
        <label className="field full"><span>Начало плана (день 1 меню, неделя 1 тренировок)</span><input type="date" defaultValue={profile.start_date} onBlur={(e) => e.target.value && saveProfile({ start_date: e.target.value })} /></label>
        <div className="full"><div className="small muted" style={{ margin: "0 0 6px 4px" }}>Дни тренировок (А, Б, В)</div>
          <div className="chips">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} className={"chip" + (s.workoutDays.includes(d) ? " on" : "")} onClick={() => {
            const next = s.workoutDays.includes(d) ? s.workoutDays.filter((x) => x !== d) : [...s.workoutDays, d].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
            if (next.length <= 3) setS({ workoutDays: next });
          }}>{WEEKDAYS_SHORT[d]}</button>)}</div></div>
      </div>

      <div className="sectionTitle"><h2>Уведомления</h2></div>
      <div className="card stack">
        {ps === "need-install" && <InstallGuide />}
        {ps === "denied" && <div className="note bad">Уведомления запрещены. iPhone: Настройки → Уведомления → Billionaires → Допуск уведомлений.</div>}
        {(ps === "off" || ps === "local-only" || ps === "on") && (
          <div className="row between wrap">
            <span>{ps === "on" ? "Уведомления включены ✓" : ps === "local-only" ? "Разрешение есть. Напоминания по расписанию заработают после подключения облака." : "Уведомления выключены"}</span>
            <div className="row">{ps !== "on" && <button className="btn primary sm" onClick={async () => setPs(await enablePush())}>Включить</button>}
              <button className="btn sm" onClick={() => testNotification().catch(() => toast("Сначала включите уведомления"))}>Проверить</button></div>
          </div>
        )}
        {ps === "unsupported" && <div className="note">Этот браузер не поддерживает уведомления. На iPhone — откройте сайт в Safari и добавьте на экран «Домой».</div>}
        <div className="sep" />
        <Rem label="Вода" on={s.water.on} onChange={(on) => setS({ water: { ...s.water, on } })}>
          каждые <select value={s.water.everyMin} onChange={(e) => setS({ water: { ...s.water, everyMin: +e.target.value } })} style={{ width: "auto", padding: "6px 10px" }}>{[60, 90, 120, 150].map((m) => <option key={m} value={m}>{m} мин</option>)}</select> с {s.water.from} до {s.water.to}
        </Rem>
        <Rem label="Приёмы пищи" on={s.meals.on} onChange={(on) => setS({ meals: { ...s.meals, on } })}>
          <div className="row wrap">{Object.entries(s.meals.times).map(([m, tm]) => <label key={m} className="row small" style={{ gap: 6 }}>{m}<input type="time" value={tm} style={{ width: 110, padding: "6px 8px" }} onChange={(e) => setS({ meals: { ...s.meals, times: { ...s.meals.times, [m]: e.target.value } } })} /></label>)}</div>
        </Rem>
        <Rem label="БАДы" on={s.supps.on} onChange={(on) => setS({ supps: { on } })}>по времени приёма из карточек БАДов</Rem>
        <Rem label="Тренировка" on={s.workout.on} onChange={(on) => setS({ workout: { ...s.workout, on } })}>
          в дни тренировок в <input type="time" value={s.workout.time} style={{ width: 110, padding: "6px 8px" }} onChange={(e) => setS({ workout: { ...s.workout, time: e.target.value } })} />
        </Rem>
        <Rem label="Взвешивание" on={s.weigh.on} onChange={(on) => setS({ weigh: { ...s.weigh, on } })}>
          <select value={s.weigh.weekday} onChange={(e) => setS({ weigh: { ...s.weigh, weekday: +e.target.value } })} style={{ width: "auto", padding: "6px 10px" }}>{[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{WEEKDAYS_SHORT[d]}</option>)}</select> в {s.weigh.time}
        </Rem>
        <Rem label="Итог дня" on={s.summary.on} onChange={(on) => setS({ summary: { ...s.summary, on } })}>в {s.summary.time}: сколько съедено и выпито</Rem>
        <div className="small muted">Тишина с {s.quiet.from} до {s.quiet.to} — ничего не приходит.</div>
      </div>

      <div className="sectionTitle"><h2>Правила плана</h2></div>
      <div className="card"><ul style={{ margin: 0, paddingLeft: 18 }}>{plan.rules.map((r) => <li key={r} className="small" style={{ marginBottom: 6 }}>{r}</li>)}</ul></div>
      <div className="sectionTitle"><h2>Когда к врачу</h2></div>
      <div className="card"><ul style={{ margin: 0, paddingLeft: 18 }}>{plan.doctor.map((r) => <li key={r} className="small" style={{ marginBottom: 6 }}>{r}</li>)}</ul></div>

      <div className="sectionTitle"><h2>Оформление</h2></div>
      <ThemePicker />

      <div className="sectionTitle"><h2>Аккаунт</h2></div>
      <div className="card stack">
        <div className="small muted">{MODE === "cloud" ? `Вход: ${email}. Данные хранятся в облаке и видны только вам.` : "Демо-режим: данные хранятся только в этом браузере. После подключения облака они будут синхронизироваться между телефоном и ноутбуком."}</div>
        <div className="row wrap"><button className="btn sm" onClick={download}>Скачать резервную копию</button><button className="btn sm danger" onClick={signOut}>Выйти</button></div>
      </div>
    </div>
  );
}

function ThemePicker() {
  const { mode, set } = useTheme();
  const opts: { key: ThemeMode; label: string }[] = [
    { key: "auto", label: "Авто" }, { key: "light", label: "Дневной" }, { key: "dark", label: "Ночной" },
  ];
  return (
    <div className="card">
      <div className="themeSeg" role="radiogroup" aria-label="Оформление">
        {opts.map((o) => (
          <button key={o.key} role="radio" aria-checked={mode === o.key} className={mode === o.key ? "on" : ""} onClick={() => set(o.key)}>
            <span className={"sw " + o.key} />{o.label}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ marginTop: 10 }}>«Авто» — как в настройках телефона или ноутбука: днём светлый, вечером тёмный. Быстро переключить можно кнопкой ☀︎ / ☾ на главной.</div>
    </div>
  );
}

function Rem({ label, on, onChange, children }: { label: string; on: boolean; onChange: (v: boolean) => void; children: any }) {
  return (
    <div className="row between" style={{ alignItems: "flex-start", gap: 14 }}>
      <div><div>{label}</div><div className="small muted" style={{ marginTop: 4 }}>{children}</div></div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

export function InstallGuide() {
  if (isStandalone()) return null;
  return (
    <div className="note tip">
      <b>Как поставить на iPhone</b> (нужно для уведомлений):
      <ol style={{ margin: "6px 0 0", paddingLeft: 18 }}>
        <li>Откройте сайт в <b>Safari</b>.</li>
        <li>Нажмите «Поделиться» (квадрат со стрелкой) внизу экрана.</li>
        <li>Выберите «На экран „Домой“» → «Добавить».</li>
        <li>Откройте Billionaires с главного экрана и включите уведомления здесь, в профиле.</li>
      </ol>
      {!isIOS() && <div style={{ marginTop: 6 }}>На ноутбуке: в адресной строке Chrome — значок «Установить приложение».</div>}
    </div>
  );
}
