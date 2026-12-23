import * as ort from 'onnxruntime-web/webgpu'
import { SIDE, fit, toSightings, type Sighting } from './boxes'
import modelUrl from './model/finder.onnx?url'

export type Chip = 'graphics' | 'main'
export type Reply =
  | { type: 'progress'; part: number }
  | { type: 'ready'; chip: Chip }
  | { type: 'seen'; sightings: Sighting[]; frame: ImageBitmap }
  | { type: 'failed'; reason: string }

const reply = (r: Reply, transfer: Transferable[] = []) => self.postMessage(r, { transfer })

async function download(): Promise<Uint8Array> {
  const response = await fetch(modelUrl)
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

async function load(): Promise<ort.InferenceSession> {
  const model = await download()
  // GitHub Pages can't send the headers that more than one thread needs.
  ort.env.wasm.numThreads = 1
  let session: ort.InferenceSession | undefined
  if (await navigator.gpu?.requestAdapter()) {
    session = await ort.InferenceSession.create(model, { executionProviders: ['webgpu'] }).catch(() => undefined)
  }
  const chip: Chip = session ? 'graphics' : 'main'
  session ??= await ort.InferenceSession.create(model, { executionProviders: ['wasm'] })
  // The first look is slow because it prepares the model, so do it on an empty picture.
  await session.run({ images: new ort.Tensor('float32', new Float32Array(3 * SIDE * SIDE), [1, 3, SIDE, SIDE]) })
  reply({ type: 'ready', chip })
  return session
}

const square = new OffscreenCanvas(SIDE, SIDE).getContext('2d', { willReadFrequently: true })!

/** Puts the frame in the square and splits it into red, green and blue layers, 0 to 1. */
function toLayers(frame: ImageBitmap, place: { x: number; y: number }): Float32Array {
  square.fillStyle = 'rgb(114, 114, 114)'
  square.fillRect(0, 0, SIDE, SIDE)
  square.drawImage(frame, place.x, place.y)
  const { data } = square.getImageData(0, 0, SIDE, SIDE)
  const pixels = SIDE * SIDE
  const layers = new Float32Array(3 * pixels)
  for (let i = 0; i < pixels; i++) {
    layers[i] = data[i * 4] / 255
    layers[i + pixels] = data[i * 4 + 1] / 255
    layers[i + 2 * pixels] = data[i * 4 + 2] / 255
  }
  return layers
}

const failed = (e: unknown) => reply({ type: 'failed', reason: String(e) })
const session = load()
session.catch(failed)

self.onmessage = async ({ data: frame }: MessageEvent<ImageBitmap>) => {
  try {
    const place = fit(frame.width, frame.height)
    const images = new ort.Tensor('float32', toLayers(frame, place), [1, 3, SIDE, SIDE])
    const { output0 } = await (await session).run({ images })
    reply({ type: 'seen', sightings: toSightings((await output0.getData()) as Float32Array, place), frame }, [frame])
  } catch (e) {
    failed(e)
  }
}
