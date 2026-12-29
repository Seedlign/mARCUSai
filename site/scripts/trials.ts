// The steps of the trials that need no AI. docs/trials.md explains when to use each one.
// It never writes over a file, because a person may have filled it in.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { PlanError, readPlan, toCsv } from '../src/trials/plan.ts'
import { SILENCE, agree, count, readScores, silence, toSheet, visionPlan, type Line } from '../src/trials/score.ts'

const HOW = `npm run trials -- vision <folder with trials.csv>
npm run trials -- sheets <results.csv> [<results of trials that did not run>]
npm run trials -- compare <scores-a.csv> <scores-b.csv>
npm run trials -- count <trials.csv> <scores-agreed.csv> [<scores-agreed.csv of the run without sound>]`

const PLAN = 'trials.csv'
/** Longer than any clip we use. */
const SILENT_SECONDS = 300

/** Excel can also save in the old Windows letters. Read as UTF-8, an ñ would be lost. */
function read(path: string): string {
  const bytes = readFileSync(path)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
function save(path: string, what: string | Uint8Array) {
  writeFileSync(path, what, { flag: 'wx' })
  console.log(`Saved ${path}`)
}
// The first mark tells a spreadsheet that the letters are UTF-8.
const saveTable = (path: string, rows: object[]) => save(path, `\uFEFF${toCsv(rows as Record<string, string | number>[])}`)

function vision(folder: string) {
  const files = new Set(readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')))
  if (!files.has(PLAN)) throw new PlanError(`There is no ${PLAN} in that folder.`)
  const plan = visionPlan(readPlan(read(join(folder, PLAN)), files)), to = `${resolve(folder)}-vision`
  mkdirSync(to)
  for (const clip of new Set(plan.map((t) => t.clip))) {
    mkdirSync(dirname(join(to, clip)), { recursive: true })
    copyFileSync(join(folder, clip), join(to, clip))
  }
  save(join(to, SILENCE), silence(SILENT_SECONDS))
  saveTable(join(to, PLAN), plan)
  console.log(`${plan.length} trials.`)
}

function sheets(...tables: string[]) {
  const sheet = toSheet(tables.map(read)), name = basename(tables[0], '.csv').replace(/^results-/, '')
  for (const person of ['a', 'b']) saveTable(join(dirname(tables[0]), `scores-${name}-${person}.csv`), sheet)
  console.log(`${sheet.length} lines, ${sheet.filter((l) => !l.right).length} of them need a person.`)
}

function compare(a: string, b: string) {
  const { sheet, differ }: { sheet: Line[]; differ: string[] } = agree(read(a), read(b))
  saveTable(a.replace(/(-a)?\.csv$/, '-agreed.csv'), sheet)
  console.log(differ.length ? `They differ in ${differ.length} of ${sheet.length} lines. A third person decides these in the new sheet:\n${differ.join('\n')}` : 'They agree on every line.')
}

function counted(planned: string, main: string, second?: string) {
  const plan = readPlan(read(planned), { has: () => true })
  save(join(dirname(main), 'results.md'), count(plan, readScores(read(main)), second ? readScores(read(second)) : undefined))
}

const [what, ...paths] = process.argv.slice(2)
const doIt = { vision: [vision, 1, 1], sheets: [sheets, 1, 9], compare: [compare, 2, 2], count: [counted, 2, 3] }[what] as [(...p: string[]) => void, number, number] | undefined
try {
  if (!doIt || paths.length < doIt[1] || paths.length > doIt[2]) throw new PlanError(`Use one of these:\n${HOW}`)
  doIt[0](...paths)
} catch (e) {
  const { code, path } = e as { code?: string; path?: string }
  if (e instanceof PlanError) console.error(e.message)
  else if (code === 'EEXIST') console.error(`${path} is already there. Move it away first, so nothing gets lost.`)
  else if (code === 'ENOENT') console.error(`There is no ${path}.`)
  else throw e
  process.exitCode = 1
}
