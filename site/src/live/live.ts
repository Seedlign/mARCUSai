import macaqueUrl from '../clips/macaque.webm?url'
import { openListener, type Listener } from '../hearing/listener'
import { EVERY_MS } from '../hearing/sounds'
import type { Heard } from '../rules/rules'
import { isWeak, type Sighting } from '../vision/boxes'
import { openFinder, type Finder } from '../vision/finder'
import { SourceError, clip, webcam, type Open, type Source } from './source'
import { label, speed, summary } from './words'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const live = $('#live'), screen = $('#live-video'), frozen = $<HTMLCanvasElement>('#live-frozen')
const boxes = $('#live-boxes'), says = $('#live-says'), pace = $('#live-pace'), bar = $<HTMLProgressElement>('#live-progress')
const file = $<HTMLInputElement>('#live-file'), stop = $<HTMLButtonElement>('#live-stop')
const choices = document.querySelectorAll<HTMLButtonElement>('[data-source]')

/** Slower than this, boxes would trail behind a moving video, so we show the frame they belong to. */
const SLOW_MS = 500
/** The words change at most this often, so a screen reader can keep up. */
const WORDS_MS = 1000

/** Told what happens, so the page can act it out. */
export interface Watcher {
  started(): void
  /** After every look, with what was heard since the last one. */
  saw(list: Sighting[], sounds: Sounds): void
  /** The same in words, at most once a second. */
  said(words: string, list: Sighting[], heard: Heard[]): void
  ended(): void
}
export interface Sounds {
  /** null when the microphone doesn't work. */
  heard: Heard[] | null
  /** False while the sound AI loads, and for a video without sound. */
  listening: boolean
}
let watcher: Watcher

let finder: Promise<Finder> | null = null
let listener: Promise<Listener> | null = null
let source: Source | null = null
/** Goes up on every start and stop, so an older run knows it is over. */
let run = 0

function loadFinder() {
  bar.hidden = false
  finder ??= openFinder((part) => { bar.value = part }).catch((e) => { finder = null; throw e })
  return finder.finally(() => { bar.hidden = true })
}

function draw(list: Sighting[]) {
  boxes.replaceChildren(...list.map((s) => {
    const el = document.createElement('div')
    el.className = 'tag'
    el.dataset.label = label(s)
    el.toggleAttribute('data-weak', isWeak(s))
    // No room for the label above a box that touches the top.
    el.toggleAttribute('data-inside', s.box.y < 0.1)
    Object.assign(el.style, { left: `${s.box.x * 100}%`, top: `${s.box.y * 100}%`, width: `${s.box.w * 100}%`, height: `${s.box.h * 100}%` })
    return el
  }))
}

function freeze(frame: ImageBitmap | null) {
  frozen.hidden = !frame
  if (!frame) return
  Object.assign(frozen, { width: frame.width, height: frame.height })
  frozen.getContext('2d')!.drawImage(frame, 0, 0)
}

export function stopLive(words = 'Video and sound stay on this device.') {
  run++
  const was = live.hasAttribute('data-on')
  source?.close()
  source = null
  screen.replaceChildren()
  draw([])
  freeze(null)
  live.toggleAttribute('data-on', false)
  choices.forEach((b) => b.setAttribute('aria-pressed', 'false'))
  stop.hidden = true
  bar.hidden = true
  pace.textContent = ''
  says.textContent = words
  if (was) watcher.ended()
}

async function start(open: Open, button: HTMLButtonElement) {
  stopLive(open === webcam ? 'Waiting for the camera and microphone' : 'Opening the video')
  const mine = run
  const over = () => mine !== run
  button.setAttribute('aria-pressed', 'true')
  stop.hidden = false
  try {
    const opened = await open()
    if (over()) return opened.close()
    source = opened
    screen.replaceChildren(opened.video)
    live.style.setProperty('--shape', String(opened.video.videoWidth / opened.video.videoHeight))
    live.toggleAttribute('data-on', true)
    watcher.started()
    says.textContent = 'Loading the AI'
    const eyes = await loadFinder()
    if (over()) return
    says.textContent = 'Looking at the video'
    const sounds: Sounds & { note: string } = { heard: [], listening: false, note: '' }
    hear(opened, sounds, over)
    await watch(eyes, opened.video, sounds, over)
  } catch (e) {
    if (over()) return
    if (e instanceof SourceError) return stopLive(e.message)
    console.error(e)
    // Start again with a fresh finder next time.
    finder?.then((f) => f.close(), () => {})
    finder = null
    stopLive('The AI stopped working. Pick a video to try again.')
  }
}

/** Listens next to the looking, never in its way. Without sound the looking goes on. */
async function hear(from: Source, sounds: Sounds & { note: string }, over: () => boolean) {
  try {
    sounds.note = 'Getting ready to listen'
    const ear = await from.sound()
    if (over()) return
    if (typeof ear === 'string') {
      sounds.note = ear
      return
    }
    const ears = await (listener ??= openListener())
    for (; !over(); await new Promise((r) => setTimeout(r, EVERY_MS))) {
      if (document.hidden) continue
      const sound = ear()
      const heard = sound && await ears.listen(sound)
      sounds.listening = !!sound
      sounds.note = sound ? 'It listens too' : "The microphone doesn't work, so it only looks"
      sounds.heard = heard && [...(sounds.heard ?? []), ...heard]
    }
  } catch (e) {
    if (over()) return
    console.error(e)
    listener?.then((l) => l.close(), () => {})
    listener = null
    Object.assign(sounds, { heard: [], listening: false, note: "The sound AI didn't work, so it only looks" })
  }
}

async function watch(eyes: Finder, video: HTMLVideoElement, sounds: Sounds & { note: string }, over: () => boolean) {
  const recent: number[] = []
  /** Heard since the last words. */
  let lately: Heard[] = []
  let wordsAt = 0
  for (;;) {
    // Waits while the tab is hidden, so it never looks for nobody.
    await new Promise(requestAnimationFrame)
    if (over()) return
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue
    const began = performance.now()
    const { sightings, frame } = await eyes.look(video)
    if (over()) return frame.close()
    const now = performance.now()
    recent.push(now - began)
    if (recent.length > 10) recent.shift()
    const ms = recent.reduce((a, b) => a + b) / recent.length
    live.style.setProperty('--shape', String(frame.width / frame.height))
    freeze(ms > SLOW_MS ? frame : null)
    frame.close()
    draw(sightings)
    const { heard, listening, note } = sounds
    if (heard) sounds.heard = []
    lately.push(...(heard ?? []))
    watcher.saw(sightings, { heard, listening })
    if (now - wordsAt < WORDS_MS) continue
    wordsAt = now
    watcher.said(summary(sightings, lately), sightings, lately)
    lately = []
    pace.textContent = `${speed(ms)}${eyes.chip === 'main' ? ". This browser can't use the graphics chip, so it is slow" : ', on this device'}. ${note}`
  }
}

export function openLive(w: Watcher) {
  watcher = w
}

for (const b of choices) {
  b.onclick = () => {
    if (b.dataset.source === 'file') file.click()
    else start(b.dataset.source === 'webcam' ? webcam : clip(macaqueUrl), b)
  }
}
file.onchange = () => {
  const chosen = file.files?.[0]
  file.value = ''
  if (chosen) start(clip(chosen), $('[data-source="file"]'))
}
stop.onclick = () => stopLive()
