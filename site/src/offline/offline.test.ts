import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { bytes, missing, save } from './offline.ts'

// The page knows its own version by its file name. Here that is `offline.ts`.
const HERE = new URL('./', import.meta.url).href
const at = (file: string) => new URL(file, HERE).href
const FILES = { 'offline.ts': 3, 'finder.onnx': 90 }

let store: Map<string, Response>
let worker: { active: { state: string } | null; installing: object | null; waiting: object | null }
/** Runs when the page asks which files are kept. */
let onKeys: () => void
const kept = {
  match: async (f: string) => store.get(at(f))?.clone(),
  put: async (f: string, r: Response) => void store.set(at(f), new Response(await r.arrayBuffer(), r)),
  delete: async (f: string) => store.delete(at(f)),
  keys: async () => { onKeys(); return [...store.keys()].map((url) => ({ url })) },
}
const names = () => [...store.keys()].map((u) => u.slice(HERE.length)).sort()
const define = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true })

beforeEach(() => {
  store = new Map(['offline.ts', 'offline-old.ts'].map((f) => [at(f), new Response('')]))
  store.set(at('files.json'), Response.json(FILES))
  worker = { active: { state: 'activated' }, installing: null, waiting: null }
  onKeys = () => {}
  define('document', { baseURI: HERE })
  define('caches', { open: async () => kept })
  define('navigator', { serviceWorker: { ready: Promise.resolve(worker) }, storage: { persist: async () => true } })
})

test('it tells what is missing, and removes files of an older version', async () => {
  assert.deepEqual(await missing(), { 'finder.onnx': 90 })
  assert.deepEqual(names(), ['files.json', 'offline.ts'])
})

test('a page of another version removes nothing', async () => {
  store.set(at('files.json'), Response.json({ 'offline-new.ts': 3 }))
  assert.equal(await missing(), null)
  assert.equal(names().length, 3)
})

test('it removes nothing while a newer version is coming in', async () => {
  const newer = { state: 'activated' }
  const ways: [string, () => void][] = [
    ['installing', () => { worker.installing = newer }],
    ['waiting', () => { worker.waiting = newer }],
    ['just took over', () => { worker.active = newer }],
  ]
  for (const [when, comes] of ways) {
    Object.assign(worker, { active: { state: 'activated' }, installing: null, waiting: null })
    onKeys = () => { store.set(at('offline-new.ts'), new Response('')); comes() }
    await missing()
    assert.ok(names().includes('offline-new.ts'), when)
  }
})

test('without its list it fails, so the page does not guess', async () => {
  store.delete(at('files.json'))
  await assert.rejects(missing())
})

test('saving keeps every file and tells how far it is', async () => {
  define('fetch', async (f: string) => new Response('x'.repeat(f === 'a.onnx' ? 30 : 10)))
  const parts: number[] = []
  await save({ 'a.onnx': 30, 'b.wasm': 10 }, (p) => parts.push(p))
  assert.deepEqual(parts, [0.75, 1])
  assert.equal((await (await kept.match('a.onnx'))!.text()).length, 30)
  assert.equal(bytes({ a: 30, b: 10 }), 40)
})

test('what was saved stays when a later file fails', async () => {
  define('fetch', async (f: string) => new Response('x', { status: f === 'a.onnx' ? 200 : 404 }))
  await assert.rejects(save({ 'a.onnx': 1, 'b.wasm': 1 }, () => {}), /b\.wasm did not load \(404\)/)
  assert.ok(names().includes('a.onnx') && !names().includes('b.wasm'))
})
