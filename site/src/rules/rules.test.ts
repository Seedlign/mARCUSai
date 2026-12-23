import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Rules, type Heard, type Seen } from './rules.ts'

const SECOND = 1000
const animal = (more: Partial<Seen> = {}): Seen => ({ kind: 'animal', sure: 0.9, side: 0, near: false, ...more })
const person = (more: Partial<Seen> = {}): Seen => ({ kind: 'person', sure: 0.9, side: 0, near: false, ...more })
const call = (more: Partial<Heard> = {}): Heard => ({ kind: 'distress', sure: 0.9, ...more })
const rustle: Heard = { kind: 'rustle', sure: 0.9 }
/** What new rules say about one moment. Animals were already there in the look before, because one look is not enough. */
const once = (seen: Seen[] | null, heard: Heard[] | null = []) => {
  const rules = new Rules()
  if (seen) rules.decide(seen.filter((s) => s.kind === 'animal'), [], -200)
  return rules.decide(seen, heard, 0)
}
/** The hiker is told about an animal at the second look. */
const twice = (rules: Rules, seen: Seen[], now = 0) => (rules.decide(seen, [], now), rules.decide(seen, [], now + 200))
const short = (a: ReturnType<Rules['decide']>) => a && `${a.level}: ${a.message}`

// One block for each row of "How it behaves" in the PRD.

test('an animal it can name: gentle when far, strong when near', () => {
  assert.deepEqual(once([animal({ name: 'wild pig', side: -1 })]), { level: 'gentle', side: -1, message: 'Wild pig behind', detail: 'Left, far' })
  assert.deepEqual(once([animal({ name: 'bear', near: true })]), { level: 'strong', side: 0, message: 'Bear behind', detail: 'Close' })
})

test('surely an animal, unsure which: "Animal", with the same near and far rule', () => {
  assert.equal(short(once([animal()])), 'gentle: Animal behind')
  assert.equal(short(once([animal({ near: true })])), 'strong: Animal behind')
})

test('an animal has to be there in two looks in a row', () => {
  const looks = (...sure: number[]) => {
    const rules = new Rules()
    return sure.map((s, i) => short(rules.decide(s ? [animal({ sure: s, near: true })] : [], [], i * 200)))
  }
  assert.deepEqual(looks(0.9, 0.9), [null, 'strong: Animal behind'])
  assert.deepEqual(looks(0.9, 0, 0.9), [null, null, null], 'gone in between')
  assert.deepEqual(looks(0.9, 0.4, 0.9), [null, null, null], 'too unsure in between')
})

test('two looks count even when the name changes, but not when the first was a bird', () => {
  const second = (first: Seen) => {
    const rules = new Rules()
    rules.decide([first], [], 0)
    return short(rules.decide([animal({ name: 'deer' })], [], 200))
  }
  assert.equal(second(animal()), 'gentle: Deer behind')
  assert.equal(second(animal({ name: 'bird' })), null)
  assert.equal(second(person()), null)
})

test('the first look at an animal is not called "something nearby", even after rustling', () => {
  const rules = new Rules()
  assert.equal(rules.decide([animal()], [rustle], 0), null)
  assert.equal(short(rules.decide([animal()], [], 200)), 'gentle: Animal behind')
})

test('a bird gives nothing, even close by', () => {
  assert.equal(once([animal({ name: 'bird', near: true })]), null)
})

test('a new person gives one gentle notice, then nothing', () => {
  const rules = new Rules()
  assert.equal(short(rules.decide([person({ met: 'new' })], [], 0)), 'gentle: New person behind')
  for (let t = 1; t < 60; t++) assert.equal(rules.decide([person({ met: 'familiar', near: true })], [], t * SECOND), null)
})

test('a second new person gets a notice too', () => {
  const rules = new Rules()
  rules.decide([person({ met: 'new' })], [], 0)
  assert.equal(short(rules.decide([person({ met: 'familiar' }), person({ met: 'new', side: 1 })], [], 4 * SECOND)), 'gentle: New person behind')
})

test('a familiar person gives nothing, and neither does someone not checked yet', () => {
  assert.equal(once([person({ met: 'familiar', near: true })]), null)
  assert.equal(once([person({ near: true })]), null)
})

test('a call for help is strong even with nobody in view, and gentle if unsure', () => {
  assert.deepEqual(once([], [call({ side: 1 })]), { level: 'strong', side: 1, message: 'Call for help', detail: 'Right. Nobody seen yet' })
  assert.deepEqual(once([], [call({ sure: 0.4, side: -1 })]), { level: 'gentle', side: -1, message: 'Possible call for help', detail: 'Left. Nobody seen yet' })
})

test('a call says "nearby" when the side is not known, and says when someone is in view', () => {
  assert.equal(once([person({ met: 'familiar' })], [call()])?.detail, 'Nearby. Someone is behind you')
})

