import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const code = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
const SITE = 'https://site.test/marcus/'
const ONE = { 'index.html': 5, 'assets/app-1.js': 3, 'assets/finder-1.onnx': 90 }
const TWO = { 'index.html': 6, 'assets/app-2.js': 3, 'assets/finder-1.onnx': 90 }
type Ask = string | Request | { url: string; cache?: string }

/** The pretend internet, and what this device keeps. */
function world() {
  const net = { up: true, status: 200, version: 1, slowMs: 0, full: false }
  const store = new Map<string, Response>(), asked: string[] = [], did: string[] = []
  const full = (r: Ask) => new URL(typeof r === 'string' ? r : r.url, SITE).href
  const get = async (r: Ask, more: { cache?: string } = {}) => {
    const how = more.cache ?? (typeof r === 'string' ? 'default' : r.cache)
    asked.push(`${full(r).slice(SITE.length)} ${how}`)
    if (net.slowMs) await new Promise((done) => setTimeout(done, net.slowMs))
    if (!net.up) throw new TypeError('no internet')
    return new Response(`version ${net.version}`, { status: net.status })
  }
  const kept = {
    match: async (r: Ask) => store.get(full(r))?.clone(),
    put: async (r: Ask, response: Response) => {
      if (net.full) throw new Error('the device is full')
      store.set(full(r), response)
    },
    delete: async (r: Ask) => store.delete(full(r)),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    // Like the real one: all of them, or none.
    addAll: async (all: Request[]) => {
      const answers = await Promise.all(all.map((r) => get(r)))
      if (answers.some((a) => !a.ok)) throw new TypeError('one did not load')
      all.forEach((r, i) => store.set(r.url, answers[i]))
    },
  }
  const names = () => [...store.keys()].map((u) => u.slice(SITE.length)).sort()

  function worker(files: Record<string, number>) {
    const on: Record<string, (e: unknown) => void> = {}
    const self = {
      FILES: files, registration: { scope: SITE }, clients: { claim: async () => void did.push('claim') }, skipWaiting: async () => void did.push('skipWaiting'),
      addEventListener: (name: string, f: (e: unknown) => void) => { on[name] = f },
    }
    // Seconds go a hundred times faster here.
    const setTimeout = (f: () => void, ms: number, x: never) => globalThis.setTimeout(f, ms / 100, x)
    runInNewContext(code, { self, caches: { open: async () => kept, match: kept.match }, fetch: get, Request, Response, URL, setTimeout })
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
      const response = answer && await (answer as Promise<Response>)
      await Promise.all(wait)
      return response && (response.ok ? response.text() : response.status)
    }
    return { ask, open: (path = '') => ask(path, { mode: 'navigate' }), install: () => run('install'), activate: () => run('activate') }
  }
  return { net, store, asked, did, names, worker }
}
async function visited() {
  const w = world(), one = w.worker(ONE)
  await one.install(); await one.activate()
  return { ...w, one }
}

test('the first visit keeps the small files, leaves the big ones, and starts at once', async () => {
  const w = await visited()
  assert.deepEqual(w.names(), ['assets/app-1.js', 'files.json', 'index.html'])
  assert.deepEqual(w.did, ['skipWaiting', 'claim'])
  // Never an old copy from the browser itself.
  assert.deepEqual(w.asked, ['index.html no-cache', 'assets/app-1.js no-cache'])
})

test('without internet the page opens, also with something after the address', async () => {
  const w = await visited()
  w.net.up = false
  assert.equal(await w.one.open(), 'version 1')
  assert.equal(await w.one.open('?at=3'), 'version 1')
  assert.equal(await w.one.open('index.html'), 'version 1')
  assert.equal(await w.one.ask('assets/app-1.js'), 'version 1')
})

test('with internet the newest page opens, and not one from the browser itself', async () => {
  const w = await visited()
  w.net.version = 2
  w.asked.length = 0
  assert.equal(await w.one.open(), 'version 2')
  assert.deepEqual(w.asked, [' no-cache'])
})

test('on a slow connection the kept page opens', async () => {
  const w = await visited()
  Object.assign(w.net, { version: 2, slowMs: 300 })
  assert.equal(await w.one.open(), 'version 1')
  // Not too soon: a connection that takes a second is fine.
  w.net.slowMs = 10
  assert.equal(await w.one.open(), 'version 2')
})

test('a broken server gives the kept page, and a site that is gone does not', async () => {
  const w = await visited()
  w.net.status = 503
  assert.equal(await w.one.open(), 'version 1')
  w.net.status = 404
  assert.equal(await w.one.open(), 404)
})

test('a kept file is not asked for again', async () => {
  const w = await visited()
  await w.one.ask('assets/finder-1.onnx')
  w.net.version = 2
  assert.equal(await w.one.ask('assets/finder-1.onnx'), 'version 1')
  w.net.up = false
  assert.equal(await w.one.ask('assets/finder-1.onnx'), 'version 1')
})

test('only a whole and good answer is kept', async () => {
  for (const status of [206, 404, 500]) {
    const w = await visited()
    w.net.status = status
    await w.one.ask('assets/finder-1.onnx')
    assert.ok(!w.names().includes('assets/finder-1.onnx'), String(status))
  }
})

test('a full device still gets the file', async () => {
  const w = await visited()
  w.net.full = true
  assert.equal(await w.one.ask('assets/finder-1.onnx'), 'version 1')
})

test('after a new version, the new page and a page that is still open both work without internet', async () => {
  const w = await visited()
  await w.one.ask('assets/finder-1.onnx')
  w.net.version = 2
  const two = w.worker(TWO)
  await two.install(); await two.activate()
  w.net.up = false
  assert.equal(await two.open(), 'version 2')
  assert.equal(await two.ask('assets/app-2.js'), 'version 2')
  assert.equal(await two.ask('assets/finder-1.onnx'), 'version 1')
  assert.equal(await two.ask('assets/app-1.js'), 'version 1')
  assert.deepEqual(JSON.parse(await w.store.get(`${SITE}files.json`)!.text()), TWO)
})

test('a new version that only half arrives changes nothing', async () => {
  const w = await visited()
  Object.assign(w.net, { version: 2, status: 500 })
  await assert.rejects(w.worker(TWO).install())
  w.net.up = false
  assert.equal(await w.one.open(), 'version 1')
  assert.equal(await w.one.ask('assets/app-1.js'), 'version 1')
})

test('the worker leaves other requests alone', async () => {
  const w = await visited()
  assert.equal(await w.one.ask('https://elsewhere.test/a.js'), null)
  assert.equal(await w.one.ask('assets/app-1.js', { method: 'POST' }), null)
  assert.equal(await w.one.ask('blob:https://site.test/video'), null)
  assert.equal(await w.one.ask('assets/finder-1.onnx', { cache: 'no-store' }), null)
  // Something in the same folder that isn't ours to keep.
  await w.one.ask('assets/other.js')
  assert.ok(!w.names().includes('assets/other.js'))
})
