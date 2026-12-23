import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '../style.css'
import { openListener, type Listener } from '../hearing/listener'
import { openFinder, type Finder } from '../vision/finder'
import { PlanError, readPlan, toCsv, type Trial } from './plan'
import { decideAll, inWords, waited, type Step } from './run'
import { watch } from './watch'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const folder = $<HTMLInputElement>('#folder'), choose = $<HTMLButtonElement>('#choose'), run = $<HTMLButtonElement>('#run'), save = $<HTMLButtonElement>('#save')
const says = $('#says'), bar = $<HTMLProgressElement>('#progress'), table = $('#table'), lines = $('#lines')

const PLAN = 'trials.csv'
const files = new Map<string, File>()
let trials: Trial[] = []
let rows: Record<string, string | number>[] = []
let finder: Promise<Finder> | null = null
let listener: Promise<Listener> | null = null

const count = (n: number) => `${n} ${n === 1 ? 'trial' : 'trials'}`

function busy(on: boolean) {
  choose.disabled = on
  run.disabled = on
  bar.hidden = !on
}

function show(cells: [name: string, words: string][]) {
  const line = document.createElement('tr')
  line.append(...cells.map(([name, words], i) => {
    const cell = document.createElement(i ? 'td' : 'th')
    if (!i) cell.setAttribute('scope', 'row')
    cell.dataset.name = name
    cell.textContent = words
    return cell
  }))
  lines.append(line)
}

function clear() {
  rows = []
  lines.replaceChildren()
  table.hidden = true
  save.hidden = true
}

choose.onclick = () => folder.click()
folder.onchange = async () => {
  if (!folder.files?.length) return
  clear()
  run.hidden = true
  files.clear()
  // The path starts with the name of the chosen folder.
  for (const f of folder.files) files.set(f.webkitRelativePath.split('/').slice(1).join('/'), f)
  folder.value = ''
  try {
    const plan = files.get(PLAN)
    if (!plan) throw new PlanError(`There is no ${PLAN} in that folder.`)
    trials = readPlan(await plan.text(), files)
  } catch (e) {
    if (!(e instanceof PlanError)) console.error(e)
    says.textContent = e instanceof PlanError ? e.message : "The folder can't be read."
    return
  }
  run.textContent = `Run ${count(trials.length)}`
  run.hidden = false
  says.textContent = 'The plan is fine. Nothing has run yet.'
}

run.onclick = async () => {
  clear()
  busy(true)
  try {
    says.textContent = 'Loading the AI'
    finder ??= openFinder((part) => { bar.value = part })
    listener ??= openListener()
    const [eyes, ears] = await Promise.all([finder, listener])
    const started = new Date().toISOString()
    let failed = 0
    table.hidden = false
    for (const [i, t] of trials.entries()) {
      says.textContent = `Running ${i + 1} of ${trials.length}`
      bar.value = i / trials.length
      const keep = (who: string, happened: string, more: { waited?: number | null; ms?: number | null; note?: string }) => {
        rows.push({ ...t, tested: who, happened, waited_seconds: more.waited ?? '', ms_per_look: more.ms ?? '', chip: eyes.chip, started, note: more.note ?? '' })
        return happened
      }
      const result = await watch(t, files, eyes, ears).catch((e) => { console.error(e); return e instanceof Error ? e.message : String(e) })
      if (typeof result === 'string') {
        failed++
        const why = `Did not run: ${result}`
        keep('our AI', why, {})
        keep('simple alarms', why, {})
        show([['Trial', t.trial], ['Expected', t.expected], ['Our AI', why], ['Simple alarms', why]])
        continue
      }
      const judge = (who: string, steps: Step[], ms: number | null, note: string) => {
        const given = decideAll(steps)
        return keep(who, inWords(given), { waited: waited(given, t.starts), ms, note })
      }
      const ai = judge('our AI', result.ai, result.msPerLook, ears.own ? '' : "Listens with YAMNet's ready-made names, not our own model")
      const alarms = judge('simple alarms', result.alarms, null, result.note)
      show([['Trial', t.trial], ['Expected', t.expected], ['Our AI', ai], ['Simple alarms', alarms]])
    }
    says.textContent = `${count(trials.length - failed)} done${failed ? `, ${failed} did not run` : ''}. The table is not saved yet.`
    save.hidden = false
  } catch (e) {
    console.error(e)
    finder?.then((f) => f.close(), () => {})
    listener?.then((l) => l.close(), () => {})
    finder = null
    listener = null
    says.textContent = 'The AI stopped working. Run it again.'
  }
  busy(false)
}

save.onclick = () => {
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: `results-${String(rows[0].started).slice(0, 19).replaceAll(':', '-')}.csv` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  says.textContent = 'Saved with your downloads.'
}
