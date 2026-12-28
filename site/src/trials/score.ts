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
const DID_NOT_RUN = 'Did not run', RAN_AGAIN = 'Did not run the first time, so it ran again'

/** The animals a plan can expect. "animal" is one that our model has no name for. */
const ANIMALS = ['bear', 'big cat', 'wild pig', 'monkey', 'wolf or dog', 'deer', 'cattle', 'elephant', 'large lizard', 'animal']
const OTHERS = ['nothing', 'call', 'person', 'second person', 'group', 'something nearby']

/** What the trial runner saved, then what a person fills in. */
const GIVEN = ['trial', 'clip', 'sound', 'starts', 'expected', 'tested', 'happened', 'ms_per_look', 'note'] as const
const JUDGED = ['right', 'right_alert_at', 'false_alarms', 'wrong_names', 'already_ringing'] as const
export type Line = Record<(typeof GIVEN)[number] | (typeof JUDGED)[number] | 'why', string>

const idOf = (l: { trial: string; tested: string }) => `Trial ${l.trial}, ${l.tested}`

/** The plan for the run without sound: only trials with a clip, and silence instead of their sound. */
export function visionPlan(trials: Trial[]): Trial[] {
  const open = trials.find((t) => t.expected.includes('?'))
  if (open) throw new PlanError(`Trial ${open.trial}: there is still a "?" under "expected".`)
  const odd = trials.find((t) => !readExpected(t.expected))
  if (odd) throw new PlanError(`Trial ${odd.trial}: "expected" is not in the words of the test plan.`)
  const plan = trials.filter((t) => t.clip).map((t) => ({ ...t, sound: SILENCE }))
  if (!plan.length) throw new PlanError('The plan has no trial with a clip.')
  return plan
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
    lines.set(id, { ...l, note: [l.note, RAN_AGAIN].filter(Boolean).join('. ') })
  }
  return [...lines.values()].filter((l) => l.sound !== SILENCE || l.tested === AI).map((l) => {
    if (l.happened.startsWith(DID_NOT_RUN)) throw new PlanError(`${idOf(l)} did not run. Run a plan with only that line, and give its table too.`)
    const nothing = l.happened === 'Nothing'
    return {
      ...l, right: nothing ? (l.expected === 'nothing' ? 'yes' : 'no') : '', right_alert_at: '',
      false_alarms: nothing ? '0' : '', wrong_names: '', already_ringing: '', why: '',
    }
  })
}

/** A spreadsheet may write 4.0 for 4, or Yes for yes. */
const plain = (cell: string) => (/^\d+(\.\d+)?$/.test(cell) ? String(Number(cell)) : cell)
const readSheet = (text: string): Line[] => readTable(text, [...GIVEN, ...JUDGED, 'why']).map((l) => {
  for (const c of GIVEN) l[c] = plain(l[c])
  for (const c of JUDGED) l[c] = plain(l[c].toLowerCase())
  if (l.already_ringing === 'no') l.already_ringing = ''
  return l
})

