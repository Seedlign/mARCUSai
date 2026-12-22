import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// One self-contained HTML file, so teammates can open it without a server.
export default defineConfig({ plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 2000 } })
