/** The same names as in `sw.js`. */
const KEPT = 'marcus', LIST = 'files.json'
/** Every file of the site, with its size in bytes. */
type Files = Record<string, number>

/** Starts keeping the site on this device. False when this browser can't, and while developing. */
export async function openOffline(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false
  try {
    // Without internet this fails, but the worker of the last time still helps.
    await navigator.serviceWorker.register('./sw.js').catch(async (e) => { if (!(await navigator.serviceWorker.getRegistration())) throw e })
    await started()
    return true
  } catch (e) {
    console.error(e)
    return false
  }
}

/** A new worker writes its list before it counts as started, but the page hears about it earlier. */
async function started() {
  const registration = await navigator.serviceWorker.ready, active = registration.active!
  if (active.state === 'activating') await new Promise((r) => active.addEventListener('statechange', r, { once: true }))
  return registration
}

/**
 * What is not on this device yet. `null` when the worker and this page are from different versions of the site.
 * When they fit, files of older versions are removed. A big file that didn't change has the same name, so it stays.
 */
export async function missing(): Promise<Files | null> {
  const worker = await started(), mine = worker.active
  const kept = await caches.open(KEPT)
  const files: Files = await (await kept.match(LIST))!.json()
  const names = new Set([LIST, ...Object.keys(files)].map((f) => new URL(f, document.baseURI).href))
  if (!names.has(import.meta.url)) return null
  // A newer version may be putting its files there, or may just have taken over. Then this list is not the one to go by.
  const old = (await kept.keys()).filter(({ url }) => !names.has(url))
  if (worker.active === mine && !worker.installing && !worker.waiting) {
    await Promise.all(old.map(({ url }) => kept.delete(url)))
  }
  const there = await Promise.all(Object.keys(files).map((f) => kept.match(f)))
  return Object.fromEntries(Object.entries(files).filter((_, i) => !there[i]))
}

export const bytes = (files: Files) => Object.values(files).reduce((a, b) => a + b, 0)

/** Saves these files. `progress` goes from 0 to 1. What is saved stays, also when a later one fails. */
export async function save(files: Files, progress: (part: number) => void) {
  // Asks the browser not to throw it away when the device gets full.
  navigator.storage.persist().catch(() => {})
  const kept = await caches.open(KEPT), all = bytes(files)
  let got = 0
  for (const [file, size] of Object.entries(files)) {
    const response = await fetch(file, { cache: 'no-store' })
    if (!response.ok || !response.body) throw new Error(`${file} did not load (${response.status})`)
    const count = new TransformStream<Uint8Array, Uint8Array>({
      transform(part, on) {
        got += part.length
        progress(Math.min(1, got / all))
        on.enqueue(part)
      },
    })
    const headers = { 'content-type': response.headers.get('content-type') ?? '', 'content-length': String(size) }
    await kept.put(file, new Response(response.body.pipeThrough(count), { headers }))
  }
}
