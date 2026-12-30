import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOOKS_APART } from '../rules/rules.ts'
import type { Sighting } from '../vision/boxes.ts'
import type { Group } from '../vision/names.ts'
import { label, looking, speed, summary } from './words.ts'

const named = (s: Sighting, group: Group, sure = 0.8): Sighting => ({ ...s, named: { group, sure } })
const seen = (kind: Sighting['kind'], sure: number, x = 0.5, h = 0.6): Sighting => ({ kind, sure, box: { x: x - 0.05, y: 0.2, w: 0.1, h } })

test('says what is behind, how near, and on which side of the hiker', () => {
  assert.equal(summary([seen('person', 0.9)]), 'Person close behind')
  assert.equal(summary([seen('animal', 0.9, 0.9)]), 'Animal close behind, on your left')
  assert.equal(summary([seen('animal', 0.9, 0.1, 0.2)]), 'Animal far behind, on your right')
})

test('names the closest of each kind and counts the rest, animals first', () => {
  assert.equal(
    summary([seen('person', 0.9, 0.1, 0.2), seen('person', 0.8), seen('person', 0.7, 0.1, 0.2), seen('animal', 0.7, 0.5, 0.2)]),
    'Animal far behind. Person close behind, and 2 more')
})

test('a weak guess is never stated as a fact', () => {
  assert.equal(label(seen('animal', 0.35)), 'Maybe animal 35%')
  assert.equal(summary([seen('animal', 0.35)]), 'Not sure. Maybe an animal')
  assert.equal(summary([seen('person', 0.9), seen('animal', 0.35)]), 'Person close behind')
})

test('uses the name when there is one, and how sure the namer is', () => {
  assert.equal(label(named(seen('animal', 0.94), 'wild pig', 0.81)), 'Wild pig 81%')
  assert.equal(summary([named(seen('animal', 0.94, 0.9), 'large lizard')]), 'Large lizard close behind, on your left')
})

test('different animals are told apart, the closest first', () => {
  assert.equal(
    summary([named(seen('animal', 0.9, 0.5, 0.2), 'deer'), seen('animal', 0.9, 0.5, 0.25), named(seen('animal', 0.9), 'monkey'), named(seen('animal', 0.9, 0.5, 0.5), 'monkey'), seen('person', 0.9)]),
    'Monkey close behind, and 1 more. Animal far behind. Deer far behind. Person close behind')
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

test('says so when it is too slow for the rules to tell about an animal', () => {
  const fine = 'Looking at the video', slow = LOOKS_APART + 1
  assert.equal(looking([]), fine)
  assert.equal(looking([2680, 2680]), fine)
  assert.equal(looking([slow, LOOKS_APART]), fine, 'one look in time is enough for an alert')
  assert.equal(looking([slow]), fine, 'the first look is often slow')
  assert.equal(looking([slow, slow]), 'Looking at the video, but this device is too slow to warn about animals')
})

test('says what it hears before what it sees', () => {
  const rest = 'Sees nothing. It can miss things'
  assert.equal(summary([], [{ kind: 'distress', sure: 0.9 }]), `Hears a call for help. ${rest}`)
  assert.equal(summary([], [{ kind: 'distress', sure: 0.9, side: -1 }]), `Hears a call for help on your left. ${rest}`)
  assert.equal(summary([], [{ kind: 'distress', sure: 0.3 }]), `Hears what may be a call for help. ${rest}`)
  assert.equal(summary([seen('person', 0.9)], [{ kind: 'rustle', sure: 0.6, side: 0 }]), 'Hears rustling. Person close behind')
  assert.equal(summary([], [{ kind: 'rustle', sure: 0.3 }, { kind: 'other', sure: 0.9 }]), 'Nothing found. It can miss things')
})

test('the same sound heard twice is said once, the surest', () => {
  assert.equal(summary([seen('person', 0.9)], [{ kind: 'distress', sure: 0.3 }, { kind: 'distress', sure: 0.8, side: 1 }]), 'Hears a call for help on your right. Person close behind')
})

test('without pictures it never says that it found nothing', () => {
  assert.equal(summary(null), 'The camera gives no pictures')
  assert.equal(summary(null, [{ kind: 'distress', sure: 0.9 }]), 'Hears a call for help. The camera gives no pictures')
})
