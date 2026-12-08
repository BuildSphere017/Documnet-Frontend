import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

/**
 * Test config, kept separate from vite.config.ts so build tweaks
 * (manualChunks etc.) never affect tests. Mirrors the "@" alias.
 */
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
    restoreMocks: true,
  },
})
