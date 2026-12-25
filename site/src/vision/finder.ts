import { fit, type Sighting } from './boxes'
import type { Ask, Chip, Reply } from './finder.worker'

export interface Look {
  sightings: Sighting[]
  /** The exact picture that was looked at. Close it when done. */
  frame: ImageBitmap
  /** False when no model could name the animals, so each one is just "animal". */
  names: boolean
}
export interface Finder {
  /** Which part of the device runs the model. The main chip is much slower. */
  chip: Chip
  /** `waits` means that the video stands still until the answer comes. Then a slow device gives the same answer. */
  look(video: HTMLVideoElement, waits: boolean): Promise<Look>
  /** True once it can't look any more. Then only a new one helps. */
  readonly broken: boolean
  close(): void
}

/** Loads the finder in the background, so the page never freezes. Nothing leaves the browser. */
export function openFinder(onProgress: (part: number) => void): Promise<Finder> {
  const worker = new Worker(new URL('./finder.worker.ts', import.meta.url), { type: 'module' })
  let broken = false
  const answer = <T extends Reply['type']>(type: T) => new Promise<Extract<Reply, { type: T }>>((resolve, reject) => {
    worker.onerror = (e) => { broken = true; reject(new Error(e.message)) }
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'progress') onProgress(data.part)
      else if (data.type === 'failed') { broken = true; reject(new Error(data.reason)) }
      else if (data.type === type) resolve(data as Extract<Reply, { type: T }>)
    }
  })
  let watching: HTMLVideoElement | undefined
  async function lookNow(video: HTMLVideoElement, waits: boolean): Promise<Look> {
    // Nobody would answer.
    if (broken) throw new Error('The finder stopped working')
    const { w, h } = fit(video.videoWidth, video.videoHeight)
    const frame = await createImageBitmap(video, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' })
    const seen = answer('seen')
    // Every video has its own element.
    worker.postMessage({ frame, fresh: video !== watching, waits } satisfies Ask, [frame])
    watching = video
    return seen
  }
  // One look at a time, so an answer always belongs to the video that asked.
  let last: Promise<unknown> = Promise.resolve()
  return answer('ready').then(({ chip }) => ({
    chip,
    get broken() { return broken },
    look(video, waits) {
      const next = last.then(() => lookNow(video, waits))
      last = next.catch(() => {})
      return next
    },
    close: () => worker.terminate(),
  }), (e) => { worker.terminate(); throw e })
}
