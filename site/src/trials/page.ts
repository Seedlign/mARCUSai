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
/** The table on the screen is nowhere else yet. */
let unsaved = false
let warned = false
let finder: Finder | null = null
let listener: Listener | null = null

const count = (n: number) => `${n} ${n === 1 ? 'trial' : 'trials'}`

/** Gives both AIs, and opens one again when it broke. */
async function ready(): Promise<[Finder, Listener]> {
  if (finder?.broken) finder = (finder.close(), null)
  if (listener?.broken) listener = (listener.close(), null)
  return Promise.all([
    (async () => (finder ??= await openFinder((part) => { bar.value = part })))(),
    (async () => (listener ??= await openListener()))(),
  ])
}

/** A long run makes the table, so the first press only warns. */
function mayDrop(): boolean {
  if (!unsaved) return true
  warned = !warned
  if (!warned) return true
  says.textContent = 'The table is not saved. Save it, or press again to throw it away.'
  return false
}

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
  unsaved = false
  lines.replaceChildren()
  table.hidden = true
  save.hidden = true
}

choose.onclick = () => { if (mayDrop()) folder.click() }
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
  if (!mayDrop()) return
  clear()
  busy(true)
  try {
    says.textContent = 'Loading the AI'
    await ready()
  } catch (e) {
    console.error(e)
    says.textContent = "The AI didn't load. Check the internet connection, then run it again."
    return busy(false)
  }
  const started = new Date().toISOString()
  let failed = 0
  table.hidden = false
  for (const [i, t] of trials.entries()) {
    says.textContent = `Running ${i + 1} of ${trials.length}`
    bar.value = i / trials.length
    const keep = (tested: string, happened: string, more: { seconds?: number | null; ms?: number | null; notes?: string[] } = {}) => {
      rows.push({
        ...t, tested, happened, seconds_to_first_alert: more.seconds ?? '', ms_per_look: more.ms ?? '', chip: finder?.chip ?? '', started,
        note: (more.notes ?? []).filter(Boolean).join('. '),
      })
      return happened
    }
    let words: [ai: string, alarms: string]
    try {
      const [eyes, ears] = await ready()
      const { ai, alarms, msPerLook, note, names } = await watch(t, files, eyes, ears)
      const judge = (tested: string, steps: Step[], ms: number | null, notes: string[]) => {
        const given = decideAll(steps)
        return keep(tested, inWords(given), { seconds: waited(given, t.starts), ms, notes })
      }
      words = [
        judge('our AI', ai, msPerLook, [note, names ? '' : "It can't name animals yet", ears.own ? '' : "Listens with YAMNet's ready-made names, not our own model"]),
        judge('simple alarms', alarms, null, [note]),
      ]
    } catch (e) {
      // One bad clip never costs the other trials.
      console.error(e)
      failed++
      const why = `Did not run: ${e instanceof Error ? e.message : String(e)}`
      words = [keep('our AI', why), keep('simple alarms', why)]
    }
    unsaved = true
    show([['Trial', t.trial], ['Expected', t.expected], ['Our AI', words[0]], ['Simple alarms', words[1]]])
  }
  says.textContent = `${count(trials.length - failed)} done${failed ? `, ${failed} did not run` : ''}. The table is not saved yet.`
  save.hidden = false
  busy(false)
}

save.onclick = () => {
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: `results-${String(rows[0].started).slice(0, 19).replaceAll(':', '-')}.csv` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  unsaved = false
  warned = false
  says.textContent = 'Saved with your downloads.'
}

// The browser asks first when the page is closed with a table that is nowhere else.
addEventListener('beforeunload', (e) => { if (unsaved) e.preventDefault() })
