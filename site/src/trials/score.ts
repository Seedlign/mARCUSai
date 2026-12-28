import { PlanError, readTable, type Trial } from './plan.ts'
import { fromWords } from './run.ts'

/**
 * Prepares the scoring of the trials and adds up the scores. People decide what is right, never this file.
 * The numbers below come from docs/test-plan/README.md. They never change after a trial has run.
 */
const PARTS = [['A. Animals', 1, 20], ['B. People', 21, 30], ['C. Calls for help', 31, 44], ['D. Quiet', 45, 62], ['E. Two things at once', 63, 68]] as const
const PLANNED = 68, AT_LEAST = 60
/** An alert may come this much before the thing starts, and this much after, in seconds. */
const EARLY = 0.5, LATE = 5
const QUICK = 2

export const SILENCE = 'silence.wav'
const AI = 'our AI', ALARMS = 'simple alarms'
const DID_NOT_RUN = 'Did not run'

/** What the trial runner saved, then what a person fills in. */
const GIVEN = ['trial', 'clip', 'sound', 'starts', 'expected', 'tested', 'happened', 'ms_per_look'] as const
const JUDGED = ['right', 'right_alert_at', 'false_alarms', 'name', 'already_ringing'] as const
export type Line = Record<(typeof GIVEN)[number] | (typeof JUDGED)[number] | 'why', string>

const idOf = (l: { trial: string; tested: string }) => `Trial ${l.trial}, ${l.tested}`

/** The plan for the run without sound: only trials with a clip, and silence instead of their sound. */
export function visionPlan(trials: Trial[]): Trial[] {
  const open = trials.find((t) => t.expected.includes('?'))
  if (open) throw new PlanError(`Trial ${open.trial}: there is still a "?" under "expected".`)
  return trials.filter((t) => t.clip).map((t) => ({ ...t, sound: SILENCE }))
}

