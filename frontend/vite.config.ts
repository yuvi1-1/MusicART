import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Link previews need full addresses. Vercel tells the build its own.
process.env.VITE_SITE_URL ??= process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : ''

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The print engine lives in ../shared so the backend can use it too.
    fs: { allow: ['..'] },
    // During development, send API calls to the local backend.
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:5050' },
  },
})
