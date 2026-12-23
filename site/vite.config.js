import { defineConfig } from 'vite'

export default defineConfig({
  // Relative addresses, so the site works on GitHub Pages and on a laptop.
  base: './',
  build: { chunkSizeWarningLimit: 2000, rolldownOptions: { input: ['index.html', 'trials.html'] } },
  worker: { format: 'es' },
  // Vite's dev server can't find the runtime's own file if it repacks it.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
