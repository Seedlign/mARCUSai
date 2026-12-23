import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Alert } from '../alert.ts'
import { Rules } from '../rules/rules.ts'
import type { Sighting } from '../vision/boxes.ts'
import type { Group } from '../vision/names.ts'
import { explain, toSeen } from './decide.ts'

const seen = (kind: Sighting['kind'], sure = 0.9, h = 0.6, group?: Group): Sighting =>
  ({ kind, sure, box: { x: 0.85, y: 0.2, w: 0.1, h }, ...(group && { named: { group, sure: 0.8 } }) })
/** What the rules say when two looks in a row show this. */
const alertFor = (...list: Sighting[]) => {
  const rules = new Rules()
  return rules.decide(list.map(toSeen), [], 0) ?? rules.decide(list.map(toSeen), [], 200)
}
const strong: Alert = { level: 'strong', side: -1, message: 'Bear behind', detail: 'Left, close' }

test('a look becomes something the rules understand', () => {
  assert.deepEqual(toSeen(seen('animal', 0.9, 0.6, 'bear')), { kind: 'animal', sure: 0.9, side: -1, near: true, name: 'bear' })
  assert.deepEqual(toSeen(seen('person', 0.7, 0.2)), { kind: 'person', sure: 0.7, side: -1, near: false, name: undefined })
})

test('from a look to an alert: near is strong, far is gentle, a bird and a person are quiet', () => {
  assert.deepEqual(alertFor(seen('animal', 0.9, 0.6, 'bear')), strong)
  assert.equal(alertFor(seen('animal', 0.9, 0.2, 'bear'))?.level, 'gentle')
  assert.equal(alertFor(seen('animal', 0.9, 0.6, 'bird')), null)
  assert.equal(alertFor(seen('person')), null)
})

test('says what it decided and what the hiker feels', () => {
  assert.deepEqual(explain([], strong, true), ['Bear behind. Left, close.', 'Strong buzz on the left.'])
  assert.deepEqual(explain([], { ...strong, side: 1, level: 'gentle' }, true)[1], 'Gentle buzz on the right.')
  assert.deepEqual(explain([], { ...strong, side: 0 }, true)[1], 'Strong buzz on both sides.')
})

test('says why it stays quiet', () => {
  assert.deepEqual(explain([], null, true), ['Already told about this. It says so again only if it gets closer, or leaves and comes back.', 'No new buzz. It stays on the wrist.'])
  assert.deepEqual(explain([seen('animal', 0.3)], null, false), ['Too unsure to warn about.', 'No buzz.'])
  assert.match(explain([seen('person')], null, false)[0], /can't tell new people from familiar ones yet/)
  assert.equal(explain([seen('animal', 0.9, 0.6, 'bird')], null, false)[0], 'A bird. It gives no alert for birds.')
  assert.deepEqual(explain([seen('person'), seen('animal')], null, false), ['Maybe an animal. It waits for a second look.', 'No buzz.'])
  assert.equal(explain([], null, false)[0], 'Nothing to tell.')
})

test('rustling makes it look harder, and it says so', () => {
  const rustle = [{ kind: 'rustle' as const, sure: 0.6 }]
  assert.deepEqual(explain([], null, false, rustle), ['Rustling. It could be the wind, so it looks harder for 5 seconds.', 'No buzz.'])
  assert.equal(explain([seen('animal')], null, false, rustle)[0], 'Maybe an animal. It waits for a second look.')
  assert.equal(explain([], null, false, [{ kind: 'rustle', sure: 0.3 }])[0], 'Nothing to tell.')
})
