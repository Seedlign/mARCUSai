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
  return sound ? () => lastSecond(sound, Math.round(video.currentTime * RATE)) : 'No sound found in this video, so it only looks'
}

/** Without the clean-up that phone calls need: it would take away whistles and rustling. */
export const MICROPHONE: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } }

/** Listens to a microphone. It is never played out loud or kept. */
export function microphone(stream: MediaStream): { ear: Ear; close(): void } {
  const [track] = stream.getAudioTracks()
  if (!track) return { ear: () => null, close() {} }
  const context = new AudioContext({ sampleRate: RATE })
  // Asking one microphone for two channels would give an empty one, and a wrong side.
  const channels = track.getSettings().channelCount === 2 ? 2 : 1
  const split = context.createChannelSplitter(channels)
  context.createMediaStreamSource(new MediaStream([track])).connect(split)
  const taps = Array.from({ length: channels }, (_, c) => {
    const tap = context.createAnalyser()
    tap.fftSize = 16_384 // The first size that holds a whole second.
    split.connect(tap, c)
    return tap
  })
  return {
    ear() {
      if (track.readyState !== 'live' || track.muted) return null
      return forHiker(taps.map((tap) => {
        const sound = new Float32Array(tap.fftSize)
        tap.getFloatTimeDomainData(sound)
        return sound.slice(-WINDOW)
      }))
    },
    close: () => { context.close() },
  }
}
