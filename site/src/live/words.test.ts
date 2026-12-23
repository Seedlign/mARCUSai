import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Sighting } from '../vision/boxes.ts'
import { label, speed, summary } from './words.ts'

const seen = (kind: Sighting['kind'], sure: number): Sighting => ({ kind, sure, box: { x: 0, y: 0, w: 1, h: 1 } })

test('counts people and animals in plain words', () => {
  assert.equal(summary([seen('person', 0.9), seen('person', 0.8), seen('animal', 0.7)]), '2 people, 1 animal')
  assert.equal(summary([seen('person', 0.9)]), '1 person')
})

test('a weak guess is never stated as a fact', () => {
  assert.equal(label(seen('animal', 0.35)), 'Maybe animal 35%')
  assert.equal(summary([seen('animal', 0.35)]), 'Not sure. Maybe 1 animal')
  assert.equal(summary([seen('person', 0.9), seen('animal', 0.35)]), '1 person')
})

test('finding nothing never sounds like it is safe', () => {
  assert.equal(summary([]), 'Nothing found. It can miss things')
})

test('the label shows how sure it is', () => {
  assert.equal(label(seen('person', 0.934)), 'Person 93%')
})

test('speed is easy to read, fast or slow', () => {
  assert.equal(speed(135), '7 looks a second')
  assert.equal(speed(1000), '1 look a second')
  assert.equal(speed(2680), 'One look every 2.7 seconds')
})
