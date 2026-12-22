import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Names, cutOut, readScores, readSettings } from './names.ts'

const file = { groups: ['bear', 'monkey', 'other animal'], size: 224, mean: [0.5, 0.5, 0.5], std: [0.2, 0.2, 0.2], sureFrom: 0.7 }
const settings = readSettings(file)
const here = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, there = { x: 0, y: 0, w: 0.2, h: 0.2 }
const bear = [0.9, 0.05, 0.05], monkey = [0.05, 0.9, 0.05], torn = [0.5, 0.45, 0.05]
const one = (names: Names, scores: number[], box = here) => names.see([{ box, scores }])[0]

test('names the animal when one group scores high enough', () => {
  assert.deepEqual(one(new Names(settings), bear), { group: 'bear', sure: 0.9 })
})

test('gives no name when no group scores high enough', () => {
  assert.equal(one(new Names(settings), torn), undefined)
})

test('gives no name when the model is sure it is some other animal', () => {
  assert.equal(one(new Names(settings), [0.02, 0.03, 0.95]), undefined)
})

test('one odd look never swaps one name for another', () => {
  const names = new Names(settings)
  for (let i = 0; i < 4; i++) one(names, monkey)
  assert.equal(one(names, bear)?.group, 'monkey')
})

test('changes its mind when the looks keep saying something else', () => {
  const names = new Names(settings)
  for (let i = 0; i < 5; i++) one(names, monkey)
  for (let i = 0; i < 5; i++) one(names, bear)
  assert.equal(one(names, bear)?.group, 'bear')
})

test('two animals keep their own names when the finder lists them the other way round', () => {
  const names = new Names(settings)
  names.see([{ box: here, scores: bear }, { box: there, scores: monkey }])
  const found = names.see([{ box: there, scores: torn }, { box: here, scores: bear }])
  assert.equal(found[0], undefined) // the mean of monkey and torn is under the cut-off
  assert.equal(found[1]?.group, 'bear')
})

test('an animal that was gone for a while starts again', () => {
  const names = new Names(settings)
  for (let i = 0; i < 5; i++) one(names, monkey)
  for (let i = 0; i < 3; i++) names.see([])
  assert.equal(one(names, bear)?.group, 'bear')
})

test('cuts a square around the animal', () => {
  assert.deepEqual(cutOut({ x: 0.4, y: 0.25, w: 0.2, h: 0.5 }, 640, 360), { x: 230, y: 90, side: 180 })
})

test('moves the square inside the picture at an edge', () => {
  assert.deepEqual(cutOut({ x: 0, y: 0.5, w: 0.1, h: 0.5 }, 640, 360), { x: 0, y: 180, side: 180 })
})

test('an animal wider than the picture is high leaves the same gap above and below', () => {
  assert.deepEqual(cutOut({ x: 0.1, y: 0.2, w: 0.75, h: 0.6 }, 640, 360), { x: 64, y: -60, side: 480 })
})

test('a settings file with a mistake is refused, and the message says what is wrong', () => {
  assert.throws(() => readSettings({ ...file, groups: ['bear', 'monkeys'] }), /monkeys/)
  assert.throws(() => readSettings({ ...file, groups: ['bear', 'bear'] }), /twice/)
  assert.throws(() => readSettings({ ...file, sureFrom: 70 }), /sureFrom/)
  assert.throws(() => readSettings({ ...file, size: undefined }), /size/)
  assert.throws(() => readSettings({ ...file, std: [0, 1, 1] }), /std/)
  assert.throws(() => readSettings({ ...file, mean: [0.5] }), /mean/)
  assert.throws(() => readSettings(null), /groups/)
})

test('scores that do not fit the settings are refused', () => {
  assert.throws(() => readScores([0.5, 0.5], settings), /2 scores for 3 groups/)
  assert.throws(() => readScores([4, -2, 1], settings), /softmax/)
  assert.throws(() => readScores([NaN, 0, 1], settings), /softmax/)
  assert.deepEqual(readScores([0.5, 0.25, 0.25], settings), [0.5, 0.25, 0.25])
})
