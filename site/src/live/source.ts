import { MICROPHONE, earFor, microphone, type Ear } from '../hearing/ear'

/** A video that is playing. Each one has its own element, so an old one can't disturb a new one. */
export interface Source {
  video: HTMLVideoElement
  /** Its sound, or why there is none. */
  sound(): Promise<Ear | string>
  /** Calls back once, in words for the visitor, when the pictures stop for good. */
  lost(tell: (why: string) => void): void
  close(): void
}
export type Open = () => Promise<Source>

/** A problem the visitor can do something about, in words they can read. */
export class SourceError extends Error {}

const element = () => Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true })

export const clip = (from: string | File): Open => async () => {
  const video = element()
  const url = typeof from === 'string' ? from : URL.createObjectURL(from)
  const close = () => {
    video.onerror = null
    video.removeAttribute('src')
    video.load()
    if (typeof from !== 'string') URL.revokeObjectURL(url)
  }
  // A clip of our own comes over the internet, so that is what can go wrong with it.
  const ours = typeof from === 'string'
  video.src = url
  try {
    await video.play()
    if (!video.videoWidth) throw new Error('no picture')
  } catch {
    close()
    throw new SourceError(ours ? "The clip didn't load. Check the internet connection, then try again." : "This browser can't play that video. Try an MP4 or WebM file.")
  }
  return { video, close, sound: () => earFor(video, from), lost: (tell) => { video.onerror = () => tell("This video can't be read any further. Try another one.") } }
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
  const { ear, close } = microphone(stream)
  return {
    video,
    sound: ear,
    lost: (tell) => { stream.getVideoTracks()[0].onended = () => tell('The camera stopped. Start it again to go on.') },
    close() {
      close()
      off()
    },
  }
}
