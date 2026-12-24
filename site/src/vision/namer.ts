import * as ort from 'onnxruntime-web/webgpu'
import { isWeak, type Sighting } from './boxes'
import { GREY, toLayers } from './layers'
import { Names, cutOut, nextOf, readScores, readSettings } from './names'
import { sizeOf } from './place'

// Our own model. docs/namer.md says how good it is and how to train it. Without the two files every animal is just "animal".
const [modelUrl] = Object.values(import.meta.glob<string>('./model/namer.onnx', { eager: true, query: '?url', import: 'default' }))
const [file] = Object.values(import.meta.glob('./model/namer.json', { eager: true, import: 'default' }))

/** Naming runs once for each animal, so a herd would slow every look down. The others get their turn in the next look. */
const MOST = 4

export interface Namer {
  /** Adds a name to each animal it is sure about, and says which ones it is still checking. */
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
      const animals = sightings.filter((s) => s.kind === 'animal' && !isWeak(s)).sort((a, b) => sizeOf(b.box) - sizeOf(a.box))
      const followed = names.follow(animals.map((s) => s.box))
      for (const animal of nextOf(followed, MOST)) {
        const { x, y, side } = cutOut(animal.box, frame.width, frame.height)
        square.fillStyle = GREY
        square.fillRect(0, 0, size, size)
        square.drawImage(frame, x, y, side, side, 0, 0, size, size)
        names.add(animal, await score())
      }
      followed.forEach((animal, i) => {
        const name = names.nameOf(animal)
        if (name === 'checking') animals[i].checking = true
        else animals[i].named = name
      })
    },
    forget: () => names.forget(),
  }
}
