import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './style.css'
import type { Alert } from './alert'
import { lineFor } from './alerts/line'
import { Voice } from './alerts/voice'
import { turn, working, type Way, type Ways } from './alerts/ways'
import { Company } from './company/company'
import { EVENTS, alertOf, type TrailEvent } from './events'
import { Holder, explain, spoken, toSeen, type Now } from './live/decide'
import { openLive, stopLive } from './live/live'
import { summary } from './live/words'
import { checkSaved } from './offline/button'
import { Rules, type Seen } from './rules/rules'
import { VIEWS, clear, holdAt, play, setView, show, showWays, type Beat, type View } from './stage/stage'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!

const picker = $('#picker')
for (const group of [...new Set(EVENTS.map((e) => e.group))]) {
  const set = document.createElement('div')
  set.className = 'group'
  set.setAttribute('role', 'group')
  set.setAttribute('aria-label', group)
  const h = document.createElement('h2')
  h.textContent = `Scripted: ${group[0].toLowerCase()}${group.slice(1)}`
  set.append(h)
  for (const e of EVENTS.filter((x) => x.group === group)) {
    const b = document.createElement('button')
    b.textContent = e.label
    b.dataset.event = e.id
    b.setAttribute('aria-pressed', 'false')
    b.onclick = () => start(e)
    set.append(b)
  }
  picker.append(set)
}
const views = document.querySelectorAll<HTMLButtonElement>('[data-view]')
function look(v: View, now?: boolean) {
  setView(v, now)
  views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)))
}
views.forEach((b) => { b.onclick = () => look(b.dataset.view as View) })

const wrist = $('#wrist'), message = $('#message'), detail = $('#detail'), status = $('#status'), arrow = $('#arrow'), says = $('#says')
const stepEls = ['sense', 'decide', 'act'].map((s) => $(`[data-step="${s}"]`))
const loud = $('#loud'), motion = $('#motion'), versus = $('#versus')

function press(id: string | null) {
  document.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.event === id)))
}

function start(e: TrailEvent) {
  stopLive()
  voice.hush()
  press(e.id)
  showDevice(READY)
  versus.hidden = false
  play(e, (beat) => tell(e, beat))
  toStage()
}

/** On a phone the buttons are below the scene, and the scene stands still while nobody can see it. */
const toStage = () => $('.stage').scrollIntoView({ block: 'nearest' })

/** What is on the wrist when there is no alert. `light` is off while the clip does nothing. */
interface Idle { status: string; words: [string, string]; light: 'on' | 'off' | 'fault' }
const READY: Idle = { status: 'Working', words: ['Listening', 'Nothing to report'], light: 'on' }
const WAITING: Idle = { status: 'Getting ready', words: ['Please wait', 'It gives no alerts yet'], light: 'off' }
const OFF: Idle = { status: 'Off', words: ['Not watching', 'It gives no alerts'], light: 'off' }
const FAILED: Idle = { status: 'Not working', words: ['Not watching', 'It gives no alerts'], light: 'fault' }
const NOT_WATCHING: Alert = { level: 'gentle', side: 0, message: FAILED.words[0], detail: FAILED.words[1], unplaced: true }
const SCREEN_OFF: Idle = { status: 'Screen off', words: ['', ''], light: 'off' }
/** Only says that it listens when it really does. */
const watching = (listening: boolean): Idle => ({ status: 'Working', words: [listening ? 'Watching and listening' : 'Watching', 'No alerts right now'], light: 'on' })

/** What the visitor chose, and what of it works on this device. */
let chosen: Ways = { voice: true, vibration: true, screen: true }
let ways = working(chosen, false)
/** The last alert the hiker was told. */
let toldLast: Alert | null = null
let onWrist: Parameters<typeof showWrist> = [READY, null]

function showDevice(idle: Idle, { buzz, shown }: Now = { buzz: null, shown: null }) {
  onWrist = [idle, shown]
  showWrist(...onWrist)
  if (buzz === toldLast) return
  toldLast = buzz
  read('')
  if (buzz) tellHiker(buzz, spoken(buzz))
}

