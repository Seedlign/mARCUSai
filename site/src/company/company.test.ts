import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Clothes } from './clothes.ts'
import { Company } from './company.ts'

/** Clothes made of a few colours, as shares that add up to 1. */
const wears = (...shares: number[]): Clothes => ({ top: Float32Array.from({ length: 6 }, (_, i) => shares[i] ?? 0) })
const ANA = wears(1), BEN = wears(0, 1), CAM = wears(0, 0, 1)
/** The same people looked at `times` times, five times a second. Gives the answers of each look. */
const looks = (company: Company, people: (Clothes | undefined)[], from = 0, times = 3) => Array.from({ length: times }, (_, i) => company.meet(people, from + i * 200))

test('someone new is new once, after three looks, and then familiar', () => {
  assert.deepEqual(looks(new Company(), [ANA], 0, 5), [[undefined], [undefined], ['new'], ['familiar'], ['familiar']])
})

test('someone who leaves and comes back is still familiar, and someone else is new', () => {
  const company = new Company()
  looks(company, [ANA])
  looks(company, [], 1000)
  assert.deepEqual(company.meet([ANA], 3_600_000), ['familiar'])
  assert.deepEqual(looks(company, [ANA, BEN], 3_601_000).at(-1), ['familiar', 'new'])
  assert.deepEqual(company.meet([BEN, ANA], 3_700_000), ['familiar', 'familiar'])
})

test('two new people at once are both new', () => {
  assert.deepEqual(looks(new Company(), [ANA, BEN]).at(-1), ['new', 'new'])
})

test('someone dressed like a person it knows gets no answer beside them', () => {
  const company = new Company()
  looks(company, [ANA])
  assert.deepEqual(looks(company, [ANA, ANA], 1000).at(-1)!.sort(), ['familiar', undefined])
  const both = new Company()
  assert.deepEqual(looks(both, [ANA, ANA]).at(-1), ['new', 'new'])
})

test('the best match goes first when clothes are a little alike', () => {
  const company = new Company(), alike = wears(0.4, 0.6)
  looks(company, [ANA, alike])
  assert.deepEqual(company.meet([wears(0.65, 0.35), ANA], 1000), ['familiar', 'familiar'])
})

test('one odd look is not a new person', () => {
  const company = new Company()
  looks(company, [ANA])
  assert.deepEqual(company.meet([BEN], 1000), [undefined])
  assert.deepEqual(company.meet([ANA], 1200), ['familiar'])
  // Too long ago to count together.
  assert.deepEqual(looks(company, [BEN], 9000), [[undefined], [undefined], ['new']])
})

test('looks on a slow device still count together, with up to six seconds between them', () => {
  const met = (gap: number) => { const company = new Company(); return [0, 1, 2].map((i) => company.meet([ANA], i * gap)[0]).at(-1) }
  assert.equal(met(6000), 'new')
  assert.equal(met(6001), undefined)
})

test('clothes that are neither the same nor clearly others give no answer', () => {
  const company = new Company()
  looks(company, [ANA])
  assert.deepEqual(looks(company, [wears(0.48, 0.52)], 1000).flat(), [undefined, undefined, undefined])
  assert.deepEqual(looks(company, [wears(0.4, 0.6)], 5000).at(-1), ['new'])
})

test('it learns how someone looks from another side', () => {
  const company = new Company(), side = wears(0.6, 0.4), back = wears(0.2, 0.8)
  looks(company, [ANA])
  assert.deepEqual(company.meet([side], 1000), ['familiar'])
  assert.deepEqual(company.meet([back], 1200), ['familiar'], 'close to the side view, far from the front view')
})

test('someone whose clothes cannot be seen gets no answer', () => {
  assert.deepEqual(looks(new Company(), [undefined, ANA]).at(-1), [undefined, 'new'])
  assert.deepEqual(new Company().meet([], 0), [])
})

test('a new hike remembers nobody', () => {
  looks(new Company(), [CAM])
  assert.deepEqual(new Company().meet([CAM], 1000), [undefined])
})
