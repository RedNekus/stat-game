import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev-сервер Vite проксирует /api на локальный бэкенд (npm run dev).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
});
