import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fit, fitAround, toSightings } from './boxes.ts'

// Rows are x1, y1, x2, y2, how sure, class (0 animal, 1 person, 2 vehicle), in the model's 640 px square.
const rows = (...r: number[][]) => Float32Array.from(r.flat())

test('a wide video fills the width and gets bars above and below', () => {
  assert.deepEqual(fit(1920, 1080), { x: 0, y: 140, w: 640, h: 360 })
})

test('a tall video fills the height and gets bars left and right', () => {
  assert.deepEqual(fit(1080, 1920), { x: 140, y: 0, w: 360, h: 640 })
})

test('boxes come back as fractions of the video, without the bars', () => {
  const [s] = toSightings(rows([160, 230, 480, 410, 0.5, 0]), fit(1920, 1080))
  assert.deepEqual(s, { kind: 'animal', sure: 0.5, box: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 } })
})

test('to look at one spot again, it sits in the middle and its longest side fills this part of the square', () => {
  // Someone as high as the picture, right of the middle. 1080 pixels become 160 or 320.
  const spot = { x: 0.5, y: 0, w: 0.25, h: 1 }
  assert.deepEqual(fitAround(spot, 1920, 1080, 1 / 4), { x: 142, y: 240, w: 284, h: 160 })
  assert.deepEqual(fitAround(spot, 1920, 1080, 1 / 2), { x: -36, y: 160, w: 569, h: 320 })
})

test('boxes from another look are fractions of the video too, also when part of it is outside the square', () => {
  const spot = { x: 0, y: 0.5, w: 0.05, h: 0.4 }, place = fitAround(spot, 1000, 1000, 1 / 4) // 400 pixels become 160, so the video is 400 wide.
  assert.deepEqual(place, { x: 310, y: 40, w: 400, h: 400 })
  assert.deepEqual(toSightings(rows([310, 240, 330, 400, 0.5, 0]), place)[0].box, { x: 0, y: 0.5, w: 0.05, h: 0.4 })
})

test('people and animals are kept, vehicles are not', () => {
  const found = toSightings(rows([0, 0, 64, 64, 0.5, 1], [0, 0, 64, 64, 0.5, 2], [0, 0, 64, 64, 0.5, 0]), fit(640, 640))
  assert.deepEqual(found.map((s) => s.kind), ['person', 'animal'])
})

test('guesses under the cut-off are dropped', () => {
  assert.equal(toSightings(rows([0, 0, 64, 64, 0.19, 0]), fit(640, 640)).length, 0)
})

test('a weak guess is kept for an animal, but not for a person', () => {
  // A weak animal counts when something rustles. A weak person changes no alert and is often just a thing.
  const found = toSightings(rows([0, 0, 64, 64, 0.49, 1], [0, 0, 64, 64, 0.5, 1], [0, 0, 64, 64, 0.2001, 0]), fit(640, 640))
  assert.deepEqual(found.map((s) => s.kind), ['person', 'animal'])
})

test('another look keeps a weak person too', () => {
  assert.equal(toSightings(rows([0, 0, 64, 64, 0.19, 1], [0, 0, 64, 64, 0.2001, 1]), fit(640, 640), 0.2).length, 1)
})

test('a "person" that is really the grey bar is dropped', () => {
  // Boxes from a real tall clip of an empty path. Their scores were lower. They are raised here, so that only the grey bar rule can drop them.
  assert.equal(toSightings(rows([0, 0, 140, 640, 0.9, 1], [501, 0, 639, 639, 0.6, 1]), fit(1080, 1920)).length, 0)
})

test('a box that spills into the bar is cut at the edge of the video', () => {
  const [s] = toSightings(rows([120, 0, 320, 320, 0.5, 1]), fit(1080, 1920))
  assert.deepEqual(s.box, { x: 0, y: 0, w: 0.5, h: 0.5 })
})

test('nothing found gives an empty list', () => {
  assert.deepEqual(toSightings(rows(), fit(1920, 1080)), [])
})
