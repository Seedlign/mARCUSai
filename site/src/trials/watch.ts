import { Company } from '../company/company'
import { toSeen } from '../live/decide'
import { clip } from '../live/source'
import { soundOf } from '../hearing/ear'
import type { Listener } from '../hearing/listener'
import { EVERY_MS, RATE, lastSecond } from '../hearing/sounds'
import { loudness, motion } from '../rules/alarms'
import type { Finder } from '../vision/finder'
import type { Trial } from './plan'
import type { Step } from './run'

/** About what the live site manages on a laptop. Fixed, so every run looks at the same moments. */
const LOOKS_A_SECOND = 5
/** The motion alarm compares small grey pictures of this width. */
const SMALL = 80

/** What each one saw and heard, moment by moment, in the same pictures and the same sound. */
export interface Watched {
  ai: Step[]
  alarms: Step[]
  msPerLook: number | null
  /** Things to know about this trial, for both. */
  note: string
  /** False when our AI could not name any animal. */
  names: boolean
}

const small = new OffscreenCanvas(SMALL, SMALL).getContext('2d', { willReadFrequently: true })!

function toGrey(frame: ImageBitmap): Uint8Array {
  const height = Math.round((SMALL * frame.height) / frame.width)
  Object.assign(small.canvas, { width: SMALL, height })
  small.drawImage(frame, 0, 0, SMALL, height)
  const { data } = small.getImageData(0, 0, SMALL, height)
  return Uint8Array.from({ length: SMALL * height }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3)
}

const goTo = (video: HTMLVideoElement, seconds: number) => new Promise<void>((resolve, reject) => {
  video.onseeked = () => resolve()
  video.onerror = () => reject(new Error(`The video can't be read at ${seconds} s`))
  video.currentTime = seconds
})

export async function watch(trial: Trial, files: Map<string, File>, eyes: Finder, ears: Listener): Promise<Watched> {
  const source = trial.clip ? await clip(files.get(trial.clip)!)() : null
  try {
    const video = source?.video
    video?.pause()
    const sound = await soundOf(files.get(trial.sound || trial.clip)!)
    if (trial.sound && !sound) throw new Error("This browser can't play that sound")
    const seconds = video?.duration ?? sound![0].length / RATE
    if (!Number.isFinite(seconds)) throw new Error("The video doesn't say how long it is. Save it again as an MP4")
    if (trial.starts >= seconds) throw new Error(`"starts" is after the end, at ${seconds.toFixed(1)} s`)

    const ai: Step[] = [], alarms: Step[] = [], times: number[] = []
    const company = new Company()
    let before: Uint8Array | undefined, names = true
    for (let i = 0; i / LOOKS_A_SECOND < seconds; i++) {
      const at = (i * 1000) / LOOKS_A_SECOND
      const end = (i * RATE) / LOOKS_A_SECOND
      const alarm: Step = { at, seen: [], heard: sound && i ? loudness(sound.map((c) => c.subarray(end - RATE / LOOKS_A_SECOND, end))) : [] }
      const look: Step = { at, seen: [], heard: sound && i && at % EVERY_MS === 0 ? await ears.listen(lastSecond(sound, end)) : [] }
      if (video) {
        await goTo(video, at / 1000)
        const began = performance.now()
        const { sightings, frame, names: named } = await eyes.look(video, true)
        times.push(performance.now() - began)
        names &&= named
        look.seen = toSeen(sightings, company, at)
        const now = toGrey(frame)
        frame.close()
        if (before) alarm.seen = motion(before, now, SMALL)
        before = now
      }
      ai.push(look)
      alarms.push(alarm)
    }
    const note = !sound ? 'No sound it can read in the clip' : video && sound[0].length / RATE > seconds + 1 ? 'The sound is longer than the clip, so its end was not used' : ''
    return { ai, alarms, msPerLook: times.length ? Math.round(times.sort((a, b) => a - b)[times.length >> 1]) : null, note, names }
  } finally {
    source?.close()
  }
}
