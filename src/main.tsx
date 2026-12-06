// Точка входа: маршруты, навигация (нижняя панель на телефоне, боковая на ноутбуке)
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, NavLink, Route, Routes, useLocation } from "react-router-dom";
import "./styles.css";
import { Icon, ThemeButton, ToastHost } from "./components/ui";
import { initTheme } from "./lib/theme";
import { registerSW } from "./lib/push";
import { SessionProvider, useSession } from "./lib/session";
import Today from "./pages/Today";
import Diary from "./pages/Diary";
import Menu from "./pages/Menu";
import Shopping from "./pages/Shopping";
import Workout from "./pages/Workout";
import Stretch from "./pages/Stretch";
import Body from "./pages/Body";
import Supplements from "./pages/Supplements";
import Stats from "./pages/Stats";
import Profile from "./pages/Profile";
import More, { Water } from "./pages/More";
import { WaterBadge } from "./components/QuickWater";
import { Login, PickPlan } from "./pages/Login";
import { useEffect } from "react";

const TABS = [
  { to: "/", label: "Сегодня", icon: Icon.today },
  { to: "/diary", label: "Дневник", icon: Icon.diary },
  { to: "/workout", label: "Тренировка", icon: Icon.dumbbell },
  { to: "/body", label: "Тело", icon: Icon.body },
  { to: "/more", label: "Ещё", icon: Icon.more },
];
const SIDE = [
  ...TABS.slice(0, 4),
  { to: "/menu", label: "Меню", icon: Icon.menu },
  { to: "/shopping", label: "Покупки", icon: Icon.cart },
  { to: "/supplements", label: "БАДы", icon: Icon.pill },
  { to: "/water", label: "Вода", icon: Icon.drop },
  { to: "/stats", label: "Статистика", icon: Icon.chart },
  { to: "/profile", label: "Профиль", icon: Icon.user },
];

function Shell() {
  const { ready, userId, profile } = useSession();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  if (!ready) return <div className="login"><div className="brandBig goldText">Billionaires</div></div>;
  if (!userId) return <Login />;
  if (!profile) return <PickPlan />;
  const moreActive = ["/more", "/menu", "/shopping", "/supplements", "/water", "/stats", "/profile"].includes(loc.pathname);
  return (
    <div className="app">
      <nav className="side">
        <div className="brand goldText">Billionaires</div>
        {SIDE.map((t) => <NavLink key={t.to} to={t.to} end={t.to === "/"}><t.icon />{t.label}</NavLink>)}
        <div style={{ flex: 1 }} />
        <div className="row between" style={{ padding: "0 8px" }}>
          <div className="row"><div className="avatar">{profile.name[0]}</div><div className="small">{profile.name}</div></div>
          <ThemeButton />
        </div>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/diary" element={<Diary />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/shopping" element={<Shopping />} />
          <Route path="/workout" element={<Workout />} />
          <Route path="/stretch" element={<Stretch />} />
          <Route path="/body" element={<Body />} />
          <Route path="/supplements" element={<Supplements />} />
          <Route path="/water" element={<Water />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/more" element={<More />} />
          <Route path="*" element={<Today />} />
        </Routes>
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === "/"} className={({ isActive }) => "tab" + (isActive || (t.to === "/more" && moreActive) ? " active" : "")}>
            <t.icon /><span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
      <WaterBadge />
      <ToastHost />
    </div>
  );
}

registerSW();

initTheme();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </BrowserRouter>
  </React.StrictMode>
);
