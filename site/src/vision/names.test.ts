import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Box } from './boxes.ts'
import { toLayers } from './layers.ts'
import { Names, cutOut, nextOf, readScores, readSettings } from './names.ts'

const file = { groups: ['bear', 'monkey', 'other animal'], size: 224, mean: [0.5, 0.5, 0.5], std: [0.2, 0.2, 0.2], sureFrom: 0.7 }
const settings = readSettings(file)
const here = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, there = { x: 0, y: 0, w: 0.2, h: 0.2 }
const bear = [0.9, 0.05, 0.05], monkey = [0.05, 0.9, 0.05], torn = [0.5, 0.45, 0.05]
/** One look, with every animal scored. */
const see = (names: Names, found: { box: Box; scores: number[] }[]) => {
  const followed = names.follow(found.map((f) => f.box))
  return followed.map((animal, i) => { names.add(animal, found[i].scores); return names.nameOf(animal) })
}
const one = (names: Names, scores: number[], box = here) => see(names, [{ box, scores }])[0]
const twice = (names: Names, scores: number[]) => (one(names, scores), one(names, scores))
const group = (name: ReturnType<typeof one>) => (typeof name === 'object' ? name.group : name)

test('names the animal when one group scores high enough', () => {
  assert.deepEqual(twice(new Names(settings), bear), { group: 'bear', sure: 0.9 })
})

test('gives no name when no group scores high enough', () => {
  assert.equal(twice(new Names(settings), torn), undefined)
})

test('gives no name when the model is sure it is some other animal', () => {
  assert.equal(twice(new Names(settings), [0.02, 0.03, 0.95]), undefined)
})

test('one look is not enough for a name', () => {
  const names = new Names(settings)
  assert.equal(one(names, bear), 'checking')
  assert.equal(group(one(names, bear)), 'bear')
})

test('a new video starts again', () => {
  const names = new Names(settings)
  twice(names, bear)
  names.forget()
  assert.equal(one(names, bear), 'checking')
})

test('in a herd everyone gets a turn, and keeps the name in between', () => {
  const names = new Names(settings), herd = Array.from({ length: 9 }, (_, i) => ({ x: i / 10, y: 0.4, w: 0.09, h: 0.2 }))
  const look = () => {
    const followed = names.follow(herd)
    for (const a of nextOf(followed, 4)) names.add(a, bear)
    return followed.map((a) => group(names.nameOf(a)))
  }
  assert.deepEqual(new Set(look()), new Set(['checking']))
  for (let i = 0; i < 3; i++) look()
  assert.deepEqual(look(), herd.map(() => 'bear'))
  assert.deepEqual(look(), herd.map(() => 'bear'))
})

test('the first in the list, the biggest, go first', () => {
  const names = new Names(settings)
  const followed = names.follow([here, there, { x: 0.7, y: 0.7, w: 0.1, h: 0.1 }])
  assert.deepEqual(nextOf(followed, 2), followed.slice(0, 2))
})

test('one odd look never swaps one name for another', () => {
  const names = new Names(settings)
  for (let i = 0; i < 4; i++) one(names, monkey)
  assert.equal(group(one(names, bear)), 'monkey')
})

test('changes its mind when the looks keep saying something else', () => {
  const names = new Names(settings)
  for (let i = 0; i < 5; i++) one(names, monkey)
  for (let i = 0; i < 5; i++) one(names, bear)
  assert.equal(group(one(names, bear)), 'bear')
})

test('two animals keep their own names when the finder lists them the other way round', () => {
  const names = new Names(settings)
  see(names, [{ box: here, scores: bear }, { box: there, scores: monkey }])
  const found = see(names, [{ box: there, scores: torn }, { box: here, scores: bear }])
  assert.equal(found[0], undefined) // the mean of monkey and torn is under the cut-off
  assert.equal(group(found[1]), 'bear')
})

test('an animal that was gone for a while starts again', () => {
  const names = new Names(settings)
  for (let i = 0; i < 5; i++) one(names, monkey)
  for (let i = 0; i < 3; i++) names.follow([])
  assert.equal(one(names, bear), 'checking')
})

const boxes = (count: number) => Array.from({ length: count }, (_, i) => ({ x: i / count, y: 0.4, w: 0.8 / count, h: 0.1 }))
/** What each look says about its animals, when the namer has time for four. */
const looks = (list: Box[][], scores = bear) => {
  const names = new Names(settings)
  return list.map((found) => {
    const followed = names.follow(found)
    for (const a of nextOf(followed, 4)) names.add(a, scores)
    return followed.map((a) => group(names.nameOf(a)))
  })
}

test('an animal too fast to follow is just an animal from the third look in a row', () => {
  const fast = [0, 1, 2, 3].map((i) => [{ x: i / 4, y: 0.4, w: 0.2, h: 0.2 }])
  assert.deepEqual(looks(fast), [['checking'], ['checking'], [undefined], [undefined]])
  assert.deepEqual(looks([fast[0], fast[1], [], fast[2], fast[3]]).flat(), ['checking', 'checking', 'checking', 'checking'], 'nothing in between starts again')
  assert.deepEqual(looks([fast[0], fast[1], fast[1], fast[2]]).flat(), ['checking', 'checking', 'bear', 'checking'], 'after a name it starts again')
})

test('an animal that waits for its turn, or has just come, is still being checked', () => {
  const flock = looks(Array(6).fill(boxes(7)))
  assert.ok(flock.flat().every((name) => name === 'checking' || name === 'bear'), 'never just an animal')
  assert.deepEqual(flock.at(-1), Array(7).fill('bear'))
  const coming = looks([1, 2, 3, 4, 4].map((count) => boxes(4).slice(0, count)))
  assert.ok(coming.flat().every((name) => name === 'checking' || name === 'bear'))
  assert.deepEqual(coming.at(-1), Array(4).fill('bear'))
})

test('a fast animal does not cut short the wait of the ones that stand still', () => {
  const third = looks([0, 1, 2].map((i) => [{ x: i / 3, y: 0, w: 0.2, h: 0.2 }, ...boxes(8)]))[2]
  assert.equal(third[0], undefined)
  assert.ok(third.includes('checking') && !third.slice(1).includes(undefined))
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

test('the picture goes to the model as red, then green, then blue, with mean and std applied', () => {
  const canvas = { canvas: { width: 2, height: 1 }, getImageData: () => ({ data: [255, 0, 51, 255, 0, 255, 102, 255] }) } as unknown as OffscreenCanvasRenderingContext2D
  const near = (list: Float32Array) => [...list].map((v) => Math.round(v * 1000) / 1000)
  assert.deepEqual(near(toLayers(canvas)), [1, 0, 0, 1, 0.2, 0.4])
  assert.deepEqual(near(toLayers(canvas, [0.5, 0, 0.2], [0.5, 2, 0.1])), [1, -1, 0, 0.5, 0, 2])
})