/** A WAV file with no sound in it. */
export function silence(seconds: number): Uint8Array<ArrayBuffer> {
  const rate = 8000, bytes = seconds * rate * 2
  const file = new Uint8Array(44 + bytes), view = new DataView(file.buffer)
  const text = (at: number, words: string) => file.set(new TextEncoder().encode(words), at)
  text(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  text(36, 'data'); view.setUint32(40, bytes, true)
  return file
}

/**
 * Makes an empty scoring sheet from the runner's tables. The first table is the run.
 * A later one only fills in trials that did not run, so nobody can swap a bad result for a better one.
 */
export function toSheet(tables: string[]): Line[] {
  const [run, ...again] = tables.map((t) => readTable(t, GIVEN))
  const lines = new Map(run.map((l) => [idOf(l), l]))
  if (lines.size < run.length) throw new PlanError('The first table has a trial twice.')
  for (const l of again.flat()) {
    const id = idOf(l), first = lines.get(id)
    if (!first) throw new PlanError(`${id} is not in the first table.`)
    if (!first.happened.startsWith(DID_NOT_RUN)) throw new PlanError(`${id} already ran. Its first result stays.`)
    if ((['clip', 'sound', 'starts', 'expected'] as const).some((c) => l[c] !== first[c])) throw new PlanError(`${id} comes from another plan than the first table.`)
    lines.set(id, l)
  }
  return [...lines.values()].filter((l) => l.sound !== SILENCE || l.tested === AI).map((l) => {
    if (l.happened.startsWith(DID_NOT_RUN)) throw new PlanError(`${idOf(l)} did not run. Run a plan with only that line, and give its table too.`)
    const nothing = l.happened === 'Nothing'
    return {
      ...l, right: nothing ? (l.expected === 'nothing' ? 'yes' : 'no') : '', right_alert_at: '',
      false_alarms: nothing ? '0' : '', name: '', already_ringing: '', why: '',
    }
  })
}

/** A spreadsheet may write 4.0 for 4, or Yes for yes. */
const plain = (cell: string) => (/^\d+(\.\d+)?$/.test(cell) ? String(Number(cell)) : cell)
const readSheet = (text: string): Line[] => readTable(text, [...GIVEN, ...JUDGED, 'why']).map((l) => {
  for (const c of GIVEN) l[c] = plain(l[c])
  for (const c of JUDGED) l[c] = plain(l[c].toLowerCase())
  return l
})

/** Puts the sheets of two people together. Where they differ, both answers stay in the cell until a third person decides. */
export function agree(a: string, b: string): { sheet: Line[]; differ: string[] } {
  const mine = readSheet(a), theirs = new Map(readSheet(b).map((l) => [idOf(l), l]))
  if (mine.length !== theirs.size || mine.some((l) => !theirs.has(idOf(l)))) throw new PlanError("The two sheets don't have the same lines.")
  const differ: string[] = []
  const sheet = mine.map((l) => {
    const other = theirs.get(idOf(l))!
    const changed = GIVEN.find((c) => l[c] !== other[c])
    if (changed) throw new PlanError(`${idOf(l)}: "${changed}" is not the same in the two sheets, so they are not from the same run.`)
    const both = { ...l, why: [...new Set([l.why, other.why])].filter(Boolean).join(' / ') }
    const apart = JUDGED.filter((c) => l[c] !== other[c]).map((c) => {
      both[c] = `a: ${l[c] || 'empty'}, b: ${other[c] || 'empty'}`
      return `${c} (${both[c]})`
    })
    if (apart.length) differ.push(`${idOf(l)}: ${apart.join(', ')}`)
    return both
  })
  return { sheet, differ }
}

export interface Score {
  trial: number
  part: string
  clip: string
  sound: string
  expected: string
  tested: string
  happened: string
  msPerLook: number
  right: boolean
  /** Seconds until the right alert, or null without one. */
  response: number | null
  falseAlarms: number
  name: string
  ringing: boolean
  why: string
}

/** Reads a filled-in sheet, and refuses a score that goes against the plan. */
export function readScores(text: string): Score[] {
  const had = new Set<string>()
  return readSheet(text).map((l) => {
    const wrong = (what: string) => new PlanError(`${idOf(l)}: ${what}.`)
    const trial = Number(l.trial), part = PARTS.find(([, from, to]) => Number.isInteger(trial) && trial >= from && trial <= to)
    if (!part) throw new PlanError(`Trial "${l.trial}": the plan has trials 1 to ${PLANNED}.`)
    if (l.tested !== AI && l.tested !== ALARMS) throw wrong(`"tested" must be ${AI} or ${ALARMS}`)
    if (had.has(idOf(l))) throw wrong('it is there twice')
    had.add(idOf(l))
    if (l.right !== 'yes' && l.right !== 'no') throw wrong('"right" must be yes or no')

    const right = l.right === 'yes', quiet = l.expected === 'nothing', starts = Number(l.starts), alerts = fromWords(l.happened)
    if (!alerts.length && l.happened !== 'Nothing') throw wrong(`"happened" can't be read`)
    if (quiet && right !== !alerts.length) throw wrong(`nothing was expected, so it is right only when nothing happened`)

    let response: number | null = null
    if (right && !quiet) {
      const at = Number(l.right_alert_at || NaN)
      if (Number.isNaN(at)) throw wrong('"right_alert_at" must be the second of the right alert')
      if (!alerts.some((a) => a.at === at)) throw wrong(`there was no alert at ${at} s`)
      const seen = /seen from (\d+(?:\.\d+)?)/.exec(l.expected)
      const from = seen ? Number(seen[1]) : starts - EARLY, to = starts + LATE
      // A computer makes 2.3 + 5 a little less than 7.3, so leave room for that.
      if (at < from - 1e-6 || at > to + 1e-6) throw wrong(`the right alert must come between ${toTenth(from)} and ${toTenth(to)} s`)
      response = Math.max(0, at - starts)
    } else if (l.right_alert_at) throw wrong('"right_alert_at" must be empty without a right alert')

    const falseAlarms = Number(l.false_alarms || NaN)
    if (!Number.isInteger(falseAlarms) || falseAlarms > alerts.length) throw wrong(`"false_alarms" must be a whole number from 0 to ${alerts.length}, the number of alerts`)

    const animals = l.tested === AI ? alerts.map((a) => a.message).filter((m) => m.endsWith(' behind') && !/^New (person|people) /.test(m)) : []
    const fits = !animals.length ? [''] : animals.every((m) => m === 'Animal behind') ? ['animal'] : ['right', 'wrong']
    if (!fits.includes(l.name)) throw wrong(`"name" must be ${fits.map((f) => (f ? `"${f}"` : 'empty')).join(' or ')} here`)
    if (right && l.name === 'wrong') throw wrong('a wrong name makes the trial wrong')

    if (!['', 'no', 'yes'].includes(l.already_ringing)) throw wrong('"already_ringing" must be yes or empty')
    const ringing = l.already_ringing === 'yes'
    if (ringing && (right || quiet)) throw wrong('"already_ringing" is only for a trial that is not right and expects something')
    if (ringing && !alerts.some((a) => a.at < starts)) throw wrong(`"already_ringing" needs an alert before ${starts} s`)

    return {
      trial, part: part[0], clip: l.clip, sound: l.sound, expected: l.expected, tested: l.tested, happened: l.happened, msPerLook: Number(l.ms_per_look),
      right, response, falseAlarms, name: l.name, ringing, why: l.why,
    }
  })
}

const toTenth = (n: number) => Math.round(n * 10) / 10
const middle = (all: number[]) => {
  const s = [...all].sort((a, b) => a - b), half = s.length >> 1
  return !s.length ? null : s.length % 2 ? s[half] : (s[half - 1] + s[half]) / 2
}
const sum = (all: Score[]) => all.reduce((n, s) => n + s.falseAlarms, 0)
const rightOf = (all: Score[]) => all.filter((s) => s.right)
const timesOf = (all: Score[]) => all.flatMap((s) => s.response ?? [])
const some = (all: unknown[], of: unknown[]) => `${all.length} of ${of.length}`
const percent = (n: number, of: number) => (of ? ` (${Math.round((n / of) * 100)}%)` : '')
const table = (rows: (string | number)[][]) => [rows[0], rows[0].map(() => '---'), ...rows.slice(1)]
  .map((cells) => `| ${cells.map((c) => String(c).replaceAll('|', '\\|')).join(' | ')} |`).join('\n')

/** The results as the test plan asks for them. `vision` is the second run, without sound. */
export function count(main: Score[], vision?: Score[]): string {
  if (main.some((s) => s.sound === SILENCE)) throw new PlanError('The first sheet is from the run without sound. Give the main run first.')
  const ai = main.filter((s) => s.tested === AI), alarms = main.filter((s) => s.tested === ALARMS)
  for (const [these, others, who] of [[ai, alarms, ALARMS], [alarms, ai, AI]] as const) {
    const alone = these.find((s) => !others.some((o) => o.trial === s.trial))
    if (alone) throw new PlanError(`Trial ${alone.trial} has no line for ${who}.`)
  }

  const quietBad = (all: Score[]) => all.filter((s) => s.expected === 'nothing' && s.falseAlarms)
  const side = (all: Score[]) => {
    const time = middle(timesOf(all))
    return [some(rightOf(all), all), sum(all), time === null ? '-' : `${toTenth(time)} s`]
  }
  const inPart = (all: Score[], part: string) => all.filter((s) => s.part === part)
  const parts = PARTS.map(([name]) => name).filter((p) => inPart(ai, p).length)
  const byPart = table([
    ['Part', 'Our AI: right', 'False alarms', 'Middle response time', 'Simple alarms: right', 'False alarms', 'Middle response time'],
    ...parts.map((p) => [p, ...side(inPart(ai, p)), ...side(inPart(alarms, p))]),
    ['All', ...side(ai), ...side(alarms)].map((c) => `**${c}**`),
  ])

  const quiet = ai.filter((s) => s.expected === 'nothing'), times = timesOf(ai), quick = times.filter((t) => t <= QUICK + 1e-6)
  const named = (name: string) => ai.filter((s) => s.name === name)
  const names = [...named('right'), ...named('wrong')], weak = parts.filter((p) => rightOf(inPart(ai, p)).length * 2 < inPart(ai, p).length)
  const met = (yes: boolean) => (yes ? 'Met' : 'Missed')
  const targets = table([
    ['What', 'Target', 'Result', ''],
    ['Right, all trials', '75% or more', some(rightOf(ai), ai) + percent(rightOf(ai).length, ai.length), met(rightOf(ai).length * 4 >= ai.length * 3)],
    ['Right, in each part', 'Half or more', weak.length ? `Less than half: ${weak.join(', ')}` : parts.length === PARTS.length ? 'All five' : `All ${parts.length} that ran`, met(!weak.length)],
    ['Quiet trials with a false alarm', '1 in 9 at most', some(quietBad(ai), quiet), met(quietBad(ai).length * 9 <= quiet.length)],
    ['Response time', `Half within ${QUICK} seconds`, some(quick, times), met(times.length > 0 && quick.length * 2 >= times.length)],
    ['Names', '9 of 10 right', some(named('right'), names) + percent(named('right').length, names.length), met(names.length > 0 && named('right').length * 10 >= names.length * 9)],
    ['Against the simple alarms', 'More right, and fewer quiet trials with a false alarm', `${rightOf(ai).length} against ${rightOf(alarms).length} right, ${quietBad(ai).length} against ${quietBad(alarms).length}`,
      met(rightOf(ai).length > rightOf(alarms).length && quietBad(ai).length < quietBad(alarms).length)],
  ])

  const gone = Array.from({ length: PLANNED }, (_, i) => i + 1).filter((n) => !ai.some((s) => s.trial === n))
  const both = (which: (s: Score) => boolean) => `${AI} ${ai.filter(which).length}, ${ALARMS} ${alarms.filter(which).length}`
  const twice = alarms.filter((s) => s.trial === 28 || s.trial === 29)
  const used = (what: 'clip' | 'sound') => new Set(ai.map((s) => s[what]).filter(Boolean)).size
  const look = middle(ai.filter((s) => s.clip).map((s) => s.msPerLook))
  const apart = [
    `${ai.length} trials, with ${used('clip')} clips and ${used('sound')} sounds. Some are used more than once.${gone.length ? ` Taken out: ${gone.join(', ')}.` : ''}`,
    ...(ai.length < AT_LEAST ? [`**The plan asks for at least ${AT_LEAST} trials.**`] : []),
    `Calls with only a "Possible call for help": ${both((s) => s.expected === 'strong call' && !s.right && fromWords(s.happened).some((a) => a.message === 'Possible call for help'))}. They are not right.`,
    `Not right because an alarm was already ringing: ${both((s) => s.ringing)}.`,
    ...(twice.length ? [`Trials 28 and 29, where an alarm may still ring for the first person: ${ALARMS} ${some(rightOf(twice), twice)} right, ${twice.filter((s) => s.ringing).length} already ringing.`] : []),
    `Names: ${named('right').length} right, ${named('wrong').length} wrong, ${named('animal').length} only "animal".`,
    ...(look === null ? [] : [`Our AI usually needed ${Math.round(look)} ms for one picture. That is not in the response time.`]),
    'Left and right were not scored.',
  ]

  const mistakes = ai.filter((s) => !s.right || s.falseAlarms)
  const versions = vision && threeVersions(ai, alarms, vision)
  return `${[
    '# Results of the trials',
    'What counts as right is in the [test plan](README.md).',
    '## Each part', byPart,
    '## Targets', targets,
    '## Good to know', apart.map((l) => `- ${l}`).join('\n'),
    ...(versions ? ['## The three versions', `Only the ${vision.length} trials with a clip, so the numbers are not the same as above.`, versions] : []),
    '## Every mistake of our AI', mistakes.length ? table([['Trial', 'Expected', 'What happened', 'Probably because'], ...mistakes.map((s) => [s.trial, s.expected, s.happened, s.why || '?'])]) : 'None.',
  ].join('\n\n')}\n`
}

function threeVersions(ai: Score[], alarms: Score[], vision: Score[]): string {
  if (vision.some((s) => s.sound !== SILENCE)) throw new PlanError(`The second sheet must be from the run without sound, with ${SILENCE} in every line.`)
  const inVision = (s: Score) => vision.some((v) => v.trial === s.trial)
  const odd = [...ai.filter((s) => s.clip && !inVision(s)), ...vision.filter((v) => !ai.some((s) => s.clip === v.clip && s.trial === v.trial))][0]
  if (odd) throw new PlanError(`Trial ${odd.trial} is not in both runs with the same clip.`)
  const line = (name: string, all: Score[]) => [name, some(rightOf(all), all), sum(all)]
  return table([['Version', 'Right', 'False alarms'], line('Simple alarms', alarms.filter(inVision)), line('Our AI, vision only', vision), line('Our AI, vision and sound', ai.filter(inVision))])
}
