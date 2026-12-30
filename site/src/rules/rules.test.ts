import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Alert } from '../alert.ts'
import { CALL_AGAIN, LOOKS_APART, Rules, type Heard, type Seen } from './rules.ts'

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

test('a bird gives nothing, even close by, when it is faint, or beside a deer', () => {
  const bird = animal({ name: 'bird', near: true, side: 1 }), deer = animal({ name: 'deer', side: -1 })
  assert.equal(once([bird]), null)
  assert.equal(once([{ ...bird, sure: 0.3 }], [rustle]), null)
  for (const seen of [[bird, deer], [deer, bird]]) assert.deepEqual(once(seen), { level: 'gentle', side: -1, message: 'Deer behind', detail: 'Left, far' })
})

test('a new person gives one gentle notice, then nothing', () => {
  const rules = new Rules()
  assert.equal(short(rules.decide([person({ met: 'new' })], [], 0)), 'gentle: New person behind')
  for (let t = 1; t < 60; t++) assert.equal(rules.decide([person({ met: 'familiar', near: true })], [], t * SECOND), null)
})

test('the notice says on which side the new person is', () => {
  assert.deepEqual(once([person({ met: 'new', side: -1, near: true })]), { level: 'gentle', side: -1, message: 'New person behind', detail: 'Left, close' })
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
  assert.deepEqual(rules.decide(null, [], 0), { level: 'gentle', side: 0, message: 'Camera not working', detail: 'Still listening', unplaced: true, broken: true })
  for (let t = 1; t <= 60; t++) assert.equal(rules.decide(null, [], t * SECOND), null, 'still failing')
  const alert = rules.decide(null, [call()], 61 * SECOND)
  assert.equal(short(alert), 'strong: Call for help')
  assert.equal(alert?.detail, 'Nearby', 'it can not say that nobody is there')
})

test('a microphone that fails is said once, and animals still come through', () => {
  const rules = new Rules()
  assert.deepEqual(rules.decide([], null, 0), { level: 'gentle', side: 0, message: 'Microphone not working', detail: 'Still looking', unplaced: true, broken: true })
  rules.decide([animal({ near: true })], null, SECOND)
  assert.equal(short(rules.decide([animal({ near: true })], null, 2 * SECOND)), 'strong: Animal behind')
})

test('when both fail it does not say that one still works', () => {
  assert.equal(once(null, null)?.message, 'Camera and microphone not working')
  assert.equal(once(null, null)?.detail, 'No alerts until one works again')
  assert.equal(once(null, null)?.broken, true)
})

// What the PRD leaves open. The team can still change these.

test('two looks in a row must follow each other within five seconds', () => {
  const second = (now: number) => {
    const rules = new Rules()
    rules.decide([animal()], [], 0)
    return short(rules.decide([animal()], [], now))
  }
  assert.equal(second(5 * SECOND), 'gentle: Animal behind', 'a slow computer needs almost three seconds for one look')
  assert.equal(second(5 * SECOND + 1), null, 'the page was hidden in between')
})

test('an animal that is still being named is not told yet, but the look counts', () => {
  const rules = new Rules()
  assert.equal(rules.decide([animal({ checking: true })], [], 0), null)
  assert.equal(rules.decide([animal({ checking: true })], [rustle], 200), null)
  assert.equal(short(rules.decide([animal({ name: 'bear' })], [], 400)), 'gentle: Bear behind')
})

test('an animal that loses its name and stays is not said again', () => {
  const rules = new Rules(), given: (string | null)[] = []
  for (let t = 0; t <= 40; t++) given.push(short(rules.decide([animal({ near: true, ...(t < 3 && { name: 'bear' }) })], [], t * SECOND)))
  assert.deepEqual(given.filter(Boolean), ['strong: Bear behind'])
})