/** Voice and vibration, once for each alert. The wrist shows it as long as it lasts. */
function tellHiker(alert: Alert, words: string) {
  const strong = alert.level === 'strong'
  // A real buzz, when opened on an Android phone.
  if (ways.vibration && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(strong ? [400, 120, 400, 120, 400] : [150])
  // A screen reader only reads it when the clip doesn't say it. Browsers stay silent until the visitor has pressed something.
  if (!ways.voice || navigator.userActivation?.hasBeenActive === false) read(words)
  else voice.say(lineFor(alert, words))
}

/** For a screen reader, in one piece. A new element each time, so it also reads two that sound the same. */
const read = (words: string) => says.replaceChildren(...(words ? [Object.assign(document.createElement('span'), { textContent: words })] : []))

function showWrist(idle: Idle, shown: Alert | null) {
  wrist.toggleAttribute('data-dark', !ways.screen)
  if (!ways.screen) {
    idle = SCREEN_OFF
    shown = null
  }
  wrist.dataset.level = shown?.level ?? 'none'
  const words = shown ? [shown.message, shown.detail] : idle.words
  message.textContent = words[0]
  detail.textContent = words[1]
  status.textContent = !shown ? idle.status : shown.blocked ? 'Check the clip' : shown.level === 'strong' ? 'Strong alert' : 'Gentle alert'
  wrist.dataset.light = shown ? 'on' : idle.light
  arrow.toggleAttribute('data-show', !!shown && !shown.unplaced)
  // Point behind the wearer, leaning to the side the event came from.
  arrow.style.transform = `rotate(${-(shown?.side ?? 0) * 45}deg)`
}

const NOTE = 'Vibration is real on an Android phone. Elsewhere, you see it next to the wrist screen.'
const VOICE_NOTE = { ready: '', none: 'No English voice works on this device without internet. ', broken: 'The voice stopped working. Turn it on to try again. ' }
const switches = document.querySelectorAll<HTMLButtonElement>('[data-way]'), waysNote = $('#ways-note')
const voice = new Voice(window.speechSynthesis, read, () => setWays())
const canSpeak = () => voice.state === 'ready'
function setWays(note = VOICE_NOTE[voice.state] + NOTE) {
  ways = working(chosen, canSpeak())
  for (const b of switches) {
    const on = ways[b.dataset.way as Way]
    b.setAttribute('aria-checked', String(on))
    b.querySelector('span')!.textContent = on ? 'on' : 'off'
  }
  $<HTMLButtonElement>('[data-way="voice"]').disabled = voice.state === 'none'
  waysNote.textContent = note
  if (!ways.voice) voice.handOver()
  if (!ways.vibration) navigator.vibrate?.(0)
  showWays(ways)
  showWrist(...onWrist)
}
for (const b of switches) {
  b.onclick = () => {
    const way = b.dataset.way as Way
    if (way === 'voice' && voice.state === 'broken') return voice.hush()
    const next = turn(chosen, way, canSpeak())
    if (!next) return setWays('One way has to stay on. Turn on another one first.')
    chosen = next
    setWays()
  }
}
setWays()
addEventListener('click', () => voice.unlock(), { once: true })

function write(text: string[], beat: number) {
  stepEls.forEach((el, i) => {
    el.dataset.state = i < beat ? 'done' : i === beat ? 'now' : 'next'
    $<HTMLElement>(`[data-step="${el.dataset.step}"] dd`).textContent = i <= beat ? text[i] : ''
  })
}

function tell(e: TrailEvent, beat: Beat) {
  write([e.sense, e.decide, e.act], beat)
  if (beat === 0) {
    loud.textContent = e.loud ? 'Buzzes' : 'Stays silent'
    // A simple alarm is right only when it warns for real events and is silent otherwise.
    loud.dataset.ok = e.blocked ? 'neutral' : String(e.loud === (e.group === 'Should warn'))
    motion.textContent = 'Buzzes all the time'
    motion.dataset.ok = 'neutral'
  }
  if (beat === 2) {
    const alert = alertOf(e), given = { buzz: alert, shown: alert }
    show([], given)
    showDevice(READY, given)
    // The clip stays quiet, but someone who can't see the page should know that the story is over.
    if (!alert) read(e.act)
  }
}

let rules = new Rules()
/** Everyone met in this video. Forgotten when it ends. */
let company = new Company()
let holder = new Holder()
/** The last look and what the hiker got, for the words. */
let seen: Seen[] = []
let current: Now = { buzz: null, shown: null }

openLive({
  started() {
    voice.hush()
    clear()
    press(null)
    versus.hidden = true
    rules = new Rules()
    holder = new Holder()
    showDevice(WAITING)
    write(['Loading the AI. The first time is a big download.'], 0)
    toStage()
  },
  saw(list, { heard, listening }) {
    const now = performance.now()
    seen = list ? toSeen(list, company, now) : []
    const alert = rules.decide(list && seen, heard, now)
    current = holder.now(alert, rules.still(now), now)
    show(list ?? [], current)
    showDevice(watching(listening), current)
    if (!alert) return
    // The words come once a second, but never later than the buzz.
    this.said(summary(list, heard ?? []), heard ?? [])
  },
  said(words, heard) {
    write([words, ...explain(seen, current, heard)], 2)
  },
  ended(failed) {
    company = new Company()
    clear()
    showDevice(failed ? FAILED : OFF)
    if (failed) {
      // Someone who can't see the wrist must know that nothing is watching any more.
      show([], { buzz: NOT_WATCHING, shown: null })
      tellHiker(NOT_WATCHING, FAILED.words.join('. '))
    } else voice.hush()
    write(['Pick a real video or a situation.'], 0)
    checkSaved()
  },
})
// Lets go of the camera and microphone, also when the browser keeps the page to come back to.
addEventListener('pagehide', () => {
  stopLive()
  voice.hush()
})

// Links such as ?event=boar&at=4&view=rear open a fixed moment.
const query = new URLSearchParams(location.search)
if (query.get('view') as View in VIEWS) look(query.get('view') as View, true)
start(EVENTS.find((e) => e.id === query.get('event')) ?? EVENTS[0])
if (query.has('at')) holdAt(Number(query.get('at')))
