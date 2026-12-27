import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WAYS, turn, working, type Ways } from './ways.ts'

const all: Ways = { voice: true, vibration: true, screen: true }
const only = (way: keyof Ways): Ways => ({ voice: false, vibration: false, screen: false, [way]: true })

test('each way can be turned off and on again', () => {
  for (const way of WAYS) {
    const off = turn(all, way, true)!
    assert.deepEqual(off, { ...all, [way]: false })
    assert.deepEqual(turn(off, way, true), all)
  }
})

test('the last way stays on', () => {
  for (const way of WAYS) assert.equal(turn(only(way), way, true), null)
})

test('no order of turning things off leaves the hiker with nothing', () => {
  for (const canSpeak of [true, false]) {
    let states = [all]
    for (let step = 0; step < 6; step++) states = states.flatMap((s) => WAYS.map((w) => turn(s, w, canSpeak) ?? s))
    for (const s of states) {
      const now = working(s, canSpeak)
      assert.ok(now.voice || now.vibration || now.screen)
    }
  }
})

test('a voice this device does not have counts as off', () => {
  assert.deepEqual(working(all, false), { ...all, voice: false })
  // Only the screen really works here, so it can't go.
  assert.equal(turn({ voice: true, vibration: false, screen: true }, 'screen', false), null)
})

test('a voice that comes later is still on after something else was turned off', () => {
  const chosen = turn(all, 'vibration', false)!
  assert.deepEqual(working(chosen, false), only('screen'))
  assert.deepEqual(working(chosen, true), { ...all, vibration: false })
})

test('the screen steps in when the only voice disappears', () => {
  assert.deepEqual(working(only('voice'), false), only('screen'))
  assert.deepEqual(working(only('vibration'), false), only('vibration'))
})
