import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Сборка сайта; service worker лежит в public/sw.js и копируется как есть
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
