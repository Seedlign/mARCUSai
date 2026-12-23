import { RATE, WINDOW, forHiker, lastSecond } from './sounds'

/** Gives the last second of sound, or null when the microphone doesn't work. */
export type Ear = () => Float32Array[] | null

/** All sound of a file is unpacked at once, so a very long video could fill the memory. */
const BIGGEST = 300_000_000

/** All the sound in a video or sound file, or null when there is none. */
export async function soundOf(file: Blob): Promise<Float32Array[] | null> {
  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer()).catch(() => null)
  return sound && forHiker(Array.from({ length: sound.numberOfChannels }, (_, c) => sound.getChannelData(c)))
}

/** Listens to a playing video, or says why it can't. The video itself stays muted. */
export async function earFor(video: HTMLVideoElement, from: string | File): Promise<Ear | string> {
  const file = typeof from === 'string' ? await (await fetch(from)).blob() : from
  if (file.size > BIGGEST) return 'This video is too big to listen to, so it only looks'
  const sound = await soundOf(file)
  return sound ? () => lastSecond(sound, Math.round(video.currentTime * RATE)) : 'No sound it can read in this video, so it only looks'
}

/**
 * Without the clean-up that phone calls need: it would take away whistles and rustling.
 * One channel, so no side: nobody has checked yet which side a device's microphones are on.
 */
export const MICROPHONE: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } }
/** How long a browser may take to start listening, in milliseconds. */
const START_MS = 1000

/** Listens to a microphone. It is never played out loud or kept. */
export function microphone(stream: MediaStream): { ear(): Promise<Ear>; close(): void } {
  const [track] = stream.getAudioTracks()
  const deaf = { ear: async () => () => null, close() {} }
  if (!track) return deaf
  let context: AudioContext | undefined
  try {
    context = new AudioContext({ sampleRate: RATE })
    const tap = context.createAnalyser()
    tap.fftSize = 16_384 // The first size that holds a whole second.
    context.createMediaStreamSource(new MediaStream([track])).connect(tap)
    const started = context
    return {
      async ear() {
        await Promise.race([started.resume(), new Promise((r) => setTimeout(r, START_MS))])
        return () => {
          if (track.readyState !== 'live' || track.muted || started.state !== 'running') return null
          const sound = new Float32Array(tap.fftSize)
          tap.getFloatTimeDomainData(sound)
          return [sound.slice(-WINDOW)]
        }
      },
      close: () => { started.close() },
    }
  } catch (e) {
    // Firefox can't listen at another rate than the microphone's. It can still look.
    console.error(e)
    context?.close()
    return deaf
  }
}
