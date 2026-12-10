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

function usuarioTarget(request) {
  const path = (request.url || "").split("?", 1)[0];
  const method = (request.method || "GET").toUpperCase();
  const fastApiRoutes =
    (path === "/usuario" && ["GET", "POST"].includes(method)) ||
    (path === "/usuario/activo" && method === "GET") ||
    (["/usuario/login", "/usuario/refresh", "/usuario/logout"].includes(path) && method === "POST") ||
    (path === "/usuario/hay-registrados" && method === "GET") ||
    (/^\/usuario\/id\/[^/]+$/.test(path) && method === "GET") ||
    (/^\/usuario\/nombre\/[^/]+$/.test(path) && method === "GET") ||
    (/^\/usuario\/[^/]+$/.test(path) && method === "PUT");
  return fastApiRoutes ? FASTAPI : SPRING;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
    proxy: {
      // Route migrated usuario paths to FastAPI by method; keep all others on Spring.
      "/health": { target: FASTAPI, changeOrigin: true },
      "/usuario": { target: SPRING, changeOrigin: true, router: usuarioTarget },
      "/api": { target: SPRING, changeOrigin: true },
      "/asistente": { target: SPRING, changeOrigin: true },
    },
  },
  preview: {
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
  },
});
