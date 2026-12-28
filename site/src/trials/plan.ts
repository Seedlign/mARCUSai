/** One line of the test plan. */
export interface Trial {
  trial: string
  /** Names of files in the chosen folder. '' is none, but never both. */
  clip: string
  sound: string
  /** When the thing to notice starts, in seconds. */
  starts: number
  /** In the test plan's own words. */
  expected: string
}

/** A mistake in the plan, in words the team can act on. */
export class PlanError extends Error {}

const NEEDED = ['trial', 'expected'], OPTIONAL = ['clip', 'sound', 'starts']

/** Splits a comma-separated table into lines of cells. A cell in quotes can hold commas, new lines and doubled quotes. */
function toLines(text: string, what: string): string[][] {
  const lines: string[][] = [[]]
  // One cell and what ends it. Each match starts where the last one stopped, so nothing is skipped.
  const next = /(?:[ \t]*"((?:[^"]|"")*)"[ \t]*|(?![ \t]*")([^,\r\n]*))(,|\r?\n|$)/y
  const table = text.replace(/^\uFEFF/, '')
  for (;;) {
    const found = next.exec(table)
    if (!found) throw new PlanError(`Line ${lines.length} of ${what}: a quote (") opens or closes in the wrong place.`)
    const [, quoted, plain, end] = found
    lines.at(-1)!.push((quoted?.replaceAll('""', '"') ?? plain ?? '').trim())
    if (end === '') return lines
    if (end !== ',') lines.push([])
  }
}

/** Reads the plan and checks all of it, so a mistake shows before a long run, not in the middle. */
export function readPlan(text: string, files: { has(name: string): boolean }): Trial[] {
  const [head, ...lines] = toLines(text, 'the plan')
  const columns = head.map((c) => c.toLowerCase())
  for (const c of NEEDED) if (!columns.includes(c)) throw new PlanError(`The plan has no column called "${c}".`)
  const strange = columns.find((c) => c && ![...NEEDED, ...OPTIONAL].includes(c))
  if (strange) throw new PlanError(`The plan has a column called "${strange}". It can have: ${[...NEEDED, ...OPTIONAL].join(', ')}.`)

  const trials: Trial[] = []
  lines.forEach((cells, i) => {
    if (!cells.some(Boolean)) return
    const wrong = (what: string) => new PlanError(`Line ${i + 2} of the plan: ${what}.`)
    if (cells.slice(columns.length).some(Boolean)) throw wrong('it has more cells than there are columns. Put quotes around text with a comma')
    const cell = (name: string) => cells[columns.indexOf(name)] ?? ''
    const [trial, clip, sound, expected, starts] = [cell('trial'), cell('clip'), cell('sound'), cell('expected'), Number(cell('starts'))]
    if (!trial) throw wrong('it has no trial number')
    if (trials.some((t) => t.trial === trial)) throw wrong(`trial "${trial}" is there twice`)
    if (!expected) throw wrong('it does not say what is expected')
    if (!clip && !sound) throw wrong('it needs a clip or a sound')
    for (const name of [clip, sound]) if (name && !files.has(name)) throw wrong(`"${name}" is not in the folder`)
    if (!(starts >= 0 && Number.isFinite(starts))) throw wrong('"starts" must be a number of seconds')
    trials.push({ trial, clip, sound, starts, expected })
  })
  if (!trials.length) throw new PlanError('The plan has no trials.')
  return trials
}

/** Reads a table that `toCsv` or a spreadsheet saved. It must have these columns, and gives only those. */
export function readTable<C extends string>(text: string, needed: readonly C[]): Record<C, string>[] {
  const [head, ...lines] = toLines(text, 'the table')
  const missing = needed.find((c) => !head.includes(c))
  if (missing) throw new PlanError(`The table has no column called "${missing}".`)
  const long = lines.findIndex((cells) => cells.slice(head.length).some(Boolean))
  if (long >= 0) throw new PlanError(`Line ${long + 2} of the table: it has more cells than there are columns. Put quotes around text with a comma.`)
  const places = needed.map((c) => [c, head.indexOf(c)] as const)
  return lines.filter((cells) => cells.some(Boolean))
    .map((cells) => Object.fromEntries(places.map(([c, i]) => [c, cells[i] ?? ''])) as Record<C, string>)
}

export function toCsv(rows: Record<string, string | number>[]): string {
  const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))
  return [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))].map((line) => `${line.map(cell).join(',')}\r\n`).join('')
}
