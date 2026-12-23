import { MICROPHONE, earFor, microphone, type Ear } from '../hearing/ear'

/** A video that is playing. Each one has its own element, so an old one can't disturb a new one. */
export interface Source {
  video: HTMLVideoElement
  /** Its sound, or why there is none. */
  sound(): Promise<Ear | string>
  /** Why there are no new pictures now, or null when all is fine. */
  trouble(): Trouble | null
  close(): void
}
/** `why` is for the visitor. `broken` is the end. After `gone` it can still listen, and after `paused` the pictures may come back. */
export interface Trouble { kind: 'broken' | 'gone' | 'paused'; why: string }
export type Open = () => Promise<Source>

/** A problem the visitor can do something about, in words they can read. */
export class SourceError extends Error {}

/** One of our own clips, whole. So it plays without internet once it is on this device. */
async function download(address: string): Promise<Blob> {
  const response = await fetch(address)
  if (!response.ok) throw new Error(`The clip did not load (${response.status})`)
  return response.blob()
}
/** Our clips that are here or on their way, so pressing twice doesn't download twice. */
const got = new Map<string, Promise<Blob>>()
function get(address: string) {
  const clip = got.get(address) ?? download(address)
  got.set(address, clip)
  clip.catch(() => got.delete(address))
  return clip
}

const element = () => Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true })

export const clip = (from: string | File): Open => async () => {
  const file = typeof from === 'string' ? await get(from).catch((e) => {
    console.error(e)
    throw new SourceError("The clip didn't load. Check the internet connection, then try again.")
  }) : from
  const video = element()
  const url = URL.createObjectURL(file)
  const close = () => {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
  video.src = url
  try {
    await video.play()
    if (!video.videoWidth) throw new Error('no picture')
  } catch {
    close()
    throw new SourceError("This browser can't play that video. Try an MP4 or WebM file.")
  }
  return { video, close, sound: () => earFor(video, file), trouble: () => (video.error ? { kind: 'broken', why: "This video can't be read any further. Try another one." } : null) }
}

export const webcam: Open = async () => {
  if (!navigator.mediaDevices) throw new SourceError('The camera only works on a secure (https) page.')
  let stream: MediaStream
  try {
    const video = { facingMode: 'environment' }
    // Without a microphone it can still look.
    stream = await navigator.mediaDevices.getUserMedia({ video, audio: MICROPHONE }).catch(() => navigator.mediaDevices.getUserMedia({ video }))
  } catch (e) {
    const name = e instanceof DOMException ? e.name : ''
    if (name === 'NotAllowedError') throw new SourceError('The camera is blocked. Allow it in the browser, then try again.')
    if (name === 'NotFoundError') throw new SourceError('No camera found on this device.')
    throw new SourceError("The camera didn't start. Another app may be using it.")
  }
  const video = element()
  const off = () => {
    stream.getTracks().forEach((t) => t.stop())
    video.srcObject = null
  }
  video.srcObject = stream
  try {
    await video.play()
  } catch {
    off()
    throw new SourceError("The camera didn't start. Another app may be using it.")
  }
  const { ear, close } = microphone(stream), [camera] = stream.getVideoTracks()
  return {
    video,
    sound: ear,
    trouble: () => camera.readyState === 'ended' ? { kind: 'gone', why: 'The camera stopped. Start it again to go on.' }
      : camera.muted ? { kind: 'paused', why: 'The camera gives no pictures right now.' } : null,
    close() {
      close()
      off()
    },
  }
}
