import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Seen } from '../rules/rules.ts'
import { decideAll, fromWords, inWords, waited } from './run.ts'

const bear: Seen = { kind: 'animal', sure: 0.9, side: -1, near: false, name: 'bear' }
const step = (at: number, seen: Seen[] = []) => ({ at, seen, heard: [] })

test('gives every alert with its time in the clip', () => {
  const given = decideAll([step(0), step(200, [bear]), step(400, [bear]), step(600, [bear]), step(800, [{ ...bear, near: true }])])
  assert.deepEqual(given.map((g) => [g.at, g.alert.level, g.alert.message]), [[400, 'gentle', 'Bear behind'], [800, 'strong', 'Bear behind']])
})

test('one trial never changes the next', () => {
  const steps = [step(0, [bear]), step(200, [bear])]
  assert.deepEqual(decideAll(steps), decideAll(steps))
  assert.equal(decideAll(steps).length, 1)
})

test('writes what the hiker got, or that they got nothing', () => {
  assert.equal(inWords(decideAll([step(0), step(200, [bear]), step(400, [bear]), step(800, [{ ...bear, side: 0, near: true }])])),
    '0.4 s gentle, left: Bear behind. Left, far | 0.8 s strong, both sides: Bear behind. Close')
  assert.equal(inWords([]), 'Nothing')
})

test('what was written can be read back', () => {
  const given = decideAll([step(0), step(200, [bear]), step(400, [bear]), step(800, [{ ...bear, side: 0, near: true }]), { at: 4000, seen: null, heard: [{ kind: 'call', sure: 0.9 }] } as never])
  assert.ok(given.length >= 3)
  assert.deepEqual(fromWords(inWords(given)), given.map((g) => ({ at: g.at / 1000, level: g.alert.level, message: g.alert.message })))
  assert.deepEqual(fromWords('Nothing'), [])
})

test('the wait is from when the thing starts to the first alert after that', () => {
  const alert = { level: 'gentle', side: 0, message: '', detail: '' } as const
  assert.equal(waited([{ at: 200, alert }, { at: 2600, alert }], 2), 0.6)
  assert.equal(waited([{ at: 2000, alert }], 2), 0)
  assert.equal(waited([{ at: 200, alert }], 2), null)
  assert.equal(waited([], 0), null)
  assert.equal(waited([{ at: 32200, alert }], 32.2), 0, 'for a computer, 32.2 * 1000 is a little more than 32200')
})
