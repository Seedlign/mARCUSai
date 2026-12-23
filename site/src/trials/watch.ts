import { toSeen } from '../live/decide'
import { clip } from '../live/source'
import { loudness, motion } from '../rules/alarms'
import type { Finder } from '../vision/finder'
import type { Trial } from './plan'
import type { Step } from './run'

/** About what the live site manages on a laptop. Fixed, so every run looks at the same moments. */
const LOOKS_A_SECOND = 5
/** The motion alarm compares small grey pictures of this width. */
const SMALL = 80
const HEARS_AT = 16_000

/** What each one saw and heard, moment by moment, in the same pictures and the same sound. */
export interface Watched { ai: Step[]; alarms: Step[]; msPerLook: number | null; note: string }

const small = new OffscreenCanvas(SMALL, SMALL).getContext('2d', { willReadFrequently: true })!

function toGrey(frame: ImageBitmap): Uint8Array {
  const height = Math.round((SMALL * frame.height) / frame.width)
  Object.assign(small.canvas, { width: SMALL, height })
  small.drawImage(frame, 0, 0, SMALL, height)
  const { data } = small.getImageData(0, 0, SMALL, height)
  return Uint8Array.from({ length: SMALL * height }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3)
}

/** Null when there is no sound in it. */
const listen = async (file: File) => new OfflineAudioContext(1, 1, HEARS_AT).decodeAudioData(await file.arrayBuffer()).catch(() => null)

const goTo = (video: HTMLVideoElement, seconds: number) => new Promise<void>((resolve, reject) => {
  video.onseeked = () => resolve()
  video.onerror = () => reject(new Error(`The video can't be read at ${seconds} s`))
  video.currentTime = seconds
})

export async function watch(trial: Trial, files: Map<string, File>, eyes: Finder): Promise<Watched> {
  const source = trial.clip ? await clip(files.get(trial.clip)!)() : null
  try {
    const video = source?.video
    video?.pause()
    const sound = await listen(files.get(trial.sound || trial.clip)!)
    if (trial.sound && !sound) throw new Error("This browser can't play that sound")
    const seconds = video?.duration ?? sound!.duration
    if (!Number.isFinite(seconds)) throw new Error("The video doesn't say how long it is. Save it again as an MP4")
    if (trial.starts >= seconds) throw new Error(`"starts" is after the end, at ${seconds.toFixed(1)} s`)

    const ai: Step[] = [], alarms: Step[] = [], times: number[] = []
    let before: Uint8Array | undefined
    for (let i = 0; i / LOOKS_A_SECOND < seconds; i++) {
      const at = (i * 1000) / LOOKS_A_SECOND
      const heardNow = sound && Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, c) =>
        sound.getChannelData(c).subarray(((i - 1) * HEARS_AT) / LOOKS_A_SECOND, (i * HEARS_AT) / LOOKS_A_SECOND))
      const alarm: Step = { at, seen: [], heard: heardNow && i ? loudness(heardNow as Parameters<typeof loudness>[0]) : [] }
      const look: Step = { at, seen: [], heard: [] }
      if (video) {
        await goTo(video, at / 1000)
        const began = performance.now()
        const { sightings, frame } = await eyes.look(video)
        times.push(performance.now() - began)
        look.seen = sightings.map(toSeen)
        const now = toGrey(frame)
        frame.close()
        if (before) alarm.seen = motion(before, now, SMALL)
        before = now
      }
      ai.push(look)
      alarms.push(alarm)
    }
    const note = !sound ? 'No sound in the clip' : video && sound.duration > seconds + 1 ? 'The sound is longer than the clip, so its end was not used' : ''
    return { ai, alarms, msPerLook: times.length ? Math.round(times.sort((a, b) => a - b)[times.length >> 1]) : null, note }
  } finally {
    source?.close()
  }
}
