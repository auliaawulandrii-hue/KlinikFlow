import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Start server-side session verification before the React entry download.
// Use the same Vite-resolved API base as services/api.js (never a database secret).
function earlySession() {
  let apiBase
  return {
    name: 'klinikflow-early-session',
    configResolved(config) {
      apiBase = config.env.VITE_API_URL || 'http://127.0.0.1:8000'
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const source = readFileSync(new URL('./session-bootstrap.js', import.meta.url), 'utf8')
        const config = JSON.stringify(apiBase).replace(/</g, '\\u003c')
        const script = source.replace('"__KLINIKFLOW_API_BASE__"', () => config)
        return html.replace('<meta charset="UTF-8" />', () => '<meta charset="UTF-8" />\n    <script>\n' + script + '\n    </script>')
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), earlySession()],
})
