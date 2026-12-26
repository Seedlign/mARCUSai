import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Box, Sighting } from './boxes.ts'
import { SecondLook, hasTime } from './secondlook.ts'

const close: Box = { x: 0.2, y: 0.1, w: 0.4, h: 0.8 }, far: Box = { x: 0.8, y: 0.4, w: 0.1, h: 0.2 }
const person = (box = close, sure = 0.8): Sighting => ({ kind: 'person', sure, box })
const animal = (box = close, sure = 0.8): Sighting => ({ kind: 'animal', sure, box })
/** An animal that waits for its next turn. */
const waiting = (box = close): Sighting => ({ ...animal(box), checking: true })
/** The same box, this much further to the right. */
const moved = (box: Box, by: number): Box => ({ ...box, x: box.x + by })

/** Stands in for the finder when it looks again. It gives these answers in turn, and keeps where it was asked to look and how big. */
function finder(...answers: Sighting[][]) {
  const asked: [Box, number][] = []
  return { asked, again: async (spot: Box, part: number) => { asked.push([spot, part]); return answers[asked.length - 1] ?? assert.fail('It looked again too often') } }
}

test('a "person" up close is an animal, when a look at a half shows an animal there', async () => {
  const cat = animal(moved(close, 0.01), 0.6), { asked, again } = finder([cat])
  assert.deepEqual(await new SecondLook().check([person()], again), [cat])
  assert.deepEqual(asked, [[close, 1 / 2]])
})

test('without an animal at a half, a look at a quarter decides', async () => {
  const cat = animal()
  for (const half of [[person()], []]) {
    const { asked, again } = finder(half, [cat])
    assert.deepEqual(await new SecondLook().check([person()], again), [cat])
    assert.deepEqual(asked, [[close, 1 / 2], [close, 1 / 4]])
    assert.deepEqual(await new SecondLook().check([person()], finder(half, [person()]).again), [person()])
    assert.deepEqual(await new SecondLook().check([person()], finder(half, []).again), [])
  }
})

test('a "person" that was left out is checked again in the next look', async () => {
  const look = new SecondLook(), { asked, again } = finder([], [], [person()], [person()])
  assert.deepEqual(await look.check([person()], again), [])
  assert.deepEqual(await look.check([person()], again), [person()])
  assert.equal(asked.length, 4)
})

test('a real person stays as the first look saw them, also when it is less sure later', async () => {
  const seen = person(), later = [person(moved(close, 0.01), 0.2)]
  const [found] = await new SecondLook().check([seen], finder(later, later).again)
  assert.equal(found, seen)
})

test('a real person is checked once, and then followed while they move', async () => {
  const look = new SecondLook(), { asked, again } = finder([person()], [person()])
  for (const by of [0, 0.19, 0.38]) assert.equal((await look.check([person(moved(close, by))], again)).length, 1)
  assert.equal(asked.length, 2)
})

test('someone who moved too far to follow is checked again', async () => {
  const later = moved(close, 0.26), look = new SecondLook(), { asked, again } = finder([person()], [person()], [person(later)], [person(later)])
  for (const box of [close, later]) await look.check([person(box)], again)
  assert.equal(asked.length, 4)
})

test('in a crowd it checks one person each look, the closest first, and the others count until then', async () => {
  const behind: Box = { x: 0.65, y: 0.2, w: 0.2, h: 0.5 }, crowd = [person(behind), person(), person(far)], dog = animal(behind)
  const look = new SecondLook(), { asked, again } = finder([person()], [person()], [dog])
  assert.deepEqual(new Set(await look.check(crowd, again)), new Set(crowd))
  assert.deepEqual(await look.check(crowd, again), [person(), person(far), dog])
  assert.deepEqual(asked.map(([spot]) => spot), [close, close, behind])
})

test('two animals up close take turns, and each stays an animal until its next turn', async () => {
  const small: Box = { x: 0.7, y: 0.3, w: 0.25, h: 0.5 }, look = new SecondLook(), asked: Box[] = []
  const at = (by: number) => [person(moved(small, by)), person(moved(close, by))]
  const again = async (spot: Box) => { asked.push(spot); return [animal(spot)] }
  assert.deepEqual(await look.check(at(0), again), [person(small), animal()])
  const turns: [number, Box, Box][] = [[0.01, small, close], [0.02, close, small], [0.03, small, close]]
  for (const [by, turn, other] of turns) assert.deepEqual(new Set(await look.check(at(by), again)), new Set([animal(moved(turn, by)), waiting(moved(other, by))]))
  assert.deepEqual(asked, [close, ...turns.map(([by, turn]) => moved(turn, by))])
})

