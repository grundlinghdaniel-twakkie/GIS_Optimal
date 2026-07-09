import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Same-origin API proxy: the browser calls /sites and /tiles on the web
// origin and Vite forwards them to the local scoring service. Without this,
// tiles/scores break whenever the app is viewed through a forwarded port or
// tunnel (codespaces, cloudflared) where the viewer's "localhost:3000" is
// not the machine running the API. Deployed builds set VITE_API_URL instead.
const apiProxy = {
  '/sites': 'http://localhost:3000',
  '/tiles': 'http://localhost:3000',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: apiProxy,
  },
  preview: {
    host: true,
    proxy: apiProxy,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
