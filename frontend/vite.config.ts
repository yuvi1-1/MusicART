import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
