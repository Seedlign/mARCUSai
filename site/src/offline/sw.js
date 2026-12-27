// Keeps the site on the device, so it opens and works without internet. Video and sound never come here.
// `vite.config.js` puts it next to index.html and fills in the list.
/** Every file of this version, with its size in bytes. */
const FILES = self.FILES ?? {}
const KEPT = 'marcus', LIST = 'files.json'
/** How long a slow connection may take before the kept page opens. */
const PATIENCE_MS = 3000

/** Big files wait until someone uses the AI, or asks to save them. */
const small = Object.keys(FILES).filter((f) => !/\.(onnx|wasm|webm)$/.test(f))
const address = (file) => new URL(file, self.registration.scope).href
const fileOf = (url) => Object.keys(FILES).find((f) => address(f) === url)

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(KEPT).then((kept) => kept.addAll(small.map((f) => new Request(address(f), { cache: 'no-cache' })))))
  // The old worker doesn't know the names in the new page, so it can't open it without internet.
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const kept = await caches.open(KEPT)
    // The page reads this list to know what is still missing.
    await kept.put(LIST, new Response(JSON.stringify(FILES)))
    // Files of an older version stay for now: a page of that version may still be open and need them.
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const { request } = e, url = request.url.split(/[?#]/)[0]
  if (request.method !== 'GET') return
  if (request.mode === 'navigate') {
    const page = fileOf(url === self.registration.scope ? address('index.html') : url)
    if (page) e.respondWith(newest(request, address(page)))
  // `no-store` is the page itself saving a file.
  } else if (url.startsWith(address('assets/')) && request.cache !== 'no-store') e.respondWith(keptFirst(e, url))
})

/** The page itself can change under the same name, so the internet goes first. */
async function newest(request, url) {
  const kept = await caches.match(url)
  // The browser may have its own old copy, so it has to ask.
  const online = fetch(request, { cache: 'no-cache' })
  if (!kept) return online
  const slow = new Promise((r) => setTimeout(r, PATIENCE_MS, kept))
  return Promise.race([online.then((r) => (r.status < 500 ? r : kept)).catch(() => kept), slow])
}

/** All other files get a new name when they change, so a kept one is always right. */
async function keptFirst(e, url) {
  const kept = await caches.match(url)
  if (kept) return kept
  const response = await fetch(e.request)
  if (response.status === 200 && fileOf(url)) {
    const copy = response.clone()
    // A full device can't keep it. The site still works online.
    e.waitUntil(caches.open(KEPT).then((c) => c.put(url, copy)).catch(() => {}))
  }
  return response
}
