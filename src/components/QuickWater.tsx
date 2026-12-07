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

const SHORTCUTS = [
  { file: "Вода 250", label: "+250 мл", note: "стакан" },
  { file: "Вода 500", label: "+500 мл", note: "бутылка" },
  { file: "Сколько воды", label: "Сколько выпито", note: "без записи" },
];

export function QuickWater() {
  const { profile, saveProfile } = useSession();
  const [check, setCheck] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  if (!profile) return null;
  const cloud = MODE === "cloud";
  const token = profile.quick_token;
  const base = `${FN_URL}?t=${token}`;

  const create = async () => {
    if (token && !confirm("Старая ссылка перестанет работать — команды на телефоне нужно будет добавить заново. Продолжить?")) return;
    await saveProfile({ quick_token: newToken() });
    setCheck(null);
    toast("Личная ссылка готова");
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { prompt("Скопируйте ссылку:", text); return false; }
  };
  // Адрес файла команды на сайте
  const fileUrl = (file: string) => `${location.origin}${import.meta.env.BASE_URL}shortcuts/${encodeURIComponent(file)}.shortcut`;
  // Скопировать личную ссылку и открыть команду прямо в приложении «Команды» (без показа файла в Safari)
  const add = async (file: string) => {
    await copy(base);
    toast("Ссылка скопирована — вставьте её, когда «Команды» спросят");
    setTimeout(() => {
      location.href = `shortcuts://import-shortcut?url=${encodeURIComponent(fileUrl(file))}&name=${encodeURIComponent(file)}`;
    }, 400);
  };
  const test = async () => {
    try { setCheck(await (await fetch(base)).text()); }
    catch { setCheck("Нет связи с сервером"); }
  };

  return (
    <>
      <div className="sectionTitle"><h2>Виджет воды на экране «Домой»</h2></div>
      <div className="card">
        <p className="small" style={{ marginTop: 0 }}>
          Кнопки «+250 мл» и «+500 мл» на экране «Домой», на экране блокировки или голосом через Siri: нажали — вода записалась сюда,
          на экране появилось «Сегодня … из … мл». Сайт открывать не нужно.
        </p>

        {!cloud ? (
          <div className="note warn">Работает после входа по почте: в демо-режиме записи хранятся только в этом браузере.</div>
        ) : !token ? (
          <button className="btn primary block" onClick={create}>Шаг 1. Создать личную ссылку</button>
        ) : (
          <div className="stack">
            <div className="eyebrow">Шаг 1. Добавьте кнопки в «Команды» — с iPhone, по одной</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {SHORTCUTS.map((sc) => (
                <button key={sc.file} className={"btn sm" + (sc.file === "Вода 250" ? " primary" : "")} onClick={() => add(sc.file)}>
                  Добавить «{sc.label}» <span className="muted">· {sc.note}</span>
                </button>
              ))}
            </div>
            <ol className="small" style={{ paddingLeft: 18, margin: 0 }}>
              <li>Нажмите кнопку и разрешите открыть «Команды».</li>
              <li>«Команды» покажут «Настроить команду». В поле ссылки нажмите и выберите «Вставить» — сайт уже скопировал вашу ссылку.</li>
              <li>«Добавить команду». Готово — повторите для следующей кнопки.</li>
            </ol>
            <div className="tiny dim">
              Если «Команды» не открылись — скачайте файл и откройте его из «Файлы» → «Загрузки»:{" "}
              {SHORTCUTS.map((sc, i) => (
                <span key={sc.file}>{i ? " · " : ""}<a href={fileUrl(sc.file)} download={`${sc.file}.shortcut`} onClick={() => copy(base)}>{sc.file}</a></span>
              ))}
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className="btn sm ghost" onClick={test}>Проверить ссылку</button>
              <button className="btn sm ghost" onClick={async () => { if (await copy(base)) toast("Ссылка скопирована"); }}>Скопировать ссылку</button>
            </div>
            {check && <div className="note tip">{check}</div>}
            <div className="tiny dim">Ссылка личная: по ней можно только записать воду в ваш дневник. Не пересылайте её. Если попала не туда — <a href="#" onClick={(e) => { e.preventDefault(); create(); }}>создать новую</a>.</div>
          </div>
        )}

        <div className="eyebrow" style={{ marginTop: 16 }}>Шаг 2. Поставьте виджет</div>
        <ol className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
          <li>На экране «Домой» удерживайте пустое место → «Изменить» (вверху слева) → «Добавить виджет».</li>
          <li>Найдите «Команды» и выберите средний размер — в нём 4 кнопки.</li>
          <li>Нажмите на поставленный виджет → «Папка» → выберите папку, где лежат «Вода 250», «Вода 500», «Сколько воды» (обычно «Все команды»; удобнее завести папку «Вода»).</li>
        </ol>

        <div className="eyebrow" style={{ marginTop: 16 }}>Ещё куда можно</div>
        <ul className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
          <li><b>Экран блокировки и Пункт управления</b> (iOS 18): «Настроить» → «Добавить элемент управления» → «Команда» → «Вода 250».</li>
          <li><b>Кнопка действия</b> (iPhone 15 Pro и новее): Настройки → Кнопка действия → Команда → «Вода 250».</li>
          <li><b>Siri:</b> «Привет, Siri, вода 250». <b>Apple Watch:</b> команды появятся в приложении «Команды» на часах.</li>
          <li><b>Значок на иконке Billionaires</b> показывает, сколько стаканов осталось, — если сайт добавлен на экран «Домой» и уведомления разрешены.</li>
        </ul>

        <button className="btn sm ghost" style={{ marginTop: 12 }} onClick={() => setManual(!manual)}>{manual ? "Скрыть" : "Не получилось? Собрать команду вручную"}</button>
        {manual && (
          <ol className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
            <li>«Команды» → «+». Действие «Получить содержимое URL», в поле — ваша ссылка и в конце <code>&amp;ml=250</code>.</li>
            <li>Действие «Показать уведомление», текст — «Содержимое URL».</li>
            <li>По желанию: «Записать данные Здоровья» → Вода → 250 мл — вода будет и в «Здоровье».</li>
            <li>Назовите «Вода 250», выберите значок с каплей.</li>
          </ol>
        )}

        <div className="eyebrow" style={{ marginTop: 16 }}>Напоминания</div>
        <p className="small muted" style={{ margin: "8px 0 0" }}>
          Включаются в «Профиль → Уведомления → Вода»: раз в 60–150 минут, только если норма ещё не выпита. На Android и компьютере
          в уведомлении есть кнопки «Выпил(а) 250 мл» и «+500 мл»; на iPhone нажатие открывает эту страницу.
        </p>
      </div>
    </>
  );
}
