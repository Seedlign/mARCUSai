/** A video that is playing. Each one has its own element, so an old one can't disturb a new one. */
export interface Source {
  video: HTMLVideoElement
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
    video.removeAttribute('src')
    video.load()
    if (typeof from !== 'string') URL.revokeObjectURL(url)
  }
  video.src = url
  try {
    await video.play()
    if (!video.videoWidth) throw new Error('no picture')
  } catch {
    close()
    throw new SourceError("This browser can't play that video. Try an MP4 or WebM file.")
  }
  return { video, close }
}

export const webcam: Open = async () => {
  if (!navigator.mediaDevices) throw new SourceError('The camera only works on a secure (https) page.')
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  } catch (e) {
    const name = e instanceof DOMException ? e.name : ''
    if (name === 'NotAllowedError') throw new SourceError('The camera is blocked. Allow it in the browser, then try again.')
    if (name === 'NotFoundError') throw new SourceError('No camera found on this device.')
    throw new SourceError("The camera didn't start. Another app may be using it.")
  }
  const video = element()
  video.srcObject = stream
  await video.play()
  return {
    video,
    close() {
      stream.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    },
  }
}
