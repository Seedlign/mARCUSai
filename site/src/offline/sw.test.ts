import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const code = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
const SITE = 'https://site.test/marcus/'
const PAGE = { 'index.html': 5, 'assets/app-1.js': 3, 'assets/finder-1.onnx': 90 }

/** Runs the worker with a pretend internet and a pretend store. */
function worker(files: Record<string, number>, store = new Map<string, Response>()) {
  const on: Record<string, (e: unknown) => void> = {}, asked: string[] = []
  const net = { up: true, status: 200 }
  const full = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, SITE).href
  const get = async (r: string | { url: string }) => {
    asked.push(full(r))
    if (!net.up) throw new TypeError('no internet')
    return new Response(`new ${full(r)}`, { status: net.status })
  }
  const kept = {
    match: async (r: string) => store.get(full(r))?.clone(),
    put: async (r: string, response: Response) => void store.set(full(r), response),
    delete: async (r: string) => store.delete(full(r)),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    addAll: async (all: Request[]) => { for (const r of all) store.set(r.url, await get(r)) },
  }
  const self = {
    FILES: files, registration: { scope: SITE }, clients: { claim: async () => {} }, skipWaiting: async () => {},
    addEventListener: (name: string, f: (e: unknown) => void) => { on[name] = f },
  }
  runInNewContext(code, { self, caches: { open: async () => kept, match: kept.match }, fetch: get, Request, Response, URL, setTimeout: (f: () => void, ms: number, x: never) => setTimeout(f, ms / 100, x) })
  const run = async (name: string) => {
    const wait: Promise<unknown>[] = []
    on[name]({ waitUntil: (p: Promise<unknown>) => wait.push(p) })
    await Promise.all(wait)
  }
  /** What the page gets, or null when the worker leaves the request alone. */
  const ask = async (path: string, more: object = {}) => {
    const wait: Promise<unknown>[] = []
    let answer: Promise<Response> | null = null
    on.fetch({ request: { url: full(path), method: 'GET', mode: 'cors', cache: 'default', ...more }, waitUntil: (p: Promise<unknown>) => wait.push(p), respondWith: (r: Promise<Response>) => { answer = r } })
    const text = answer && (await (await (answer as Promise<Response>)).text())
    await Promise.all(wait)
    return text
  }
  const names = () => [...store.keys()].map((u) => u.slice(SITE.length)).sort()
  return { net, asked, store, ask, names, start: async () => { await run('install'); await run('activate') } }
}
const open = { mode: 'navigate' }

test('the first visit keeps the small files and leaves the big ones', async () => {
  const w = worker(PAGE)
  await w.start()
  assert.deepEqual(w.names(), ['assets/app-1.js', 'files.json', 'index.html'])
})

test('without internet the page opens, also with something after the address', async () => {
  const w = worker(PAGE)
  await w.start()
  w.net.up = false
  assert.equal(await w.ask('', open), `new ${SITE}index.html`)
  assert.equal(await w.ask('?at=3', open), `new ${SITE}index.html`)
  assert.equal(await w.ask('assets/app-1.js'), `new ${SITE}assets/app-1.js`)
})

test('a big file is kept the first time it is used', async () => {
  const w = worker(PAGE)
  await w.start()
  await w.ask('assets/finder-1.onnx')
  w.net.up = false
  assert.equal(await w.ask('assets/finder-1.onnx'), `new ${SITE}assets/finder-1.onnx`)
})

test('a broken answer is not kept', async () => {
  const w = worker(PAGE)
  await w.start()
  w.net.status = 500
  await w.ask('assets/finder-1.onnx')
  assert.ok(!w.names().includes('assets/finder-1.onnx'))
  assert.equal(await w.ask('', open), `new ${SITE}index.html`)
})

test('a new version removes old files and keeps a big one that did not change', async () => {
  const old = worker(PAGE)
  await old.start()
  await old.ask('assets/finder-1.onnx')
  const w = worker({ 'index.html': 6, 'assets/app-2.js': 3, 'assets/finder-1.onnx': 90 }, old.store)
  await w.start()
  assert.deepEqual(w.names(), ['assets/app-2.js', 'assets/finder-1.onnx', 'files.json', 'index.html'])
  assert.ok(!w.asked.includes(`${SITE}assets/finder-1.onnx`))
})

test('the worker leaves other requests alone', async () => {
  const w = worker(PAGE)
  await w.start()
  assert.equal(await w.ask('https://elsewhere.test/a.js'), null)
  assert.equal(await w.ask('assets/app-1.js', { method: 'POST' }), null)
  assert.equal(await w.ask('blob:https://site.test/video'), null)
  assert.equal(await w.ask('assets/finder-1.onnx', { cache: 'no-store' }), null)
})
