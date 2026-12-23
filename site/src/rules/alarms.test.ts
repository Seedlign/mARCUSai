import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loudness, motion } from './alarms.ts'
import { Rules } from './rules.ts'

/** A steady tone. Loudest is 1. */
const tone = (loud: number) => Float32Array.from({ length: 1600 }, (_, i) => loud * Math.sin(i / 5))
const WIDTH = 40, HEIGHT = 30
/** A grey picture with a white block in it. */
const picture = (x = 0, y = 0, w = 0, h = 0) =>
  Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => (i % WIDTH >= x && i % WIDTH < x + w && Math.floor(i / WIDTH) >= y && Math.floor(i / WIDTH) < y + h ? 255 : 100))

test('the loudness alarm hears anything loud, and nothing quiet', () => {
  assert.deepEqual(loudness([tone(0.8)]), [{ kind: 'distress', sure: 1 }])
  assert.deepEqual(loudness([tone(0.01)]), [])
  assert.deepEqual(loudness([new Float32Array(1600)]), [])
  assert.deepEqual(loudness([new Float32Array()]), [])
})

test('it gives a side only for two channels', () => {
  assert.equal(loudness([tone(0.8), tone(0.2)])[0].side, -1)
  assert.equal(loudness([tone(0.2), tone(0.8)])[0].side, 1)
  assert.equal(loudness([tone(0.8), tone(0.75)])[0].side, 0)
  assert.equal(loudness([new Float32Array(1600), tone(0.8)])[0].side, 1)
  assert.equal('side' in loudness([tone(0.8)])[0], false)
})

test('the motion alarm sees what changed, and nothing in a still picture', () => {
  assert.deepEqual(motion(picture(), picture(), WIDTH), [])
  assert.deepEqual(motion(picture(), picture(5, 5, 1, 1), WIDTH), [], 'one leaf')
  assert.deepEqual(motion(picture(), picture(17, 10, 6, 6), WIDTH), [{ kind: 'animal', sure: 1, side: 0, near: false }])
  assert.equal(motion(picture(), picture(10, 0, 20, 30), WIDTH)[0].near, true)
})

test('the camera looks backwards, so the left of the picture is on the right', () => {
  assert.equal(motion(picture(), picture(0, 10, 6, 6), WIDTH)[0].side, 1)
  assert.equal(motion(picture(), picture(34, 10, 6, 6), WIDTH)[0].side, -1)
})

test('two pictures of different sizes are a mistake', () => {
  assert.throws(() => motion(picture(), new Uint8Array(10), WIDTH))
})

test('both alarms feed the same rules as the AI', () => {
  const decide = (seen: ReturnType<typeof motion>, heard: ReturnType<typeof loudness>) => new Rules().decide(seen, heard, 0)
  assert.equal(decide([], loudness([tone(0.8)]))?.message, 'Call for help')
  const rules = new Rules()
  rules.decide(motion(picture(), picture(10, 0, 20, 30), WIDTH), [], 0)
  const alert = rules.decide(motion(picture(10, 0, 20, 30), picture(), WIDTH), [], 200)
  assert.deepEqual([alert?.level, alert?.message], ['strong', 'Animal behind'])
})
