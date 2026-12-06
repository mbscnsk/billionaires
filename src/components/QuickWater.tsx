// Вода без входа в приложение: значок на иконке, личная ссылка для «Команд» iPhone и инструкция по виджету
import { useEffect, useState } from "react";
import { MODE, useTable } from "../lib/db";
import { iso } from "../lib/dates";
import { useSession } from "../lib/session";
import { toast } from "./ui";

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL || ""}/functions/v1/quick-log`;

/** Сколько стаканов по 250 мл осталось до нормы сегодня */
function useGlassesLeft() {
  const { plan, t, isTraining } = useSession();
  const date = iso();
  const water = useTable("water", { date });
  if (!plan || !t) return null;
  const goal = t.water + (isTraining(date) ? plan.waterTrainingMl : 0);
  const now = water.rows.reduce((a, r) => a + (r.ml || 0), 0);
  return Math.max(0, Math.ceil((goal - now) / 250));
}

/** Число на значке приложения (экран «Домой»): сколько стаканов осталось. iPhone показывает его, если разрешены уведомления */
export function WaterBadge() {
  const left = useGlassesLeft();
  useEffect(() => {
    const n = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (left == null || !n.setAppBadge) return;
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") return;
    (left > 0 ? n.setAppBadge(left) : n.clearAppBadge!()).catch(() => {});
  }, [left]);
  return null;
}

function newToken() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function QuickWater() {
  const { profile, saveProfile } = useSession();
  const [check, setCheck] = useState<string | null>(null);
  if (!profile) return null;
  const cloud = MODE === "cloud";
  const token = profile.quick_token;
  const link = (ml: number) => `${FN_URL}?t=${token}&ml=${ml}`;

  const create = async () => {
    if (token && !confirm("Старая ссылка перестанет работать — команды на телефоне нужно будет обновить. Продолжить?")) return;
    await saveProfile({ quick_token: newToken() });
    setCheck(null);
    toast("Личная ссылка готова");
  };
  const copy = async (ml: number) => {
    try { await navigator.clipboard.writeText(link(ml)); toast("Ссылка скопирована"); }
    catch { prompt("Скопируйте ссылку:", link(ml)); }
  };
  const test = async () => {
    try { setCheck(await (await fetch(`${FN_URL}?t=${token}`)).text()); }
    catch { setCheck("Нет связи с сервером"); }
  };

  return (
    <>
      <div className="sectionTitle"><h2>Вода без входа в приложение</h2></div>
      <div className="card">
        <p className="small" style={{ marginTop: 0 }}>
          Кнопка «+250 мл» прямо на экране «Домой», на экране блокировки, на кнопке действия или голосом через Siri: нажали — вода записалась сюда, приложение не открывается.
          Делается через приложение «Команды» на iPhone, один раз, 3 минуты.
        </p>

        {!cloud ? (
          <div className="note warn">
            Заработает после подключения облака: сейчас записи хранятся только в этом браузере, и снаружи их не записать.
            Пока можно сделать команду, которая отмечает воду в приложении «Здоровье» (шаг 4 ниже без шагов 2–3).
          </div>
        ) : !token ? (
          <button className="btn primary block" onClick={create}>Создать личную ссылку</button>
        ) : (
          <div className="stack">
            <div className="row wrap" style={{ gap: 6 }}>
              <button className="btn sm primary" onClick={() => copy(250)}>Скопировать ссылку «+250 мл»</button>
              <button className="btn sm" onClick={() => copy(500)}>«+500 мл»</button>
              <button className="btn sm ghost" onClick={test}>Проверить</button>
            </div>
            {check && <div className="note tip">{check}</div>}
            <div className="tiny dim">Ссылка личная: по ней можно записать воду в ваш дневник, больше ничего. Не пересылайте её. Если попала не туда — <a href="#" onClick={(e) => { e.preventDefault(); create(); }}>создать новую</a>.</div>
          </div>
        )}

        <div className="eyebrow" style={{ marginTop: 16 }}>Как сделать кнопку на iPhone</div>
        <ol className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
          <li>Откройте приложение «Команды» → «+» (новая команда).</li>
          <li>Добавьте действие «Получить содержимое URL» и вставьте скопированную ссылку.</li>
          <li>Добавьте действие «Показать уведомление», в тексте выберите «Содержимое URL» — будет видно, сколько осталось.</li>
          <li>По желанию: «Записать данные Здоровья» → Вода → 250 мл, чтобы вода была и в «Здоровье» (и на Apple Watch).</li>
          <li>Назовите команду «Вода 250», выберите значок с каплей. Так же можно сделать «Вода 500».</li>
        </ol>

        <div className="eyebrow" style={{ marginTop: 16 }}>Куда поставить</div>
        <ul className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
          <li><b>Экран «Домой»:</b> удерживайте пустое место → «Изменить» → «Добавить виджет» → «Команды» → выберите размер с нужными кнопками.</li>
          <li><b>Экран блокировки и Пункт управления</b> (iOS 18 и новее): «Настроить» → «Добавить элемент управления» → «Команда» → «Вода 250».</li>
          <li><b>Кнопка действия</b> (iPhone 15 Pro и новее): Настройки → Кнопка действия → Команда → «Вода 250».</li>
          <li><b>Siri:</b> «Привет, Siri, вода 250».</li>
          <li><b>Значок на иконке Billionaires</b> показывает, сколько стаканов осталось на сегодня, — если сайт добавлен на экран «Домой» и уведомления разрешены.</li>
        </ul>

        <div className="eyebrow" style={{ marginTop: 16 }}>Напоминания</div>
        <p className="small muted" style={{ margin: "8px 0 0" }}>
          Включаются в «Профиль → Уведомления → Вода»: раз в 60–150 минут, только если норма ещё не выпита. На iPhone нажатие открывает эту страницу;
          на Android и компьютере в уведомлении есть кнопки «Выпил(а) 250 мл» и «+500 мл» — запись без открытия сайта.
        </p>
      </div>
    </>
  );
}
