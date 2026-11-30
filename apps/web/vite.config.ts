import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base relativa => funciona em qualquer subcaminho (ex.: https://usuario.github.io/urnaEletronica2/)
export default defineConfig({
  base: process.env.VITE_BASE ?? "./",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": { target: process.env.VITE_API_URL ?? "http://localhost:3333", changeOrigin: true } },
  },
  build: { chunkSizeWarningLimit: 900 },
});
