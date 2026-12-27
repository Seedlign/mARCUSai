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
  /** A video was chosen. It still has to open, and the AI to load. */
  started(): void
  /** After every look, with what was heard since the last one. The list is null while the camera gives no pictures. */
  saw(list: Sighting[] | null, sounds: Sounds): void
  /** The same in words, at most once a second. */
  said(words: string, heard: Heard[]): void
  /** `failed` when something broke, and not because the visitor stopped it. */
  ended(failed: boolean): void
}
export interface Sounds {
  /** null when it can't hear although it should. */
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
/** From choosing a video until it stops. */
let running = false

function loadFinder() {
  bar.hidden = false
  finder ??= openFinder((part) => { bar.value = part }).catch((e) => {
    finder = null
    console.error(e)
    throw new SourceError("The AI didn't load. Check the internet connection, then try again.")
  })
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
  // An empty canvas, so no picture stays in memory.
  if (!frame) return void Object.assign(frozen, { width: 0, height: 0 })
  Object.assign(frozen, { width: frame.width, height: frame.height })
  frozen.getContext('2d')!.drawImage(frame, 0, 0)
}

export function stopLive(words = 'Video and sound stay on this device.', failed = false) {
  run++
  const was = running
  running = false
  source?.close()
  source = null
  screen.replaceChildren()
  draw([])
  freeze(null)
  live.toggleAttribute('data-on', false)
  // The Stop button goes away, so someone who uses the keyboard would lose their place.
  if (document.activeElement === stop) document.querySelector<HTMLButtonElement>('[data-source][aria-pressed="true"]')?.focus()
  choices.forEach((b) => b.setAttribute('aria-pressed', 'false'))
  stop.hidden = true
  bar.hidden = true
  pace.textContent = ''
  says.textContent = words
  if (was) watcher.ended(failed)
}

async function start(open: Open, button: HTMLButtonElement) {
  stopLive(open === webcam ? 'Waiting for the camera and microphone' : 'Opening the video')
  const mine = run
  running = true
  watcher.started()
  const over = () => mine !== run
  button.setAttribute('aria-pressed', 'true')
  stop.hidden = false
  let eyes: Finder | undefined
  try {
    const opened = await open()
    if (over()) return opened.close()
    source = opened
    screen.replaceChildren(opened.video)
    live.style.setProperty('--shape', String(opened.video.videoWidth / opened.video.videoHeight))
    live.toggleAttribute('data-on', true)
    says.textContent = 'Loading the AI'
    eyes = await loadFinder()
    if (over()) return
    const sounds: Sounds & { note: string } = { heard: [], listening: false, note: '' }
    hear(opened, sounds, over)
    await watch(eyes, opened, sounds, over)
  } catch (e) {
    // Start again with a fresh finder next time, also when this run is already over.
    if (eyes?.broken) {
      eyes.close()
      finder = null
    }
    if (over()) return
    if (e instanceof SourceError) return stopLive(e.message, true)
    console.error(e)
    stopLive(eyes?.broken ? 'The AI stopped working. Pick a video to try again.' : "This video can't be read any further. Try another one.", true)
  }
}

/** Listens next to the looking, never in its way. Without sound the looking goes on. */
async function hear(from: Source, sounds: Sounds & { note: string }, over: () => boolean) {
  let ears: Listener | undefined
  try {
    sounds.note = 'Getting ready to listen'
    const ear = await from.sound()
    if (over()) return
    if (typeof ear === 'string') {
      sounds.note = ear
      return
    }
    ears = await (listener ??= openListener().catch((e) => { listener = null; throw e }))
    for (; !over(); await new Promise((r) => setTimeout(r, EVERY_MS))) {
      if (document.hidden) continue
      const sound = ear()
      const heard = sound && await ears.listen(sound)
      sounds.listening = !!sound
      sounds.note = sound ? 'It listens too' : "The microphone doesn't work, so it only looks"
      sounds.heard = heard && [...(sounds.heard ?? []), ...heard]
    }
  } catch (e) {
    if (ears?.broken) {
      ears.close()
      listener = null
    }
    if (over()) return
    console.error(e)
    // The hiker is told, because it should be listening now.
    Object.assign(sounds, { heard: null, listening: false, note: "The sound AI didn't work, so it only looks" })
  }
}

async function watch(eyes: Finder, { video, trouble }: Source, sounds: Sounds & { note: string }, over: () => boolean) {
  const recent: number[] = []
  /** Heard since the last words. */
  let lately: Heard[] = []
  let wordsAt = 0
  const tell = (list: Sighting[] | null, looking: string) => {
    const { listening, note } = sounds, now = performance.now()
    // Without pictures, sound that isn't ready yet is no help either.
    const heard = list || listening ? sounds.heard : null
    draw(list ?? [])
    if (heard) sounds.heard = []
    lately.push(...(heard ?? []))
    watcher.saw(list, { heard, listening })
    if (now - wordsAt < WORDS_MS) return
    wordsAt = now
    watcher.said(summary(list, lately), lately)
    lately = []
    pace.textContent = list ? `${looking}${note}` : ''
  }
  const say = (words: string) => { if (says.textContent !== words) says.textContent = words }
  for (;;) {
    const wrong = trouble()
    if (wrong) {
      // The rules tell the hiker, and it goes on listening as long as it can.
      if (wrong.kind === 'broken' || (wrong.kind === 'gone' && !sounds.listening)) return stopLive(wrong.why, true)
      say(wrong.why)
      freeze(null)
      if (!document.hidden) tell(null, '')
      await new Promise((r) => setTimeout(r, EVERY_MS))
      if (over()) return
      continue
    }
    say('Looking at the video')
    // Waits while the tab is hidden, so it never looks for nobody.
    await new Promise(requestAnimationFrame)
    if (over()) return
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue
    const began = performance.now()
    const { sightings, frame } = await eyes.look(video, false)
    if (over()) return frame.close()
    recent.push(performance.now() - began)
    if (recent.length > 10) recent.shift()
    const ms = recent.reduce((a, b) => a + b) / recent.length
    live.style.setProperty('--shape', String(frame.width / frame.height))
    freeze(ms > SLOW_MS ? frame : null)
    frame.close()
    tell(sightings, `${speed(ms)}${eyes.chip === 'main' ? ". This browser can't use the graphics chip, so it is slow" : ', on this device'}. `)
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