test('someone seen just before the call still counts, for five seconds', () => {
  const later = (seconds: number) => {
    const rules = new Rules()
    rules.decide([person({ met: 'familiar' })], [], 0)
    return rules.decide([], [call()], seconds * SECOND)?.detail
  }
  assert.equal(later(1), 'Nearby. Someone is behind you')
  assert.equal(later(6), 'Nearby. Nobody seen yet')
})

test('a call as loud on both sides could be ahead or behind', () => {
  assert.equal(once(null, [call({ side: 0 })])?.detail, 'Ahead or behind')
})

test('laughter and thunder give nothing', () => {
  assert.equal(once([], [{ kind: 'other', sure: 1 }]), null)
})

test('rustling makes the camera look harder, and gives a gentle notice at most', () => {
  const faint = animal({ sure: 0.3, near: true, name: 'bear' })
  assert.equal(once([faint]), null, 'a weak guess alone is not enough')
  assert.equal(once([], [rustle]), null, 'rustling alone could be wind')
  assert.equal(short(once([faint], [rustle])), 'gentle: Something nearby')
  assert.equal(once([faint], [{ ...rustle, sure: 0.3 }]), null, 'a weak rustle does not count')
  assert.equal(once([person({ sure: 0.3 })], [rustle]), null, 'a friend walking through leaves')
})

test('rustling is remembered for five seconds', () => {
  const later = (seconds: number) => {
    const rules = new Rules()
    rules.decide([], [rustle], 0)
    return short(rules.decide([animal({ sure: 0.3 })], [], seconds * SECOND))
  }
  assert.equal(later(4), 'gentle: Something nearby')
  assert.equal(later(6), null)
})

test('a camera that fails is said once, and calls still come through', () => {
  const rules = new Rules()
  assert.deepEqual(rules.decide(null, [], 0), { level: 'gentle', side: 0, message: 'Camera not working', detail: 'Still listening', blocked: true })
  for (let t = 1; t <= 60; t++) assert.equal(rules.decide(null, [], t * SECOND), null, 'still failing')
  const alert = rules.decide(null, [call()], 61 * SECOND)
  assert.equal(short(alert), 'strong: Call for help')
  assert.equal(alert?.detail, 'Nearby', 'it can not say that nobody is there')
})

test('a microphone that fails is said once, and animals still come through', () => {
  const rules = new Rules()
  assert.deepEqual(rules.decide([], null, 0), { level: 'gentle', side: 0, message: 'Microphone not working', detail: 'Still looking' })
  rules.decide([animal({ near: true })], null, SECOND)
  assert.equal(short(rules.decide([animal({ near: true })], null, 2 * SECOND)), 'strong: Animal behind')
})

test('when both fail it does not say that one still works', () => {
  assert.equal(once(null, null)?.message, 'Camera and microphone not working')
  assert.equal(once(null, null)?.detail, 'No alerts until one works again')
})

// What the PRD leaves open. The team can still change these.

test('the same animal is not said again while it stays', () => {
  const rules = new Rules()
  assert.ok(twice(rules, [animal({ name: 'monkey' })]))
  for (let t = 1; t < 60; t++) assert.equal(rules.decide([animal({ name: 'monkey' })], [], t * SECOND), null)
})

test('it is said again when the animal comes closer, straight away', () => {
  const rules = new Rules()
  twice(rules, [animal({ name: 'monkey' })])
  assert.equal(short(rules.decide([animal({ name: 'monkey', near: true })], [], 200)), 'strong: Monkey behind')
  for (let t = 1; t <= 20; t++) assert.equal(rules.decide([animal({ name: 'monkey' })], [], t * SECOND), null, 'not when it moves away')
})

test('it is said again when the animal was gone for more than ten seconds', () => {
  const back = (seconds: number) => {
    const rules = new Rules()
    twice(rules, [animal({ name: 'monkey' })])
    rules.decide([], [], SECOND)
    return short(twice(rules, [animal({ name: 'monkey' })], seconds * SECOND))
  }
  assert.equal(back(9), null)
  assert.equal(back(11), 'gentle: Monkey behind')
})

test('a name that comes later is said, but losing the name is not', () => {
  const rules = new Rules()
  assert.equal(short(twice(rules, [animal()])), 'gentle: Animal behind')
  assert.equal(short(rules.decide([animal({ name: 'deer' })], [], 4 * SECOND)), 'gentle: Deer behind')
  assert.equal(rules.decide([animal()], [], 8 * SECOND), null)

  const named = new Rules()
  twice(named, [animal({ name: 'deer' })])
  assert.equal(named.decide([animal()], [], 4 * SECOND), null)
  assert.equal(short(named.decide([animal({ near: true })], [], 5 * SECOND)), 'strong: Animal behind')
})

