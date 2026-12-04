/**
 * @uso        Config de build Vite (React + Tailwind v4)
 * @funciones  export default defineConfig
 * @datos      N/A
 * @eventos    N/A
 * @estados    N/A
 * @usadoPor   Vite CLI (dev/build)
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const SPRING = "http://127.0.0.1:8081";
const FASTAPI = "http://127.0.0.1:8085";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
    proxy: {
      // 1) Rutas ya migradas -> FastAPI (las específicas van primero)
      "/health": { target: FASTAPI, changeOrigin: true },
      // "/usuario/login": { target: FASTAPI, changeOrigin: true },

      // 2) Todo lo demás -> Spring Boot
      "/usuario": { target: SPRING, changeOrigin: true },
      "/api": { target: SPRING, changeOrigin: true },
      "/asistente": { target: SPRING, changeOrigin: true },
    },
  },
  preview: {
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
  },
});
