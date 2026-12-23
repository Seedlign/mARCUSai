import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig } from 'vite'

/** Adds the list of all files, and the worker that keeps them on the device (`src/offline/`). */
const offline = {
  name: 'offline',
  apply: 'build',
  writeBundle({ dir }) {
    // Every browser that can do this reads the .woff2 fonts.
    const names = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !/\.woff$|^sw\.js$/.test(f.name))
      .map((f) => join(f.parentPath, f.name)).sort()
    const files = Object.fromEntries(names.map((f) => [f.slice(resolve(dir).length + 1).replaceAll('\\', '/'), statSync(f).size]))
    // A page keeps its name when its words change, and a browser only looks for a new version when this file is different.
    const pages = createHash('sha256')
    for (const f of names) if (f.endsWith('.html')) pages.update(readFileSync(f))
    writeFileSync(join(dir, 'sw.js'), `// ${pages.digest('hex')}\nself.FILES = ${JSON.stringify(files)}\n${readFileSync(new URL('src/offline/sw.js', import.meta.url), 'utf8')}`)
  },
}

export default defineConfig({
  // Relative addresses, so the site works on GitHub Pages and on a laptop.
  base: './',
  plugins: [offline],
  build: { chunkSizeWarningLimit: 2000, rolldownOptions: { input: ['index.html', 'trials.html'] } },
  worker: { format: 'es' },
  // Vite's dev server can't find the runtime's own file if it repacks it.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
