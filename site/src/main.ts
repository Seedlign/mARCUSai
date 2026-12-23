import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './style.css'
import type { Alert } from './alert'
import { Company } from './company/company'
import { EVENTS, alertOf, type TrailEvent } from './events'
import { explain, toSeen } from './live/decide'
import { openLive, stopLive } from './live/live'
import { summary } from './live/words'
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

const wrist = $('#wrist'), message = $('#message'), detail = $('#detail'), status = $('#status'), arrow = $('#arrow')
const stepEls = ['sense', 'decide', 'act'].map((s) => $(`[data-step="${s}"]`))
const loud = $('#loud'), motion = $('#motion'), versus = $('#versus')

function press(id: string | null) {
  document.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.event === id)))
}

function start(e: TrailEvent) {
  stopLive()
  press(e.id)
  showDevice(null)
  versus.hidden = false
  play(e, (beat) => tell(e, beat))
}

function showDevice(a: Alert | null, quiet = ['Listening', 'Nothing to report']) {
  wrist.dataset.level = a?.level ?? 'none'
  const words = a ? [a.message, a.detail] : quiet
  // Writing the same words again could make a screen reader say them again.
  if (message.textContent !== words[0]) message.textContent = words[0]
  detail.textContent = words[1]
  status.textContent = a?.blocked ? 'Camera blocked' : 'Working'
  wrist.toggleAttribute('data-fault', !!a?.blocked)
  arrow.toggleAttribute('data-show', !!a && !a.blocked)
  // Point behind the wearer, leaning to the side the event came from.
  arrow.style.transform = `rotate(${-(a?.side ?? 0) * 45}deg)`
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
    const alert = alertOf(e)
    show([], alert)
    showDevice(alert)
    if (alert) vibrate(alert)
  }
}

/** Only says that it listens when it really does. */
const quiet = (listening: boolean) => [listening ? 'Watching and listening' : 'Watching', 'No alerts right now']
/** How long an alert counts as new in the words on the page. */
const NEW_MS = 3000
let rules = new Rules()
/** Everyone met in this video. Forgotten when it ends. */
let company = new Company()
/** The last look, for the words. */
let seen: Seen[] = []
/** The last alert the rules gave, while it still matters. */
let given: { alert: Alert; at: number } | null = null

openLive({
  started() {
    clear()
    press(null)
    versus.hidden = true
    rules = new Rules()
    given = null
    seen = []
    showDevice(null, quiet(false))
    write(['Loading the AI. The first time is a big download.'], 0)
    $('.stage').scrollIntoView({ block: 'nearest' })
  },
  saw(list, { heard, listening }) {
    const now = performance.now()
    seen = toSeen(list, company, now)
    const alert = rules.decide(seen, heard, now)
    const known = rules.still(now)
    if (alert) {
      given = { alert, at: now }
      vibrate(alert)
      // The words come once a second, but never later than the buzz.
      this.said(summary(list, heard ?? []), heard ?? [])
    } else if (!known) given = null
    show(list, given?.alert ?? null)
    showDevice(known, quiet(listening))
  },
  said(words, heard) {
    const now = performance.now()
    write([words, ...explain(seen, given && now - given.at < NEW_MS ? given.alert : null, rules.still(now), heard)], 2)
  },
  ended() {
    company = new Company()
    clear()
    showDevice(null)
    write(['Pick a real video or a situation.'], 0)
  },
})

// Links such as ?event=boar&at=4&view=rear open a fixed moment.
const query = new URLSearchParams(location.search)
if (query.get('view') as View in VIEWS) look(query.get('view') as View, true)
start(EVENTS.find((e) => e.id === query.get('event')) ?? EVENTS[0])
if (query.has('at')) holdAt(Number(query.get('at')))