test('an animal that waits for its next turn keeps no name from the last look', async () => {
  const look = new SecondLook(), other = moved(close, 0.5), again = async (spot: Box) => [animal(spot)]
  for (const s of await look.check([person(), person(other)], again)) if (s.kind === 'animal') s.named = { group: 'bear', sure: 0.9 }
  assert.deepEqual(new Set(await look.check([person(), person(other)], again)), new Set([waiting(), animal(other)]))
})

test('without time to look again, everyone stays what they were', async () => {
  const look = new SecondLook(), later = moved(close, 0.01)
  assert.deepEqual(await look.check([person()]), [person()])
  assert.deepEqual(await look.check([person()], finder([animal()]).again), [animal()])
  assert.deepEqual(await look.check([person(later)]), [waiting(later)])
  assert.deepEqual(await look.check([person(later)], finder([], [person(later)]).again), [person(later)])
})

test('there is time for a second look after a quick first one, or when the clip waits', () => {
  assert.ok(hasTime(999, false))
  assert.ok(!hasTime(1000, false))
  // The trial runner. A slow moment must not change what it decides.
  assert.ok(hasTime(60_000, true))
})

test('on a device that gets slow, an old answer counts for three more looks', async () => {
  const look = new SecondLook(), quick = () => look.check([person()], finder([], []).again), slow = () => look.check([person()])
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await quick(), [])
    for (let n = 0; n < 3; n++) assert.deepEqual(await slow(), [])
  }
  assert.deepEqual(await slow(), [person()])
})

test('a person it has checked and an animal in front of them are not mixed up', async () => {
  const cat: Box = { x: 0.25, y: 0.42, w: 0.36, h: 0.48 }, owner = person()
  for (const both of [[owner, person(cat)], [person(cat), owner]]) {
    const look = new SecondLook(), { asked, again } = finder([owner], [owner], [owner, animal(cat)])
    await look.check([owner], again)
    assert.deepEqual(new Set(await look.check(both, again)), new Set([owner, animal(cat)]))
    assert.deepEqual(await look.check([owner], again), [owner])
    assert.deepEqual(asked.map(([spot]) => spot), [close, close, cat])
  }
})

test('nobody turns into the animal in front of them, when it was called a person too', async () => {
  const cat: Box = { x: 0.25, y: 0.42, w: 0.36, h: 0.48 }, both = [person(), person(cat)], { again } = finder([animal(cat)], [person()])
  assert.deepEqual(await new SecondLook().check(both, again), both)
})

test('someone stays when the first look was right about the animal in front of them', async () => {
  const dog = animal({ x: 0.2, y: 0.4, w: 0.4, h: 0.5 }), both = [person(), dog], mixedUp = [person(dog.box)]
  assert.deepEqual(await new SecondLook().check(both, finder([dog], both).again), both)
  assert.deepEqual(await new SecondLook().check(both, finder(mixedUp, mixedUp).again), both)
})

test('an animal and a person in almost the same box are one thing', async () => {
  const weak = animal(moved(close, 0.02), 0.3), sure = animal(weak.box, 0.9), someone = [person(weak.box)]
  assert.deepEqual(await new SecondLook().check([weak, person()], finder([sure]).again), [sure])
  assert.deepEqual(await new SecondLook().check([weak, person()], finder(someone, someone).again), [weak, person()])
})

test('two people who stand almost in the same place both stay', async () => {
  const both = [person(), person(moved(close, 0.048))], later = both.map(({ box }) => person(moved(box, 0.01)))
  const look = new SecondLook(), { asked, again } = finder(later, later, later, later)
  for (let i = 0; i < 2; i++) assert.deepEqual(await look.check(both, again), both)
  assert.equal(asked.length, 4)
})

