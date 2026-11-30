import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

// The site renders the app's real bar (../src) in demo mode, so it shares the repo's single package.json.
export default defineConfig({
  root: here,
  base: './',
  plugins: [
    react(),
    // Share images need an absolute URL: set VITE_SITE_URL (e.g. on Vercel) to the deployed address.
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', (process.env.VITE_SITE_URL || '').replace(/\/$/, '')) },
  ],
  resolve: {
    alias: { '@app': path.resolve(here, '..', 'src') },
    dedupe: ['react', 'react-dom'],
  },
  server: { port: 5174, strictPort: true, fs: { allow: [path.resolve(here, '..')] } },
  build: { outDir: 'dist', emptyOutDir: true },
})
