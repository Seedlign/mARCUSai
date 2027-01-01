import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Alert } from '../alert.ts'
import { Company } from '../company/company.ts'
import { Rules, type Heard, type Seen } from '../rules/rules.ts'
import type { Sighting } from '../vision/boxes.ts'
import type { Group } from '../vision/names.ts'
import { Holder, explain, spoken, toSeen } from './decide.ts'

const seen = (kind: Sighting['kind'], sure = 0.9, h = 0.6, group?: Group): Sighting =>
  ({ kind, sure, box: { x: 0.85, y: 0.2, w: 0.1, h }, ...(group && { named: { group, sure: 0.8 } }) })
/** What the rules say when two looks in a row show this. */
const alertFor = (...list: Sighting[]) => {
  const rules = new Rules(), company = new Company()
  return rules.decide(toSeen(list, company, 0), [], 0) ?? rules.decide(toSeen(list, company, 200), [], 200)
}
/** What `explain` says about one look, with everyone met or not. */
const why = (list: Sighting[], buzz: Alert | null, shown: Alert | null, heard?: Heard[], met?: Seen['met']) =>
  explain(toSeen(list, new Company(), 0).map((s) => ({ ...s, met })), { buzz, shown }, heard)
const strong: Alert = { level: 'strong', side: -1, message: 'Bear behind', detail: 'Left, close' }

test('a look becomes something the rules understand', () => {
  assert.deepEqual(toSeen([seen('animal', 0.9, 0.6, 'bear')], new Company(), 0), [{ kind: 'animal', sure: 0.9, side: -1, near: true, name: 'bear', met: undefined }])
  assert.deepEqual(toSeen([seen('person', 0.7, 0.2)], new Company(), 0), [{ kind: 'person', sure: 0.7, side: -1, near: false, name: undefined, met: undefined }])
})

test('an animal that is still being named is passed on as that', () => {
  assert.equal(toSeen([{ ...seen('animal'), checking: true }], new Company(), 0)[0].checking, true)
})

test('from a look to an alert: near is strong, far is gentle, a bird and a person nobody checked are quiet', () => {
  assert.deepEqual(alertFor(seen('animal', 0.9, 0.6, 'bear')), strong)
  assert.equal(alertFor(seen('animal', 0.9, 0.2, 'bear'))?.level, 'gentle')
  assert.equal(alertFor(seen('animal', 0.9, 0.6, 'bird')), null)
  assert.equal(alertFor(seen('person')), null)
})

test('says what it decided and what the hiker feels', () => {
  assert.deepEqual(why([], strong, strong), ['Bear behind. Left, close.', 'Strong alert on the left.'])
  assert.deepEqual(why([], { ...strong, side: 1, level: 'gentle' }, strong)[1], 'Gentle alert on the right.')
  assert.deepEqual(why([], { ...strong, side: 0 }, strong)[1], 'Strong alert on both sides.')
})

test('says why it stays quiet', () => {
  assert.deepEqual(why([], null, strong), ['Already told: Bear behind. It tells you again only if this gets stronger, or stops and comes back.', 'No new alert.'])
  const call = (sure: number) => new Rules().decide([], [{ kind: 'distress', sure }], 0)
  assert.equal(why([], null, call(0.9))[0], 'Already told: Call for help. It tells you again if the calls go on for 30 seconds, or stop and come back.')
  assert.match(why([], null, call(0.4))[0], /^Already told: Possible call for help. It tells you again only if this gets stronger/)
  assert.deepEqual(why([seen('animal', 0.3)], null, null), ['Too unsure to warn about.', 'No alert.'])
  assert.equal(why([seen('animal', 0.9, 0.6, 'bird')], null, null)[0], 'A bird. It gives no alert for birds.')
  assert.deepEqual(why([seen('person'), seen('animal')], null, null), ['Maybe an animal. It waits for a second look.', 'No alert.'])
  assert.equal(why([], null, null)[0], 'Nothing to tell.')
})