test('a name that comes and goes is said once, and again after the animal was really gone', () => {
  const rules = new Rules(), given: string[] = []
  const at = (t: number, seen: Seen[]) => { const words = short(rules.decide(seen, [], t * SECOND)); if (words) given.push(`${t} ${words}`) }
  for (let t = 0; t <= 60; t++) at(t, [animal({ near: true, ...(Math.floor(t / 12) % 2 === 0 && { name: 'bear' }) })])
  assert.deepEqual(given, ['1 strong: Bear behind'])
  for (let t = 72; t <= 74; t++) at(t, [animal({ near: true, name: 'bear' })])
  assert.deepEqual(given, ['1 strong: Bear behind', '73 strong: Bear behind'])
})

test('an animal that comes close a second time is said again, once it was only far for ten seconds', () => {
  const again = (far: number) => {
    const rules = new Rules()
    twice(rules, [animal({ name: 'bear', near: true })], -200)
    for (let t = 1; t < far; t++) assert.equal(rules.decide([animal({ name: 'bear' })], [], t * SECOND), null, 'moving away is not news')
    return short(rules.decide([animal({ name: 'bear', near: true })], [], far * SECOND))
  }
  assert.equal(again(9), null)
  assert.equal(again(12), 'strong: Bear behind')
})

test('an alert that had to wait says where the animal is now', () => {
  const rules = new Rules()
  rules.decide([animal({ near: true, side: -1 })], [], -200)
  assert.equal(short(rules.decide([animal({ near: true, side: -1 })], [call()], 0)), 'strong: Call for help')
  for (let t = 1; t < 3; t++) assert.equal(rules.decide([animal({ side: 1 })], [], t * SECOND), null)
  assert.deepEqual(rules.decide([animal({ side: 1 })], [], 3 * SECOND), { level: 'gentle', side: 1, message: 'Animal behind', detail: 'Right, far' })
})

test('the only notice of a new person is not lost while they are still there', () => {
  const rules = new Rules()
  // Three strong alerts in a row, so the notice waits for 9 seconds.
  const bear = (t: number) => (t > 1 ? [animal({ name: 'bear', near: true })] : []), deer = (t: number) => (t > 4 ? [animal({ name: 'deer', near: true })] : [])
  const got: Alert[] = []
  for (let t = 0; t <= 9; t++) {
    const seen = [person({ met: t ? 'familiar' : 'new', side: t < 5 ? -1 : 1 }), ...bear(t), ...deer(t)]
    const alert = rules.decide(seen, t ? [] : [call()], t * SECOND)
    if (alert) got.push(alert)
  }
  assert.deepEqual(got.map(short), ['strong: Call for help', 'strong: Bear behind', 'strong: Deer behind', 'gentle: New person behind'])
  assert.equal(got.at(-1)?.side, 1, 'where they are now')
})

test('that notice also waits longer than it takes to forget someone who left', () => {
  const rules = new Rules()
  const got: string[] = []
  for (let t = 0; t <= 20; t++) {
    // Another animal comes close every 3 seconds, so something else always goes first.
    const name = ['bear', 'monkey', 'deer', 'cattle', 'elephant'][Math.floor(t / 3)]
    const alert = rules.decide([person({ met: t ? 'familiar' : 'new' }), ...(name ? [animal({ name, near: true })] : [])], t ? [] : [call()], t * SECOND)
    if (alert) got.push(alert.message)
  }
  assert.deepEqual(got, ['Call for help', 'Bear behind', 'Monkey behind', 'Deer behind', 'Cattle behind', 'Elephant behind', 'New person behind'])
})

test('two looks may be five seconds apart, and no more', () => {
  const next = (gap: number) => {
    const rules = new Rules(), bear = [animal({ name: 'bear', near: true })]
    rules.decide(bear, [], 0)
    return short(rules.decide(bear, [], gap))
  }
  assert.equal(next(LOOKS_APART), 'strong: Bear behind')
  assert.equal(next(LOOKS_APART + 1), null)
})

test('a waiting notice about a new person keeps its place when others are in view, and is dropped when nobody is', () => {
  const last = (seen: Seen[]) => {
    const rules = new Rules()
    rules.decide([person({ met: 'new', side: -1 })], [call()], 0)
    return [1, 2, 3].map((t) => rules.decide(seen, [], t * SECOND)).at(-1)
  }
  assert.equal(last([person({ side: 1, met: 'familiar' }), person({ side: 0, met: 'familiar' })])?.side, -1)
  const rules = new Rules()
  rules.decide([person({ met: 'new' })], [call()], 0)
  assert.equal(rules.decide([], [], 5 * SECOND + 1), null)
})

