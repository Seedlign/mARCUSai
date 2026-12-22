import * as ort from 'onnxruntime-web/webgpu'
import { isWeak, type Sighting } from './boxes'
import { GREY, toLayers } from './layers'
import { Names, cutOut, readScores, readSettings } from './names'
import { sizeOf } from './place'

// Both are missing until our own model is trained (#11). Then add the two files, and nothing here changes.
const [modelUrl] = Object.values(import.meta.glob<string>('./model/namer.onnx', { eager: true, query: '?url', import: 'default' }))
const [file] = Object.values(import.meta.glob('./model/namer.json', { eager: true, import: 'default' }))

/** Naming runs once for each animal, so a herd would slow every look down. */
const MOST = 4

export interface Namer {
  /** Adds a name to each animal it is sure about. */
  name(sightings: Sighting[], frame: ImageBitmap): Promise<void>
  forget(): void
}

/** Loads our own model that names animals, or gives null when the site doesn't have one yet. */
export async function openNamer(chip: 'webgpu' | 'wasm'): Promise<Namer | null> {
  if (!modelUrl && !file) return null
  if (!modelUrl || !file) throw new Error('The namer needs both namer.onnx and namer.json')
  const settings = readSettings(file)
  const { size, mean, std } = settings
  const names = new Names(settings)
  const session = await ort.InferenceSession.create(modelUrl, { executionProviders: [chip] })
  const square = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })!
  square.imageSmoothingQuality = 'high'

  async function score(): Promise<number[]> {
    const picture = new ort.Tensor('float32', toLayers(square, mean, std), [1, 3, size, size])
    const output = (await session.run({ [session.inputNames[0]]: picture }))[session.outputNames[0]]
    return readScores((await output.getData()) as Float32Array, settings)
  }
  await score() // Prepares the model, and checks that it fits the settings.

  return {
    async name(sightings, frame) {
      const animals = sightings.filter((s) => s.kind === 'animal' && !isWeak(s)).sort((a, b) => sizeOf(b.box) - sizeOf(a.box)).slice(0, MOST)
      const found = []
      for (const { box } of animals) {
        const { x, y, side } = cutOut(box, frame.width, frame.height)
        square.fillStyle = GREY
        square.fillRect(0, 0, size, size)
        square.drawImage(frame, x, y, side, side, 0, 0, size, size)
        found.push({ box, scores: await score() })
      }
      names.see(found).forEach((named, i) => { animals[i].named = named })
    },
    forget: () => names.forget(),
  }
}
