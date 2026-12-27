import type { Heard } from '../rules/rules'
import type { Reply } from './listener.worker'
import { withSide } from './sounds'

export interface Listener {
  /** True with our own model, false while YAMNet's ready-made names stand in. */
  own: boolean
  /** Takes the last second of sound: the hiker's left and right, or one channel. */
  listen(channels: Float32Array[]): Promise<Heard[]>
  /** True once it can't listen any more. Then only a new one helps. */
  readonly broken: boolean
  close(): void
}

/** Loads the sound AI in the background, so the page never freezes. Nothing leaves the browser. */
export async function openListener(): Promise<Listener> {
  const worker = new Worker(new URL('./listener.worker.ts', import.meta.url), { type: 'module' })
  let broken = false
  const answer = <T extends Reply['type']>(type: T) => new Promise<Extract<Reply, { type: T }>>((resolve, reject) => {
    worker.onerror = (e) => { broken = true; reject(new Error(e.message)) }
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'failed') { broken = true; reject(new Error(data.reason)) }
      else if (data.type === type) resolve(data as Extract<Reply, { type: T }>)
    }
  })
  const listenNow = async (channels: Float32Array[]) => {
    // Nobody would answer.
    if (broken) throw new Error('The listener stopped working')
    const one = channels[0].map((v, i) => (channels.length > 1 ? (v + channels[1][i]) / 2 : v))
    const heard = answer('heard')
    worker.postMessage(one, [one.buffer])
    return withSide((await heard).found, channels)
  }
  // One at a time, so an answer always belongs to the sound that asked.
  let last: Promise<unknown> = Promise.resolve()
  try {
    const { own } = await answer('ready')
    return {
      own,
      get broken() { return broken },
      listen(channels) {
        const next = last.then(() => listenNow(channels))
        last = next.catch(() => {})
        return next
      },
      close: () => worker.terminate(),
    }
  } catch (e) {
    worker.terminate()
    throw e
  }
}