/** Puts the sheets of two people together. Where they differ, both answers stay in the cell until a third person decides. */
export function agree(a: string, b: string): { sheet: Line[]; differ: string[] } {
  // A slip goes back to the person who made it, before a third person sees it.
  for (const [name, text] of [['a', a], ['b', b]]) {
    try {
      readScores(text)
    } catch (e) {
      throw e instanceof PlanError ? new PlanError(`Sheet ${name}\n${e.message}`) : e
    }
  }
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

/** What the plan expects, read from its own words: "strong wild pig; seen from 1.5". */
function readExpected(words: string) {
  const [, level, what = '', seen] = /^(?:one )?(strong|gentle) ([a-z ]+)(?:; seen from (\d+(?:\.\d+)?))?$/.exec(words) ?? (words === 'nothing' ? ['', '', 'nothing'] : [])
  if (!OTHERS.includes(what) && !ANIMALS.includes(what)) return null
  return { level, what, seen: seen === undefined ? null : Number(seen), animal: ANIMALS.includes(what) }
}
type Alert = ReturnType<typeof fromWords>[number]
const isAnimal = ({ message }: Alert) => message.endsWith(' behind') && !/^New (person|people) /.test(message)

/** The alerts that count as right by the plan's own table, whenever they came. */
function fitting(expected: NonNullable<ReturnType<typeof readExpected>>, tested: string, alerts: Alert[]): Alert[] {
  const { what, level } = expected, says = (...messages: string[]) => alerts.filter((a) => messages.includes(a.message.toLowerCase()))
  if (what === 'nothing') return []
  if (what === 'call') return says('call for help')
  if (tested === ALARMS) return says('animal behind')
  if (what === 'person') return says('new person behind', 'new people behind').length === 1 ? says('new person behind') : []
  if (what === 'second person') return says('new person behind')
  if (what === 'group') return says('new person behind', 'new people behind')
  if (what === 'something nearby') return alerts.filter((a) => a.message === 'Something nearby' || isAnimal(a))
  if (level === 'gentle' && alerts.some((a) => isAnimal(a) && a.level === 'strong')) return []
  return says(`${what} behind`, 'animal behind').filter((a) => a.level === level)
}
/** Here the words are not enough. A person has to look: was it the second person, that hidden animal, or one notice too many? */
const NEEDS_EYES = ['second person', 'group', 'something nearby']

export interface Score {
  trial: number
  part: string
  clip: string
  sound: string
  starts: number
  expected: string
  tested: string
  happened: string
  note: string
  msPerLook: number
  right: boolean
  /** Seconds until the right alert, or null without one. */
  response: number | null
  falseAlarms: number
  /** Different animal names it gave, and how many of those were wrong. */
  names: number
  wrongNames: number
  /** It told about an animal, but never with a name. */
  onlyAnimal: boolean
  ringing: boolean
  why: string
}

/** Reads a filled-in sheet, and refuses every score that goes against the plan. */
export function readScores(text: string): Score[] {
  const had = new Set<string>(), slips: string[] = []
  const scores = readSheet(text).flatMap((l) => {
    try {
      if (had.has(idOf(l))) throw new PlanError('it is there twice')
      had.add(idOf(l))
      return [readScore(l)]
    } catch (e) {
      if (!(e instanceof PlanError)) throw e
      slips.push(`${idOf(l)}: ${e.message}.`)
      return []
    }
  })
  if (slips.length) throw new PlanError(slips.join('\n'))
  return scores
}

function readScore(l: Line): Score {
  const wrong = (what: string) => new PlanError(what)
  const trial = Number(l.trial), part = PARTS.find(([, from, to]) => Number.isInteger(trial) && trial >= from && trial <= to)
  if (!part) throw wrong(`"${l.trial}" is not a trial, the plan has 1 to ${PLANNED}`)
  if (l.tested !== AI && l.tested !== ALARMS) throw wrong(`"tested" must be ${AI} or ${ALARMS}`)
  const expected = readExpected(l.expected), starts = Number(l.starts), alerts = fromWords(l.happened)
  if (!expected) throw wrong(`"expected" is not in the words of the plan`)
  if (!alerts.length && l.happened !== 'Nothing') throw wrong(`"happened" can't be read`)
  if (l.right !== 'yes' && l.right !== 'no') throw wrong('"right" must be yes or no')
  const right = l.right === 'yes', quiet = expected.what === 'nothing'
  if (quiet && right !== !alerts.length) throw wrong('nothing was expected, so it is right only when nothing happened')

  /** A whole number that a person counted. */
  const counted = (column: 'false_alarms' | 'wrong_names', least: number, most: number) => {
    const n = Number(l[column] || NaN)
    if (!Number.isInteger(n) || n < least || n > most) throw wrong(`"${column}" must be a whole number from ${least} to ${most}`)
    return n
  }

  const animals = l.tested === AI ? alerts.filter(isAnimal) : []
  const names = [...new Set(animals.map((a) => a.message.toLowerCase()))].filter((m) => m !== 'animal behind')
  if (!names.length && l.wrong_names) throw wrong('"wrong_names" must be empty, because our AI gave no name')
  const wrongNames = names.length ? counted('wrong_names', 0, names.length) : 0
  // The plan already says which animal it is, or that there is none.
  const known = expected.animal || quiet, isThis = (message: string) => message === `${expected.what} behind`
  const notThis = names.filter((m) => !isThis(m)).length
  if (names.length && known && wrongNames !== notThis) throw wrong(`"wrong_names" must be ${notThis}`)

  const from = expected.seen ?? starts - EARLY, to = starts + LATE
  // A computer makes 2.3 + 5 a little less than 7.3, so leave room for that.
  const good = fitting(expected, l.tested, alerts).filter((a) => a.at >= from - 1e-6 && a.at <= to + 1e-6)
  const byWords = l.tested === ALARMS || !NEEDS_EYES.includes(expected.what)
  let response: number | null = null
  if (right && !quiet) {
    if (wrongNames) throw wrong('a wrong name makes the trial wrong')
    const at = Number(l.right_alert_at || NaN)
    if (Number.isNaN(at)) throw wrong('"right_alert_at" must be the second of the right alert')
    if (!good.some((a) => a.at === at)) throw wrong(`there was no right alert at ${at} s. It must say what the plan expects, and come between ${toTenth(from)} and ${toTenth(to)} s`)
    if (byWords && at !== good[0].at) throw wrong(`the first right alert came at ${good[0].at} s`)
    response = Math.max(0, at - starts)
  } else {
    if (l.right_alert_at) throw wrong('"right_alert_at" must be empty without a right alert')
    if (byWords && good.length && !wrongNames) throw wrong(`by the plan it is right, with the alert at ${good[0].at} s`)
  }
  // A wrong name is the wrong kind, and one person gets one notice. Those are always false alarms.
  const misnamed = known ? animals.filter((a) => names.includes(a.message.toLowerCase()) && !isThis(a.message.toLowerCase())).length : wrongNames
  const again = expected.what === 'person' ? Math.max(0, alerts.filter((a) => /^New (person|people) /.test(a.message)).length - 1) : 0
  const falseAlarms = counted('false_alarms', misnamed + again, alerts.length - (byWords ? good.length : Number(right)))

  if (!['', 'yes'].includes(l.already_ringing)) throw wrong('"already_ringing" must be yes or empty')
  const ringing = l.already_ringing === 'yes'
  if (ringing && (right || quiet)) throw wrong('"already_ringing" is only for a trial that is not right and expects something')
  if (ringing && !alerts.some((a) => a.at < starts)) throw wrong(`"already_ringing" needs an alert before ${starts} s`)

  return {
    trial, part: part[0], clip: l.clip, sound: l.sound, starts, expected: l.expected, tested: l.tested, happened: l.happened, note: l.note, msPerLook: Number(l.ms_per_look),
    right, response, falseAlarms, names: names.length, wrongNames, onlyAnimal: animals.length > 0 && !names.length, ringing, why: l.why,
  }
}

/** Every trial of the plan must be there, unchanged. So a lost line never looks like a trial that was taken out. */
function follows(plan: Trial[], scores: Score[], tested: string[]) {
  const extra = scores.find((s) => !plan.some((t) => Number(t.trial) === s.trial))
  if (extra) throw new PlanError(`Trial ${extra.trial} is not in the plan.`)
  for (const t of plan) for (const who of tested) {
    const s = scores.find((s) => s.trial === Number(t.trial) && s.tested === who)
    if (!s) throw new PlanError(`Trial ${t.trial}, ${who} is not in the sheet.`)
    const changed = (['clip', 'sound', 'starts', 'expected'] as const).find((c) => s[c] !== t[c])
    if (changed) throw new PlanError(`Trial ${t.trial}, ${who}: "${changed}" is not the same as in the plan.`)
  }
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
  .map((cells) => `| ${cells.map((c) => String(c).replace(/\s+/g, ' ').replaceAll('|', '\\|')).join(' | ')} |`).join('\n')

/** The results as the test plan asks for them. `vision` is the second run, without sound. */
export function count(plan: Trial[], main: Score[], vision?: Score[]): string {
  if (main.some((s) => s.sound === SILENCE)) throw new PlanError('The first sheet is from the run without sound. Give the main run first.')
  follows(plan, main, [AI, ALARMS])
  const ai = main.filter((s) => s.tested === AI), alarms = main.filter((s) => s.tested === ALARMS)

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
  const names = ai.reduce((n, s) => n + s.names, 0), rightNames = names - ai.reduce((n, s) => n + s.wrongNames, 0)
  const weak = parts.filter((p) => rightOf(inPart(ai, p)).length * 2 < inPart(ai, p).length)
  const met = (yes: boolean) => (yes ? 'Met' : 'Missed')
  const targets = table([
    ['What', 'Target', 'Result', ''],
    ['Right, all trials', '75% or more', some(rightOf(ai), ai) + percent(rightOf(ai).length, ai.length), met(rightOf(ai).length * 4 >= ai.length * 3)],
    ['Right, in each part', 'Half or more', weak.length ? `Less than half: ${weak.join(', ')}` : parts.length === PARTS.length ? 'All five' : `All ${parts.length} that ran`, met(!weak.length)],
    ['Quiet trials with a false alarm', '1 in 9 at most', some(quietBad(ai), quiet), met(quietBad(ai).length * 9 <= quiet.length)],
    ['Response time', `Half within ${QUICK} seconds`, some(quick, times), met(times.length > 0 && quick.length * 2 >= times.length)],
    ['Names', '9 of 10 right', `${rightNames} of ${names}${percent(rightNames, names)}`, met(names > 0 && rightNames * 10 >= names * 9)],
    ['Against the simple alarms', 'More right, and fewer quiet trials with a false alarm', `${rightOf(ai).length} against ${rightOf(alarms).length} right, ${quietBad(ai).length} against ${quietBad(alarms).length}`,
      met(rightOf(ai).length > rightOf(alarms).length && quietBad(ai).length < quietBad(alarms).length)],
  ])

  const gone = Array.from({ length: PLANNED }, (_, i) => i + 1).filter((n) => !ai.some((s) => s.trial === n))
  const both = (which: (s: Score) => boolean) => `${AI} ${ai.filter(which).length}, ${ALARMS} ${alarms.filter(which).length}`
  const real = (s: Score) => s.expected === 'nothing' && !s.right && !s.falseAlarms
  const twice = alarms.filter((s) => s.trial === 28 || s.trial === 29)
  const used = (what: 'clip' | 'sound') => new Set(ai.map((s) => s[what]).filter(Boolean)).size
  const look = middle(ai.filter((s) => s.clip).map((s) => s.msPerLook))
  const apart = [
    `${ai.length} trials, with ${used('clip')} clips and ${used('sound')} sounds. Some are used more than once.${gone.length ? ` Taken out before the first run: ${gone.join(', ')}.` : ''}`,
    ...(ai.length < AT_LEAST ? [`**The plan asks for at least ${AT_LEAST} trials.**`] : []),
    `Calls with only a "Possible call for help": ${both((s) => s.expected === 'strong call' && s.happened.includes(': Possible call for help.') && !s.happened.includes(': Call for help.'))}. They are not right.`,
    `Not right because an alarm was already ringing: ${both((s) => s.ringing)}.`,
    ...(twice.length ? [`Trials 28 and 29, where an alarm may still ring for the first person: ${ALARMS} ${some(rightOf(twice), twice)} right, ${twice.filter((s) => s.ringing).length} already ringing.`] : []),
    `Names it gave: ${rightNames} right, ${names - rightNames} wrong. In ${ai.filter((s) => s.onlyAnimal).length} trials it only said "animal".`,
    ...(main.some(real) ? [`Quiet trials with an alert that was for something real, so not counted as false: ${both(real)}.`] : []),
    ...(look === null ? [] : [`Our AI usually needed ${Math.round(look)} ms for one picture. That is not in the response time.`]),
    'Left and right were not scored.',
    ...notesOf(ai),
    ...notesOf(vision ?? []).filter((n) => n.startsWith(RAN_AGAIN)).map((n) => `Run without sound: ${n}`),
  ]

  const mistakes = ai.filter((s) => !s.right || s.falseAlarms)
  const versions = vision && threeVersions(plan, ai, alarms, vision)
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

/** What the runner wanted to say, and for which trials. */
function notesOf(ai: Score[]): string[] {
  const notes = new Map<string, number[]>()
  for (const s of ai) for (const n of s.note.split('. ').filter(Boolean)) notes.set(n, [...(notes.get(n) ?? []), s.trial])
  return [...notes].map(([n, trials]) => `${n}: ${trials.length === ai.length ? `all ${ai.length} trials` : trials.join(', ')}`)
}

function threeVersions(plan: Trial[], ai: Score[], alarms: Score[], vision: Score[]): string {
  if (vision.some((s) => s.sound !== SILENCE)) throw new PlanError(`The second sheet must be from the run without sound, with ${SILENCE} in every line.`)
  follows(visionPlan(plan), vision, [AI])
  const line = (name: string, all: Score[]) => [name, some(rightOf(all), all), sum(all)], withClip = (s: Score) => s.clip
  return table([['Version', 'Right', 'False alarms'], line('Simple alarms', alarms.filter(withClip)), line('Our AI, vision only', vision), line('Our AI, vision and sound', ai.filter(withClip))])
}
