import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Сборка сайта; service worker лежит в public/sw.js и копируется как есть
// BASE_PATH задаётся при сборке для GitHub Pages (/billionaires/); для Vercel и локально — корень
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  plugins: [react()],
  server: { port: 5173 },
});
