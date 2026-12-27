import assert from 'node:assert/strict'
import { test } from 'node:test'
import { placeOf } from './place.ts'

const box = (x: number, h: number, w = 0.1) => ({ x: x - w / 2, y: 0.9 - h, w, h })

test('the camera looks backwards, so the left of the picture is the hiker\'s right', () => {
  assert.equal(placeOf(box(0.15, 0.3)).side, 1)
  assert.equal(placeOf(box(0.85, 0.3)).side, -1)
})

test('the middle third is straight behind', () => {
  assert.equal(placeOf(box(0.4, 0.3)).side, 0)
  assert.equal(placeOf(box(0.6, 0.3)).side, 0)
})

test('near when it fills more than a third of the picture, high or wide', () => {
  assert.equal(placeOf(box(0.5, 0.6)).near, true)
  assert.equal(placeOf(box(0.5, 0.2, 0.6)).near, true)
  assert.equal(placeOf(box(0.5, 0.2)).near, false)
})