test('rustling makes it look harder, and it says so', () => {
  const rustle = [{ kind: 'rustle' as const, sure: 0.6 }]
  assert.deepEqual(why([], null, null, rustle), ['Rustling. It could be the wind, so it looks harder for 5 seconds.', 'No alert.'])
  assert.equal(why([seen('animal')], null, null, rustle)[0], 'Maybe an animal. It waits for a second look.')
  assert.equal(why([], null, null, [{ kind: 'rustle', sure: 0.3 }])[0], 'Nothing to tell.')
})

test('someone new gives one gentle notice, and is quiet after that, even close by or back later', () => {
  const rules = new Rules(), company = new Company()
  const colour = new Float32Array(4)
  colour[1] = 1
  const at = (now: number, h: number) => rules.decide(toSeen([{ ...seen('person', 0.9, h), clothes: { top: colour } }], company, now), [], now)
  assert.deepEqual([at(0, 0.2), at(200, 0.2)], [null, null])
  assert.deepEqual(at(400, 0.2), { level: 'gentle', side: -1, message: 'New person behind', detail: 'Left, far' })
  for (const now of [600, 5000, 9000]) assert.equal(at(now, 0.6), null)
  assert.equal(at(600_000, 0.6), null)
})

test('says what it knows about people', () => {
  assert.deepEqual(why([seen('person')], null, null), ["Someone. It can't tell yet if they are new.", 'No alert.'])
  const before = 'Someone it has seen before, by the colours of their clothes. It stays quiet.'
  assert.deepEqual(why([seen('person')], null, null, [], 'familiar'), [before, 'No alert.'])
  // The words follow what is on the wrist.
  const person: Alert = { level: 'gentle', side: 0, message: 'New person behind', detail: 'Far' }
  assert.deepEqual(why([seen('person')], null, person, [], 'familiar'), [before, 'No new alert.'])
  assert.deepEqual(why([seen('person')], null, person), ["Someone. It can't tell yet if they are new.", 'No new alert.'])
  assert.match(why([seen('person')], null, strong, [], 'familiar')[0], /^Already told/)
})

test('with a bird in view it still says what it knows about the person', () => {
  const inView = (met?: Seen['met']): Seen[] => [{ kind: 'person', sure: 0.9, side: 0, near: true, met }, { kind: 'animal', sure: 0.9, side: 0, near: true, name: 'bird' }]
  assert.match(explain(inView('familiar'), { buzz: null, shown: null })[0], /^Someone it has seen before/)
  assert.match(explain(inView(), { buzz: null, shown: null })[0], /^Someone. It can't tell yet/)
})

test('an alert stays as it was given while it buzzes, then the wrist follows the animal', () => {
  const rules = new Rules(), holder = new Holder(), bear = (near: boolean): Seen => ({ kind: 'animal', sure: 0.9, side: near ? -1 : 1, near, name: 'bear' })
  const look = (near: boolean, at: number) => holder.now(rules.decide([bear(near)], [], at), rules.still(at), at)
  assert.deepEqual(look(true, 0), { buzz: null, shown: null })
  assert.deepEqual(look(true, 200), { buzz: strong, shown: strong })
  assert.deepEqual(look(false, 3199), { buzz: strong, shown: strong })
  assert.deepEqual(look(false, 3200), { buzz: null, shown: { level: 'gentle', side: 1, message: 'Bear behind', detail: 'Right, far' } })
})

test('an alert that had to wait gets its full time on the wrist, even when the animal has just left', () => {
  const holder = new Holder()
  assert.deepEqual(holder.now(strong, null, 0), { buzz: strong, shown: strong })
  assert.deepEqual(holder.now(null, null, 2999), { buzz: strong, shown: strong })
  assert.deepEqual(holder.now(null, null, 3000), { buzz: null, shown: null })
})

test('a screen reader gets the whole alert, with how strong it is', () => {
  assert.equal(spoken(strong), 'Bear behind. Left, close. Strong alert.')
})