test('the strongest goes first, then the others wait their turn', () => {
  const rules = new Rules()
  const seen = [person({ met: 'new' }), animal({ name: 'bear', near: true })]
  rules.decide([seen[1]], [], -200)
  assert.equal(short(rules.decide(seen, [call()], 0)), 'strong: Call for help')
  assert.equal(rules.decide([seen[1]], [], SECOND), null, 'the hiker is still being told about the call')
  assert.equal(short(rules.decide([seen[1]], [], 3 * SECOND)), 'strong: Bear behind')
})

test('strong beats gentle, and a broken camera or microphone beats a new person', () => {
  assert.equal(short(once([animal({ near: true })], [call({ sure: 0.3 })])), 'strong: Animal behind')
  assert.equal(short(once([person({ met: 'new' })], null)), 'gentle: Microphone not working')
})

test('a strong alert cuts in on a gentle one', () => {
  const rules = new Rules()
  twice(rules, [animal({ name: 'deer' })])
  assert.equal(short(rules.decide([], [call()], 300)), 'strong: Call for help')
})

test('a call that has to wait is not lost, or made weaker', () => {
  const rules = new Rules()
  twice(rules, [animal({ near: true })], -200)
  assert.equal(rules.decide([], [call({ side: 1 })], SECOND), null)
  assert.equal(rules.decide([], [call({ sure: 0.3 })], 2 * SECOND), null)
  assert.deepEqual(rules.decide([], [], 3 * SECOND), { level: 'strong', side: 1, message: 'Call for help', detail: 'Right. Nobody seen yet' })
})

test('something that left before its turn is dropped', () => {
  const rules = new Rules()
  twice(rules, [animal({ near: true, name: 'bear' }), animal({ name: 'deer' })])
  assert.equal(rules.decide([], [], 6 * SECOND), null)
})

test('of two animals with the same name, the near one counts', () => {
  const near = animal({ name: 'monkey', near: true, side: 1 }), far = animal({ name: 'monkey', side: -1 })
  for (const seen of [[near, far], [far, near]]) assert.deepEqual([once(seen)?.level, once(seen)?.side], ['strong', 1])
})

// For the wrist, which must not go blank while something is still there.

test('what the hiker was told stays known while it is there, with where it is now', () => {
  const rules = new Rules()
  assert.equal(rules.still(0), null)
  rules.decide([animal({ name: 'bear', near: true, side: 1 })], [], 0)
  for (let t = 1; t <= 20; t++) rules.decide([animal({ name: 'bear', side: -1 })], [], t * SECOND)
  assert.deepEqual(rules.still(20 * SECOND), { level: 'gentle', side: -1, message: 'Bear behind', detail: 'Left, far' })
  assert.ok(rules.still(25 * SECOND), 'it may be out of view for a moment')
  assert.equal(rules.still(26 * SECOND), null)
})

test('the newest thing comes first, then the one that is still there', () => {
  const rules = new Rules(), bear = animal({ name: 'bear', near: true })
  rules.decide([bear], [], 0)
  for (let t = 1; t <= 10; t++) rules.decide([bear], t === 4 ? [call()] : [], t * SECOND)
  assert.equal(rules.still(9 * SECOND)?.message, 'Call for help')
  assert.equal(rules.still(10 * SECOND)?.message, 'Bear behind')
})

test('an animal that loses its name is still there', () => {
  const rules = new Rules()
  rules.decide([animal({ name: 'deer' })], [], 0)
  for (let t = 1; t <= 10; t++) rules.decide([animal()], [], t * SECOND)
  assert.equal(rules.still(10 * SECOND)?.message, 'Animal behind')
})

test('it never brings up something the hiker was not told', () => {
  const rules = new Rules()
  rules.decide([animal({ name: 'bird' }), person({ met: 'familiar' }), animal({ sure: 0.3 })], [], 0)
  assert.equal(rules.still(0), null)
  const both = new Rules()
  both.decide([animal({ name: 'deer' }), animal({ name: 'bear', near: true })], [], 0)
  assert.equal(both.still(0)?.message, 'Bear behind')
})

test('the same inputs always give the same decisions', () => {
  const run = () => {
    const rules = new Rules()
    return Array.from({ length: 200 }, (_, i) =>
      rules.decide(i % 7 ? [animal({ near: i % 50 > 40, name: i % 3 ? 'deer' : undefined })] : [], i % 31 ? [] : [call({ sure: (i % 10) / 10 })], i * 200))
  }
  assert.deepEqual(run(), run())
})

test('no message says that something is safe or dangerous', () => {
  const everything = [
    ...['bear', undefined].flatMap((name) => [true, false].map((near) => once([animal({ name, near })]))),
    once([person({ met: 'new' })]), once([], [call()]), once([], [call({ sure: 0.3 })]), once([animal({ sure: 0.3 })], [rustle]),
    once(null), once([], null), once(null, null),
  ]
  for (const a of everything) assert.doesNotMatch(`${a!.message} ${a!.detail}`, /safe|danger|clear|harmless/i)
})
