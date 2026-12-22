import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './style.css'
import type { Alert } from './alert'
import { EVENTS, alertOf, type TrailEvent } from './events'
import { VIEWS, holdAt, play, setView, show, type Beat, type View } from './stage/stage'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!

const picker = $('#picker')
for (const group of [...new Set(EVENTS.map((e) => e.group))]) {
  const set = document.createElement('div')
  set.className = 'group'
  set.setAttribute('role', 'group')
  set.setAttribute('aria-label', group)
  const h = document.createElement('h2')
  h.textContent = group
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
const loud = $('#loud'), motion = $('#motion')

function start(e: TrailEvent) {
  document.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.event === e.id)))
  showDevice(null)
  play(e, (beat) => tell(e, beat))
}

function showDevice(a: Alert | null) {
  wrist.dataset.level = a?.level ?? 'none'
  message.textContent = a?.message ?? 'Listening'
  detail.textContent = a?.detail ?? 'Nothing to report'
  status.textContent = a?.blocked ? 'Camera blocked' : 'Working'
  wrist.toggleAttribute('data-fault', !!a?.blocked)
  arrow.toggleAttribute('data-show', !!a && !a.blocked)
  // Point behind the wearer, leaning to the side the event came from.
  arrow.style.transform = `rotate(${-(a?.side ?? 0) * 45}deg)`
}

function tell(e: TrailEvent, beat: Beat) {
  const text = [e.sense, e.decide, e.act]
  stepEls.forEach((el, i) => {
    el.dataset.state = i < beat ? 'done' : i === beat ? 'now' : 'next'
    $<HTMLElement>(`[data-step="${el.dataset.step}"] dd`).textContent = i <= beat ? text[i] : ''
  })
  if (beat === 0) {
    loud.textContent = e.loud ? 'Buzzes' : 'Stays silent'
    // A simple alarm is right only when it warns for real events and is silent otherwise.
    loud.dataset.ok = e.blocked ? 'neutral' : String(e.loud === (e.group === 'Should warn'))
    motion.textContent = 'Buzzes all the time'
    motion.dataset.ok = 'neutral'
  }
  if (beat === 2) {
    const alert = alertOf(e)
    show(alert)
    showDevice(alert)
    // Real buzz when opened on an Android phone.
    if (alert && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(alert.level === 'strong' ? [400, 120, 400, 120, 400] : [150])
  }
}

// Links such as ?event=boar&at=4&view=rear open a fixed moment.
const query = new URLSearchParams(location.search)
if (query.get('view') as View in VIEWS) look(query.get('view') as View, true)
start(EVENTS.find((e) => e.id === query.get('event')) ?? EVENTS[0])
if (query.has('at')) holdAt(Number(query.get('at')))
