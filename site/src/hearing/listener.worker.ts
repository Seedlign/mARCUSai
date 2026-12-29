import * as ort from 'onnxruntime-web/webgpu'
import yamnetUrl from './model/yamnet.onnx?url'
import { WINDOW, fromOurs, fromReady, readSettings } from './sounds'
import type { Heard } from '../rules/rules'

// Both are missing until our own model is trained (#13). Then add the two files, and nothing here changes.
const [ourUrl] = Object.values(import.meta.glob<string>('./model/listener.onnx', { eager: true, query: '?url', import: 'default' }))
const [file] = Object.values(import.meta.glob('./model/listener.json', { eager: true, import: 'default' }))

export type Reply =
  | { type: 'ready'; own: boolean }
  | { type: 'heard'; found: Pick<Heard, 'kind' | 'sure'>[] }
  | { type: 'failed'; reason: string }
const reply = (r: Reply) => self.postMessage(r)

async function load() {
  if (!ourUrl !== !file) throw new Error('The listener needs both listener.onnx and listener.json')
  // The main chip is quick enough for sound, and the graphics chip is busy looking.
  ort.env.wasm.numThreads = 1
  const open = (url: string) => ort.InferenceSession.create(url, { executionProviders: ['wasm'] })
  const yamnet = await open(yamnetUrl)
  const ours = ourUrl ? { model: await open(ourUrl), settings: readSettings(file) } : null
  return async (sound: Float32Array) => {
    const { scores, summary } = await yamnet.run({ sound: new ort.Tensor('float32', sound, [WINDOW]) })
    if (!ours) return fromReady(scores.data as Float32Array)
    const { model, settings } = ours
    const input = new ort.Tensor('float32', summary.data as Float32Array, [1, summary.data.length])
    return fromOurs((await model.run({ [model.inputNames[0]]: input }))[model.outputNames[0]].data as Float32Array, settings, scores.data as Float32Array)
  }
}

const failed = (e: unknown) => reply({ type: 'failed', reason: String(e) })
const loaded = load().then(async (listen) => {
  await listen(new Float32Array(WINDOW)) // Prepares the models, and checks that they fit together.
  reply({ type: 'ready', own: !!ourUrl })
  return listen
})
loaded.catch(failed)

self.onmessage = async ({ data }: MessageEvent<Float32Array>) => {
  try {
    reply({ type: 'heard', found: await (await loaded)(data) })
  } catch (e) {
    failed(e)
  }
}
