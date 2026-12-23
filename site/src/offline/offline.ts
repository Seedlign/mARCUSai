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
    const { active } = await navigator.serviceWorker.ready
    if (active!.state !== 'activated') await new Promise((r) => active!.addEventListener('statechange', r, { once: true }))
    return true
  } catch (e) {
    console.error(e)
    return false
  }
}

/** What is not on this device yet. */
export async function missing(): Promise<Files> {
  const kept = await caches.open(KEPT)
  const files: Files = await (await kept.match(LIST))!.json()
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
