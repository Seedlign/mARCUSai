import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './style.css'
import type { Alert } from './alert'
import { Company } from './company/company'
import { EVENTS, alertOf, type TrailEvent } from './events'
import { Holder, explain, spoken, toSeen, type Now } from './live/decide'
import { openLive, stopLive } from './live/live'
import { summary } from './live/words'
import { checkSaved } from './offline/button'
import { Rules, type Seen } from './rules/rules'
import { VIEWS, clear, holdAt, play, setView, show, type Beat, type View } from './stage/stage'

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
/** Only says that it listens when it really does. */
const watching = (listening: boolean): Idle => ({ status: 'Working', words: [listening ? 'Watching and listening' : 'Watching', 'No alerts right now'], light: 'on' })

/** The last alert a screen reader got. */
let saidLast: Alert | null = null
function showDevice(idle: Idle, { buzz, shown }: Now = { buzz: null, shown: null }) {
  wrist.dataset.level = shown?.level ?? 'none'
  const words = shown ? [shown.message, shown.detail] : idle.words
  message.textContent = words[0]
  detail.textContent = words[1]
  status.textContent = !shown ? idle.status : shown.blocked ? 'Check the clip' : shown.level === 'strong' ? 'Strong alert' : 'Gentle alert'
  wrist.dataset.light = shown ? 'on' : idle.light
  arrow.toggleAttribute('data-show', !!shown && !shown.unplaced)
  // Point behind the wearer, leaning to the side the event came from.
  arrow.style.transform = `rotate(${-(shown?.side ?? 0) * 45}deg)`
  // A screen reader says each alert once, in one piece. A new element each time, so it also says two that sound the same.
  if (buzz === saidLast) return
  saidLast = buzz
  says.replaceChildren(...(buzz ? [Object.assign(document.createElement('span'), { textContent: spoken(buzz) })] : []))
}

/** A real buzz, when opened on an Android phone. */
function vibrate(a: Alert) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(a.level === 'strong' ? [400, 120, 400, 120, 400] : [150])
}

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
    if (alert) vibrate(alert)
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
    vibrate(alert)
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
    write(['Pick a real video or a situation.'], 0)
    checkSaved()
  },
})
// Lets go of the camera and microphone, also when the browser keeps the page to come back to.
addEventListener('pagehide', () => stopLive())

// Links such as ?event=boar&at=4&view=rear open a fixed moment.
const query = new URLSearchParams(location.search)
if (query.get('view') as View in VIEWS) look(query.get('view') as View, true)
start(EVENTS.find((e) => e.id === query.get('event')) ?? EVENTS[0])
if (query.has('at')) holdAt(Number(query.get('at')))
