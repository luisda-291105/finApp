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
      // Route migrated usuario paths to FastAPI by method; keep all others on Spring.
      "/health": { target: FASTAPI, changeOrigin: true },
      "/usuario/admin-login": { target: SPRING, changeOrigin: true },
      "/usuario": { target: FASTAPI, changeOrigin: true },
      "/contacto": { target: FASTAPI, changeOrigin: true },
      "/credencial": { target: FASTAPI, changeOrigin: true },
      "/movimiento": { target: FASTAPI, changeOrigin: true },
      "/catalogo": { target: FASTAPI, changeOrigin: true },
      "/tercero": { target: FASTAPI, changeOrigin: true },
      "/bolsillo": { target: FASTAPI, changeOrigin: true },
      "/api/instruments": { target: FASTAPI, changeOrigin: true },
      "/api": { target: SPRING, changeOrigin: true },
      "/asistente": { target: SPRING, changeOrigin: true },
    },
  },
  preview: {
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
  },
});
