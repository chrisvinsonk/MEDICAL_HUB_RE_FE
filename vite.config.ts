import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/v1/ai': 'http://localhost:3355',
      '/v1/documents': 'http://localhost:3334',
      '/v1': 'http://localhost:3333',
      '/health': 'http://localhost:3333',
      '/openapi.json': 'http://localhost:3333',
    },
  },
})
