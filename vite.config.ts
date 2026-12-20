/// <reference types="vitest/config" />
import path from "node:path"
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Cloudflare Web Analytics: added only to the built app, and only when CF_ANALYTICS_TOKEN is set
// (in .env.local, which stays out of git), so forks and localhost never send visits to anyone's dashboard.
const cloudflareAnalytics = (token: string) => ({
  name: "cloudflare-web-analytics",
  apply: "build" as const,
  transformIndexHtml(html: string) {
    const snippet = `    <!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${token}"}'></script><!-- End Cloudflare Web Analytics -->\n  `
    return html.replace("</body>", `${snippet}</body>`)
  },
})

export default defineConfig(({ mode }) => {
  const token = loadEnv(mode, process.cwd(), "").CF_ANALYTICS_TOKEN
  return {
    plugins: [react(), tailwindcss(), ...(token ? [cloudflareAnalytics(token)] : [])],
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
    test: {
      include: ["src/**/*.test.{ts,tsx}"],
    },
  }
})
