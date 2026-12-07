// Карточка на главной: попросить разрешение на уведомления (iPhone разрешает спросить только по нажатию кнопки)
import { useEffect, useState } from "react";
import { MODE } from "../lib/db";
import { enablePush, pushState, PushState } from "../lib/push";
import { InstallGuide } from "../pages/Profile";
import { toast } from "./ui";

const HIDE = "bl:pushPromptHidden";

export function PushPrompt() {
  const [ps, setPs] = useState<PushState | null>(null);
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE) === "1");
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushState().then(setPs).catch(() => setPs("unsupported")); }, []);
  if (MODE !== "cloud" || hidden || !ps || ps === "on" || ps === "unsupported" || ps === "local-only") return null;

  const hide = () => { localStorage.setItem(HIDE, "1"); setHidden(true); };
  const enable = async () => {
    setBusy(true);
    try {
      const r = await enablePush();
      setPs(r);
      if (r === "on") toast("Уведомления включены 🔔");
    } catch {
      toast("Не получилось включить — попробуйте в «Профиле»");
    } finally { setBusy(false); }
  };

  return (
    <div className="card lux" style={{ marginBottom: 14 }}>
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div className="eyebrow">Напоминания 🔔</div>
        <button className="btn sm ghost" onClick={hide} aria-label="Скрыть">Позже</button>
      </div>
      {ps === "need-install" ? (
        <>
          <p className="small" style={{ margin: "6px 0 10px" }}>На iPhone уведомления приходят, только если сайт добавлен на экран «Домой» и открыт оттуда:</p>
          <InstallGuide />
        </>
      ) : ps === "denied" ? (
        <p className="small muted" style={{ margin: "6px 0 0" }}>Уведомления запрещены. Включить: Настройки iPhone → Уведомления → Billionaires → «Допуск уведомлений».</p>
      ) : (
        <>
          <p className="small" style={{ margin: "6px 0 12px" }}>Вода каждые 2 часа (если норма не выпита), еда, БАДы, тренировка, растяжка и итог дня. Тихие часы — с 22:30 до 07:00, настраивается в «Профиле».</p>
          <button className="btn primary block" disabled={busy} onClick={enable}>{busy ? "Включаю…" : "Включить уведомления"}</button>
        </>
      )}
    </div>
  );
}
