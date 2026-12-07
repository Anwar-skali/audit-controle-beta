import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api/auth': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
      '/api/suppliers': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
      '/api/transactions': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
      '/api/findings': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
      '/api/notifications': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
      '/actuator': {
        target: 'http://localhost:8085',
        changeOrigin: true,
      },
    },
  },
})
