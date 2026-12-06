// Переключатель «день с тренировкой / без»: меняет меню, норму КБЖУ, воду и тренировку дня
import { num } from "../lib/dates";
import { workoutFor } from "../lib/nutrition";
import { useSession } from "../lib/session";
import { toast } from "./ui";

export function DayModeSwitch({ date, compact = false }: { date: string; compact?: boolean }) {
  const { isTraining, setTraining, targetsFor, profile } = useSession();
  if (!profile) return null;
  const on = isTraining(date);
  const t = targetsFor(date)!;
  const byPlan = workoutFor(profile, date) !== null;
  const set = async (v: boolean) => {
    if (v === on) return;
    await setTraining(date, v);
    toast(v ? "День с тренировкой: меню и норма обновлены" : "День без тренировки: меню и норма обновлены");
  };
  return (
    <div className={compact ? "dayMode" : "card dayMode"}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div>
          <div className="eyebrow">Этот день</div>
          <div className="small muted" style={{ marginTop: 4 }}>
            Норма <span className="gold num">{num(t.kcal)} ккал</span> · Б {t.p} · Ж {t.f} · У {t.c} г
            {on !== byPlan && <> · <span className="gold">изменено вручную</span></>}
          </div>
        </div>
        <div className="chips" role="radiogroup" aria-label="Тип дня">
          <button className={"chip" + (!on ? " on" : "")} aria-checked={!on} role="radio" onClick={() => set(false)}>Без тренировки</button>
          <button className={"chip" + (on ? " on" : "")} aria-checked={on} role="radio" onClick={() => set(true)}>С тренировкой</button>
        </div>
      </div>
    </div>
  );
}