test('new people who have to wait share one notice, so nobody is left out', () => {
  const wait = (...later: Seen[][]) => {
    const rules = new Rules()
    rules.decide([], [call()], 0)
    later.forEach((seen, i) => rules.decide(seen, [], (i + 1) * 200))
    return rules.decide(later.at(-1)!.map((s) => ({ ...s, met: 'familiar' as const })), [], 3 * SECOND)
  }
  const left = person({ met: 'new', side: -1 }), right = person({ met: 'new', side: 1, near: true })
  assert.deepEqual(wait([left, right]), { level: 'gentle', side: 0, message: 'New people behind', detail: 'On different sides' })
  assert.deepEqual(wait([left], [{ ...left, met: 'familiar' }, left]), { level: 'gentle', side: -1, message: 'New people behind', detail: 'Left, far' })
  assert.equal(wait([left])?.message, 'New person behind')
  assert.equal(new Rules().decide([left, right], [], 0)?.message, 'New people behind', 'also without waiting')
})

test('someone who had to wait but left does not make the next new person into two', () => {
  const rules = new Rules()
  assert.equal(short(rules.decide([person({ met: 'new' })], [call()], 0)), 'strong: Call for help')
  assert.equal(short(rules.decide([person({ met: 'new' })], [], 5001)), 'gentle: New person behind')
})

test('weak calls after a strong one do not keep the next strong one quiet', () => {
  const rules = new Rules()
  assert.equal(short(rules.decide([], [call()], 0)), 'strong: Call for help')
  for (let t = 1; t <= 10; t++) assert.equal(rules.decide([], [call({ sure: 0.3 })], t * SECOND), null)
  assert.equal(short(rules.decide([], [call()], 11 * SECOND)), 'strong: Call for help')
})

/** When the hiker is told, in seconds, with one look each second. */
const toldAt = (until: number, heard: (t: number) => Heard[], seen: (t: number) => Seen[] = () => []) => {
  const rules = new Rules()
  return Array.from({ length: until + 1 }, (_, t) => ({ t, alert: rules.decide(seen(t), heard(t), t * SECOND) }))
    .flatMap(({ t, alert }) => (alert ? [`${t} ${alert.message}`] : []))
}

test('someone who keeps calling for help is told again every 30 seconds', () => {
  assert.equal(CALL_AGAIN, 30 * SECOND)
  assert.deepEqual(toldAt(75, () => [call()]), ['0 Call for help', '30 Call for help', '60 Call for help'])
  assert.deepEqual(toldAt(35, (t) => (t % 7 ? [] : [call()])), ['0 Call for help', '35 Call for help'], 'at the next call, not in between')
})

test('nobody is told again when the calls stopped, or were only possible or weak', () => {
  assert.deepEqual(toldAt(60, (t) => (t < 29 ? [call()] : [])), ['0 Call for help'])
  assert.deepEqual(toldAt(38, (t) => [call({ sure: t < 29 ? 0.9 : 0.3 })]), ['0 Call for help'], 'the end of the last call')
  assert.deepEqual(toldAt(60, () => [call({ sure: 0.3 })]), ['0 Possible call for help'])
  assert.deepEqual(toldAt(60, () => [], () => [animal({ name: 'bear', near: true })]), ['1 Bear behind'])
})

test('a call that is told again waits for another strong alert, and does not get lost', () => {
  const bear = (t: number) => (t > 27 ? [animal({ name: 'bear', near: true })] : [])
  assert.deepEqual(toldAt(40, () => [call()], bear), ['0 Call for help', '29 Bear behind', '32 Call for help'])
})

