// Уведомления: регистрация service worker и подписка на push
import { MODE, upsert } from "./db";

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export async function registerSW() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  } catch (e) {
    console.warn("SW не зарегистрирован", e);
    return null;
  }
}

export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
}
export function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export type PushState = "unsupported" | "need-install" | "denied" | "off" | "on" | "local-only";

export async function pushState(): Promise<PushState> {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return isIOS() && !isStandalone() ? "need-install" : "unsupported";
  if (isIOS() && !isStandalone()) return "need-install";
  if (Notification.permission === "denied") return "denied";
  if (MODE === "local" || !VAPID) return Notification.permission === "granted" ? "local-only" : "off";
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Включить уведомления (вызывать по нажатию кнопки — так требует iOS) */
export async function enablePush(): Promise<PushState> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "denied";
  const reg = await navigator.serviceWorker.ready;
  if (MODE === "local" || !VAPID) return "local-only";
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID) });
  const j = sub.toJSON() as any;
  await upsert("push_subs", { id: btoa(j.endpoint).slice(-60).replace(/[^a-zA-Z0-9]/g, ""), endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 120) } as any);
  return "on";
}

export async function testNotification() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification("Billionaires", { body: "Так будут выглядеть напоминания 💧", icon: `${import.meta.env.BASE_URL}icons/icon-192.png` });
}
