/// <reference types="vitest/config" />
import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Cloudflare Web Analytics: added only to the built app, so localhost never loads it.
const cloudflareAnalytics = {
  name: "cloudflare-web-analytics",
  apply: "build" as const,
  transformIndexHtml(html: string) {
    const snippet = `    <!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "889dd186def444b49cce3373a7b4f36c"}'></script><!-- End Cloudflare Web Analytics -->\n  `
    return html.replace("</body>", `${snippet}</body>`)
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflareAnalytics],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
})
