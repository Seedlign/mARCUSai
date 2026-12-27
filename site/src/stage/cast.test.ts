import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Cast } from './cast.ts'

const seen = (kind: 'animal' | 'person', x: number, h: number, sure = 0.9) => ({ kind, sure, box: { x: x - 0.05, y: 0.9 - h, w: 0.1, h } })
const on = (cast: Cast) => cast.parts.filter((p) => p.on)
const settle = (cast: Cast) => { for (let i = 0; i < 300; i++) cast.glide(1 / 60) }

test('starts empty', () => assert.equal(on(new Cast()).length, 0))

test('a bigger box stands closer behind the hiker', () => {
  const cast = new Cast()
  cast.see([seen('person', 0.5, 0.7), seen('person', 0.5, 0.2)], 0)
  const [close, far] = on(cast)
  assert.ok(close.z > 0 && close.z < far.z)
})

test('the left of the picture is the hiker\'s right', () => {
  const cast = new Cast()
  cast.see([seen('animal', 0.1, 0.5)], 0)
  assert.ok(on(cast)[0].x > 0)
})

test('weak guesses do not appear', () => {
  const cast = new Cast()
  cast.see([seen('animal', 0.5, 0.5, 0.34)], 0)
  assert.equal(on(cast).length, 0)
})

test('two people keep their bodies when the finder lists them the other way round', () => {
  const cast = new Cast()
  cast.see([seen('person', 0.2, 0.5), seen('person', 0.8, 0.5)], 0)
  const before = on(cast).map((p) => Math.sign(p.x))
  cast.see([seen('person', 0.78, 0.5), seen('person', 0.22, 0.5)], 0)
  settle(cast)
  assert.deepEqual(on(cast).map((p) => Math.sign(p.x)), before)
})

test('someone who is missed for a moment does not vanish, after a second they do', () => {
  const cast = new Cast()
  cast.see([seen('person', 0.5, 0.5)], 0)
  cast.see([], 999)
  assert.equal(on(cast).length, 1)
  cast.see([], 1000)
  assert.equal(on(cast).length, 0)
})

test('someone who appears on the other side is a new body, not one that slides across', () => {
  const cast = new Cast()
  cast.see([seen('person', 0.1, 0.3)], 0)
  const right = on(cast)[0]
  cast.see([seen('person', 0.9, 0.3)], 200)
  assert.ok(right.x > 0, 'the first one stays where they were')
  assert.ok(on(cast).some((p) => p !== right && p.x < 0))
  cast.see([seen('person', 0.9, 0.3)], 1000)
  assert.deepEqual(on(cast).map((p) => Math.sign(p.x)), [-1])
})

test('someone who walks stays the same body', () => {
  const cast = new Cast()
  for (let i = 0; i <= 8; i++) cast.see([seen('person', 0.1 + i / 10, 0.3)], i * 200)
  assert.equal(on(cast).length, 1)
})

test('a crowd shows the closest few, and an animal is never pushed out by people', () => {
  const cast = new Cast()
  const crowd = Array.from({ length: 12 }, (_, i) => seen('person', 0.05 + i * 0.08, 0.2 + i * 0.03))
  cast.see([...crowd, seen('animal', 0.5, 0.15)], 0)
  assert.equal(on(cast).filter((p) => p.kind === 'person').length, 4)
  assert.equal(on(cast).filter((p) => p.kind === 'animal').length, 1)
})

test('a body carries the name of the animal it stands for, and drops it when the name goes', () => {
  const cast = new Cast()
  cast.see([{ ...seen('animal', 0.5, 0.5), named: { group: 'monkey', sure: 0.8 } }], 0)
  assert.equal(on(cast)[0].group, 'monkey')
  cast.see([seen('animal', 0.5, 0.5)], 0)
  assert.equal(on(cast)[0].group, undefined)
})

test('clear empties the scene at once', () => {
  const cast = new Cast()
  cast.see([seen('person', 0.5, 0.5)], 0)
  cast.clear()
  assert.equal(on(cast).length, 0)
})
