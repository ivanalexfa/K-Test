import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { paaSqliteApiPlugin } from './server/apiPlugin'

export default defineConfig(({ mode }) => {
  // Dirección pública del sitio para las etiquetas de index.html (%VITE_SITIO_URL%).
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const sitio =
    env.VITE_SITIO_URL ||
    (vercel ? `https://${vercel}` : 'http://localhost:5173')
  process.env.VITE_SITIO_URL = sitio.replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss(), paaSqliteApiPlugin()],
    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-katex': ['katex'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
    server: {
      host: true,
      port: 5173,
      strictPort: false,
      open: true,
      // Las copias de trabajo de los agentes (.claude/worktrees) y los resultados de Playwright viven dentro
      // del repo: si Vite los vigila, cada archivo que escriben las pruebas recarga la página sin parar.
      watch: { ignored: ['**/.claude/worktrees/**', '**/e2e/.tmp/**'] },
    },
  }
})