test('a call that is told again never holds back a new strong alert', () => {
  /** A close bear from the first of these looks on, and calls all the time. */
  const told = (looks: number[], bearFrom: number, bearUntil = Infinity) => {
    const rules = new Rules()
    return looks.flatMap((t) => {
      const alert = rules.decide(t >= bearFrom && t <= bearUntil ? [animal({ name: 'bear', near: true })] : [], [call()], t * SECOND)
      return alert ? [`${t} ${alert.message}`] : []
    })
  }
  const slow = Array.from({ length: 16 }, (_, i) => Math.round(i * 26) / 10), fast = Array.from({ length: 41 }, (_, i) => i)
  assert.deepEqual(told(slow, 28.6, 31.2), ['0 Call for help', '31.2 Bear behind', '36.4 Call for help'], 'both at once, on a slow device')
  assert.deepEqual(told(fast, 30), ['0 Call for help', '30 Call for help', '31 Bear behind'], 'just after it')
})

test('a call that is told again is a new alert, so it buzzes again', () => {
  const rules = new Rules(), first = rules.decide([], [call()], 0)
  for (let t = 5; t < 30; t += 5) rules.decide([], [call()], t * SECOND)
  assert.notEqual(rules.decide([], [call()], 30 * SECOND), first)
})

test('a weak call does not make a strong one look weaker', () => {
  const rules = new Rules()
  rules.decide([], [call({ side: -1 })], 0)
  rules.decide([], [call({ sure: 0.3, side: 1 })], SECOND)
  assert.equal(short(rules.still(SECOND)), 'strong: Call for help')
})

test('the next alert comes after exactly three seconds, and waits for five at most', () => {
  const next = (wait: number) => {
    const rules = new Rules()
    rules.decide([], [call()], 0)
    rules.decide([person({ met: 'new' })], [], 1)
    return short(rules.decide([], [], wait))
  }
  assert.equal(next(3 * SECOND - 1), null)
  assert.equal(next(3 * SECOND), 'gentle: New person behind')
  assert.equal(next(5 * SECOND + 1), 'gentle: New person behind')
  assert.equal(next(5 * SECOND + 2), null)
})

test('two alerts that are as strong go in the order of the list', () => {
  const rules = new Rules()
  rules.decide([animal()], [], -200)
  const got = [short(rules.decide([person({ met: 'new' }), animal({ name: 'deer' })], null, 0))]
  for (let t = 3; t <= 6; t += 3) {
    rules.decide([person(), animal({ name: 'deer' })], null, t * SECOND - 200)
    got.push(short(rules.decide([person(), animal({ name: 'deer' })], null, t * SECOND)))
  }
  assert.deepEqual(got, ['gentle: Deer behind', 'gentle: Microphone not working', 'gentle: New person behind'])
})

test('it says when it does not know where something is, so no arrow points the wrong way', () => {
  assert.equal(once([], [call()])?.unplaced, true)
  assert.equal(once([], [call({ side: 0 })])?.unplaced, true)
  assert.equal(once([], [call({ side: 1 })])?.unplaced, undefined)
  assert.equal(once([], null)?.unplaced, true)
  assert.equal(once([animal()])?.unplaced, undefined)
})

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
  for (const seen of [[near, far], [far, near]]) {
    assert.deepEqual([once(seen)?.level, once(seen)?.side], ['strong', 1])
    const rules = new Rules()
    for (let t = 0; t < 5; t++) rules.decide(seen, [], t * SECOND)
    assert.equal(rules.still(4 * SECOND)?.side, 1, 'also on the wrist')
  }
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

test('a gentle alert never hides a strong one that is still there', () => {
  const rules = new Rules(), bear = [animal({ near: true, name: 'bear' })]
  twice(rules, bear)
  for (let t = 400; t <= 9000; t += 200) rules.decide(bear, null, t)
  assert.equal(short(rules.still(9000)), 'strong: Bear behind')
  for (let t = 9200; t <= 15_000; t += 200) rules.decide([], null, t)
  assert.equal(short(rules.still(15_000)), 'gentle: Microphone not working')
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
  twice(both, [animal({ name: 'deer' }), animal({ name: 'bear', near: true })])
  assert.equal(both.still(200)?.message, 'Bear behind')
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
