import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

/**
 * Split long-lived vendor code out of the app bundle so that:
 *  - the main app chunk is small and changes on every deploy, while
 *  - big, rarely-changing libraries stay cached in the browser.
 *
 * Only libraries the app shell loads on every page are grouped here.
 * Page-only libraries (recharts, xlsx, cmdk) are left to Rollup so they
 * keep loading lazily with the pages that use them.
 */
const VENDOR_GROUPS: Record<string, RegExp> = {
  "vendor-react":
    /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/,
  "vendor-query": /[\\/]node_modules[\\/]@tanstack[\\/]/,
  "vendor-radix": /[\\/]node_modules[\\/]@radix-ui[\\/]/,
  // framer-motion is intentionally NOT grouped: the app shell no longer uses
  // it, so Rollup keeps it in lazily loaded page chunks only.
}

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined
          for (const [name, pattern] of Object.entries(VENDOR_GROUPS)) {
            if (pattern.test(id)) return name
          }
          return undefined
        },
      },
    },
  },
})
