import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const isBuild = command === 'build'

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
    base: isBuild ? '/static/react/' : '/',
    build: {
      outDir: '../backend/static/react',
      emptyOutDir: true,
      manifest: true,
    },
  }
})