test('one box around two people counts for both', async () => {
  const both = [person({ ...close, w: 0.18 }), person({ ...close, x: 0.38, w: 0.22 })], one = [person(close)]
  const look = new SecondLook(), { asked, again } = finder(one, one, one, one)
  for (let i = 0; i < 2; i++) assert.deepEqual(await look.check(both, again), both)
  assert.equal(asked.length, 4)
})

test('someone who was away for a look is checked again', async () => {
  const look = new SecondLook(), { asked, again } = finder([person()], [person()], [person()], [person()])
  for (const seen of [[person()], [], [person()]]) await look.check(seen, again)
  assert.equal(asked.length, 4)
})

test('someone far away counts without another look, until they come close', async () => {
  const look = new SecondLook(), { asked, again } = finder([animal({ ...far, h: 0.4 })])
  assert.deepEqual(await look.check([person(far)], again), [person(far)])
  assert.equal(asked.length, 0)
  assert.equal((await look.check([person({ ...far, h: 0.4 })], again))[0].kind, 'animal')
  assert.deepEqual(await look.check([person({ ...far, h: 0.3 })], again), [person({ ...far, h: 0.3 })])
})

test('the animal can have a smaller box than the "person" had, but not much smaller', async () => {
  const cat = animal({ x: 0.2, y: 0.36, w: 0.27, h: 0.54 }), dog = animal({ x: 0.2, y: 0.53, w: 0.3, h: 0.37 })
  assert.deepEqual(await new SecondLook().check([person()], finder([cat]).again), [cat])
  assert.deepEqual(await new SecondLook().check([person()], finder([dog], [dog]).again), [])
})

test('one thing cannot be both: with an animal in almost the same box, it is the animal', async () => {
  const cat = animal(moved(close, 0.03), 0.3)
  assert.deepEqual(await new SecondLook().check([person()], finder([person(close, 0.9), cat]).again), [cat])
  assert.deepEqual(await new SecondLook().check([person()], finder([], [person(close, 0.9), cat]).again), [cat])
})

test('someone with an animal in front of them stays a person', async () => {
  const both = [animal({ x: 0.2, y: 0.3, w: 0.4, h: 0.6 }), person()]
  assert.deepEqual(await new SecondLook().check([person()], finder(both, both).again), [person()])
})

test('of two animals at one spot, it believes the surest', async () => {
  const seen = [animal(close, 0.4), animal(moved(close, 0.02), 0.7)]
  assert.deepEqual(await new SecondLook().check([person()], finder(seen).again), [seen[1]])
})

test('an animal that the first look had too gets one box, the surest', async () => {
  const weak = animal(moved(close, 0.02), 0.3), sure = animal(close, 0.9)
  assert.deepEqual(await new SecondLook().check([weak, person()], finder([sure]).again), [sure])
  assert.deepEqual(await new SecondLook().check([sure, person()], finder([weak]).again), [sure])
})

test('an old answer gives way to an animal that this look is sure about', async () => {
  const other = moved(close, 0.5)
  for (const [sure, stays] of [[0.6, animal(moved(close, 0.02), 0.6)], [0.3, waiting()]] as const) {
    const look = new SecondLook(), seen = [animal(moved(close, 0.02), sure), person(), person(other)]
    assert.deepEqual(await look.check(seen, finder([animal()]).again), [person(other), animal()])
    assert.deepEqual(await look.check(seen, finder([], []).again), [stays])
    assert.deepEqual(await look.check(seen), [stays])
  }
})

test('of two "people" around one animal, the one it just looked at counts', async () => {
  const right = moved(close, 0.1), cat = moved(close, 0.05), both = [person(), person(right)], look = new SecondLook()
  assert.deepEqual(await look.check(both, finder([animal(cat, 0.9)]).again), [person(right), animal(cat, 0.9)])
  assert.deepEqual(await look.check(both, finder([animal(cat, 0.6)]).again), [animal(cat, 0.6)])
})

test('only what is at that spot counts, and everyone else stays', async () => {
  const deer = animal(moved(far, -0.7)), hiker = person(far), others = [animal(far), person(moved(close, 0.4))]
  const found = await new SecondLook().check([deer, person(), hiker], finder(others, others).again)
  assert.deepEqual(new Set(found), new Set([deer, hiker]))
})
