import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Alert } from '../alert.ts'
import { Rules, type Heard, type Seen } from '../rules/rules.ts'
import { lineFor } from './line.ts'

// The alerts come from the rules themselves, so a new wording there can't break this silently.
const line = (alert: Alert | null) => lineFor(alert!, 'words')
const heard = (sure: number): Heard[] => [{ kind: 'distress', sure }]
const animal = (more: Partial<Seen> = {}): Seen => ({ kind: 'animal', sure: 0.9, side: 0, near: false, ...more })
const seen = (s: Seen) => {
  const rules = new Rules()
  rules.decide([s], [], 0)
  return rules.decide([s], [], 200)
}
const call = new Rules().decide([], heard(0.9), 0), maybe = new Rules().decide([], heard(0.4), 0)
const rustling = new Rules().decide([animal({ sure: 0.3 })], [{ kind: 'rustle', sure: 0.9 }], 0)

test('a possible call and a sure one are about the same', () => {
  assert.notEqual(call!.message, maybe!.message)
  assert.equal(line(call).about, line(maybe).about)
  assert.deepEqual([line(call).urgent, line(maybe).urgent], [true, false])
})

test('an animal with a name stands in for the ones without', () => {
  const { instead, about } = line(seen(animal({ name: 'bear' })))
  assert.ok(instead.includes(line(seen(animal())).about) && instead.includes(line(rustling).about))
  assert.notEqual(about, line(seen(animal({ name: 'monkey' }))).about)
  const person = new Rules().decide([{ ...animal(), kind: 'person', met: 'new' }], [], 0)
  for (const other of [call, maybe, person]) assert.deepEqual(line(other).instead, [])
})

test('only what does not work stays true for long', () => {
  for (const [camera, microphone] of [[null, []], [[], null], [null, null]] as const) {
    assert.equal(line(new Rules().decide(camera as null, microphone as null, 0)).lasting, true)
  }
  // Nobody knows where a call came from either, but it does get old.
  assert.equal(call!.unplaced, true)
  for (const a of [call, maybe, rustling, seen(animal({ near: true }))]) assert.equal(line(a).lasting, false)
})
