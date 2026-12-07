// Вход: в облаке — почта и пароль; в демо-режиме — выбор пользователя. Плюс выбор плана при первом входе.
import { useState } from "react";
import { MODE, supabase } from "../lib/db";
import { defaultProfile } from "../lib/nutrition";
import { useSession } from "../lib/session";

export function Login() {
  const { localLogin } = useSession();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    if (!supabase) return;
    setMsg(null);
    const r = mode === "in" ? await supabase.auth.signInWithPassword({ email, password: pass }) : await supabase.auth.signUp({ email, password: pass, options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL } });
    if (r.error) setMsg(r.error.message.includes("Invalid login") ? "Неверная почта или пароль" : r.error.message);
    else if (mode === "up" && !r.data.session) setMsg("Проверьте почту — пришло письмо для подтверждения.");
  };

  return (
    <div className="login">
      <div className="box fadeIn">
        <div className="eyebrow">Питание · Форма · Здоровье</div>
        <div className="brandBig goldText">Billionaires</div>
        <div className="muted">Личный клуб Маши и Вити</div>
        {MODE === "local" ? (
          <>
            <div className="who2">
              <button onClick={() => localLogin("masha")}><div className="avatar">М</div><div>Маша</div></button>
              <button onClick={() => localLogin("vitya")}><div className="avatar">В</div><div>Витя</div></button>
            </div>
            <div className="tiny dim" style={{ marginTop: 18 }}>Демо-режим: данные хранятся в этом браузере</div>
          </>
        ) : (
          <div className="stack" style={{ marginTop: 26, textAlign: "left" }}>
            <input type="email" autoComplete="email" placeholder="Почта" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="Пароль (не короче 8 символов)" value={pass} onChange={(e) => setPass(e.target.value)} />
            {msg && <div className="note warn">{msg}</div>}
            <button className="btn primary block" onClick={submit}>{mode === "in" ? "Войти" : "Создать аккаунт"}</button>
            <button className="btn ghost block" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Первый раз? Регистрация" : "Уже есть аккаунт — войти"}</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Первый вход в облаке: чей план */
export function PickPlan() {
  const { userId, saveProfile } = useSession();
  return (
    <div className="login">
      <div className="box fadeIn">
        <div className="brandBig goldText" style={{ fontSize: 40 }}>Кто вы?</div>
        <div className="muted">Выберите свой план — его можно уточнить в профиле</div>
        <div className="who2">
          <button onClick={() => saveProfile(defaultProfile(userId!, "masha"))}><div className="avatar">М</div><div>Маша</div><div className="tiny dim">−7 кг, щадящее меню</div></button>
          <button onClick={() => saveProfile(defaultProfile(userId!, "vitya"))}><div className="avatar">В</div><div>Витя</div><div className="tiny dim">поддержание, сосуды</div></button>
        </div>
      </div>
    </div>
  );
}
