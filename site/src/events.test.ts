import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EVENTS, alertOf } from './events.ts'
import { Rules, type Heard, type Seen } from './rules/rules.ts'

const animal = (name?: string, side: Seen['side'] = 0, near = true): Seen[] => [{ kind: 'animal', sure: 0.9, side, near, name }]
const person = (met: Seen['met'], side: Seen['side'] = 0): Seen[] => [{ kind: 'person', sure: 0.9, side, near: true, met }]
const sound = (kind: Heard['kind'], sure: number, side: Heard['side'] = 0): Heard[] => [{ kind, sure, side }]

/** What the AI would report in each story. */
const REPORTS: Record<string, [seen: Seen[] | null, heard: Heard[] | null]> = {
  scream: [person('familiar', -1), sound('distress', 0.9, -1)],
  whistle: [[], sound('distress', 0.9, 1)],
  faint: [[], sound('distress', 0.35, -1)],
  boar: [animal('wild pig'), []],
  far: [animal('wild pig', -1, false), []],
  monkey: [animal('monkey'), []],
  hidden: [animal(undefined, 1), []],
  rustle: [[{ kind: 'animal', sure: 0.3, side: -1, near: true }], sound('rustle', 0.9)],
  passer: [person('new', 1), []],
  laugh: [person('familiar'), sound('other', 0.9)],
  thunder: [[], sound('other', 0.9)],
  bird: [animal('bird'), []],
  blocked: [null, []],
  muffled: [[], null],
}

test('every report has its story', () => assert.deepEqual(EVENTS.map((e) => e.id), Object.keys(REPORTS)))

for (const e of EVENTS) test(`the story "${e.label}" shows what the rules would do`, () => {
  const [seen, heard] = REPORTS[e.id], rules = new Rules()
  assert.deepEqual(rules.decide(seen, heard, 0) ?? rules.decide(seen, heard, 200), alertOf(e))
})
