import * as ort from 'onnxruntime-web/webgpu'
import { clothesOf } from '../company/clothes'
import { CUT_OFF, SIDE, fit, fitAround, toSightings, type Box, type Sighting } from './boxes'
import finderUrl from './model/finder.onnx?url'
import { openNamer, type Namer } from './namer'
import { GREY, toLayers } from './layers'
import { SecondLook } from './secondlook'

/** `fresh` means a new video, so nothing seen before counts. */
export interface Ask { frame: ImageBitmap; fresh: boolean }
export type Chip = 'graphics' | 'main'
export type Reply =
  | { type: 'progress'; part: number }
  | { type: 'ready'; chip: Chip }
  /** `names` is false when no model could name the animals in this look. */
  | { type: 'seen'; sightings: Sighting[]; frame: ImageBitmap; names: boolean }
  | { type: 'failed'; reason: string }

const reply = (r: Reply, transfer: Transferable[] = []) => self.postMessage(r, { transfer })

async function download(): Promise<Uint8Array> {
  const response = await fetch(finderUrl)
  if (!response.ok || !response.body) throw new Error(`The model file did not load (${response.status})`)
  const size = Number(response.headers.get('content-length'))
  const parts: Uint8Array<ArrayBuffer>[] = []
  let got = 0
  const reader = response.body.getReader()
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    parts.push(r.value)
    got += r.value.length
    if (size) reply({ type: 'progress', part: Math.min(1, got / size) })
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}

async function load(): Promise<{ session: ort.InferenceSession; namer: Namer | null }> {
  const model = await download()
  // GitHub Pages can't send the headers that more than one thread needs.
  ort.env.wasm.numThreads = 1
  // The first look is slow because it prepares the model, so do it on an empty picture. It also shows whether this chip can run it.
  const start = async (on: 'webgpu' | 'wasm') => {
    const session = await ort.InferenceSession.create(model, { executionProviders: [on] })
    await session.run({ images: new ort.Tensor('float32', new Float32Array(3 * SIDE * SIDE), [1, 3, SIDE, SIDE]) })
    return session
  }
  let session: ort.InferenceSession | undefined
  if (await navigator.gpu?.requestAdapter()) session = await start('webgpu').catch((e) => { console.warn(e); return undefined })
  const chip: Chip = session ? 'graphics' : 'main'
  session ??= await start('wasm')
  // Without a working namer the finder still helps: every animal is just "animal".
  const namer = await openNamer(chip === 'graphics' ? 'webgpu' : 'wasm').catch((e) => { console.error(e); return null })
  reply({ type: 'ready', chip })
  return { session, namer }
}

const square = new OffscreenCanvas(SIDE, SIDE).getContext('2d', { willReadFrequently: true })!
let secondLook = new SecondLook()
/** It looks again only when one look takes less than this. One picture can need three looks, and an animal must be in two pictures at most 5 seconds apart. */
const QUICK_MS = 1000

/** Looks at the frame, drawn at this place in the square. */
async function find(session: ort.InferenceSession, frame: ImageBitmap, place: Box, personFrom?: number): Promise<Sighting[]> {
  square.fillStyle = GREY
  square.fillRect(0, 0, SIDE, SIDE)
  square.drawImage(frame, place.x, place.y, place.w, place.h)
  const images = new ort.Tensor('float32', toLayers(square), [1, 3, SIDE, SIDE])
  const { output0 } = await session.run({ images })
  return toSightings((await output0.getData()) as Float32Array, place, personFrom)
}

const failed = (e: unknown) => reply({ type: 'failed', reason: String(e) })
const loaded = load()
loaded.catch(failed)

self.onmessage = async ({ data: { frame, fresh } }: MessageEvent<Ask>) => {
  try {
    const ai = await loaded
    if (fresh) {
      secondLook = new SecondLook()
      ai.namer?.forget()
    }
    const place = fit(frame.width, frame.height), began = performance.now()
    let sightings = await find(ai.session, frame, place)
    const quick = performance.now() - began < QUICK_MS
    const people = sightings.filter((s) => s.kind === 'person')
    if (people.length) {
      const picture = square.getImageData(place.x, place.y, place.w, place.h)
      for (const p of people) p.clothes = clothesOf(picture, p.box)
    }
    const again = (spot: Box, part: number) => find(ai.session, frame, fitAround(spot, frame.width, frame.height, part), CUT_OFF)
    sightings = await secondLook.check(sightings, quick ? again : undefined)
    square.clearRect(0, 0, SIDE, SIDE) // No picture stays behind when the video stops.
    await ai.namer?.name(sightings, frame).catch((e) => { console.error(e); ai.namer = null })
    reply({ type: 'seen', sightings, frame, names: !!ai.namer }, [frame])
  } catch (e) {
    failed(e)
  }
}
