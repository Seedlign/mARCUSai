import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Rules } from '../rules/rules.ts'
import { RATE, WINDOW, forHiker, fromOurs, fromReady, lastSecond, readSettings, withSide } from './sounds.ts'

const tone = (loud: number, step = 5, length = 1600) => Float32Array.from({ length }, (_, i) => loud * Math.sin(i / step))
/** YAMNet's answer: a score for each of its 521 names. */
const ready = (scores: Record<number, number>) => Float32Array.from({ length: 521 }, (_, i) => scores[i] ?? 0)
const SPEECH = 0, SHOUT = 6, SCREAM = 11, LAUGH = 13, BIRD = 106, LEAVES = 278, THUNDER = 281, WHISTLE = 396
const near = (heard: { kind: string; sure: number }[]) => heard.map((h) => [h.kind, Math.round(h.sure * 100)])

test('a scream, a shout and a whistle are calls for help', () => {
  for (const sound of [SCREAM, SHOUT, WHISTLE]) assert.deepEqual(near(fromReady(ready({ [sound]: 0.8, [SPEECH]: 0.9 }))), [['distress', 80]])
})

test('talking, laughing, thunder and birds are not', () => {
  assert.deepEqual(fromReady(ready({ [SPEECH]: 1 })), [])
  assert.deepEqual(fromReady(ready({ [LAUGH]: 0.9, [SCREAM]: 0.6 })), [])
  assert.deepEqual(fromReady(ready({ [THUNDER]: 0.7, [SHOUT]: 0.4 })), [])
  assert.deepEqual(fromReady(ready({ [BIRD]: 0.7, [WHISTLE]: 0.6 })), [])
})

test('a scream is still a call when a bird sings louder, and a whistle when friends laugh', () => {
  assert.deepEqual(near(fromReady(ready({ [BIRD]: 0.9, [SCREAM]: 0.6 }))), [['distress', 60]])
  assert.deepEqual(near(fromReady(ready({ [LAUGH]: 0.9, [WHISTLE]: 0.6 }))), [['distress', 60]])
})

test('a very clear call that sounds even more like something else is a possible call, not nothing', () => {
  for (const scores of [{ [LAUGH]: 0.95, [SCREAM]: 0.8 }, { [BIRD]: 0.95, [WHISTLE]: 0.9 }]) {
    assert.equal(new Rules().decide([], fromReady(ready(scores)), 0)?.message, 'Possible call for help')
  }
  assert.deepEqual(fromReady(ready({ [LAUGH]: 0.95, [SCREAM]: 0.79 })), [])
})

test('a very weak guess is not even a possible call', () => {
  assert.deepEqual(fromReady(ready({ [SCREAM]: 0.1 })), [])
  assert.deepEqual(near(fromReady(ready({ [SCREAM]: 0.3 }))), [['distress', 30]])
})

test('hears rustling, also together with a call', () => {
  assert.deepEqual(near(fromReady(ready({ [LEAVES]: 0.6 }))), [['rustle', 60]])
  assert.deepEqual(near(fromReady(ready({ [LEAVES]: 0.6, [SCREAM]: 0.7 }))), [['distress', 70], ['rustle', 60]])
})

test('an answer of the wrong size is a mistake', () => {
  assert.throws(() => fromReady(new Float32Array(3)), /521/)
})

const silent = ready({})
const settings = { sounds: ['other', 'distress', 'rustle'], possibleFrom: 0.3 }

test('our own model: takes what it is sure enough about, in its own order', () => {
  const s = readSettings(settings)
  assert.deepEqual(near(fromOurs([0.1, 0.85, 0.05], s, silent)), [['distress', 85]])
  assert.deepEqual(near(fromOurs([0.2, 0.4, 0.4], s, silent)), [['distress', 40], ['rustle', 40]])
  assert.deepEqual(fromOurs([0.75, 0.2, 0.05], s, silent), [])
})

test('our own model has never heard a whistle, so YAMNet still listens for those', () => {
  const s = readSettings(settings), nothing = [0.98, 0.01, 0.01]
  assert.deepEqual(near(fromOurs(nothing, s, ready({ [WHISTLE]: 0.9 }))), [['distress', 90]])
  assert.deepEqual(fromOurs(nothing, s, ready({ [BIRD]: 0.7, [WHISTLE]: 0.6 })), [])
  assert.deepEqual(fromOurs(nothing, s, ready({ [WHISTLE]: 0.2 })), [])
  // The surer of the two counts, once.
  assert.deepEqual(near(fromOurs([0.1, 0.85, 0.05], s, ready({ [WHISTLE]: 0.6 }))), [['distress', 85]])
})

test('our own model decides about voices and leaves, not YAMNet', () => {
  assert.deepEqual(fromOurs([0.98, 0.01, 0.01], readSettings(settings), ready({ [SCREAM]: 0.9, [LEAVES]: 0.9 })), [])
})

test('our own model: a wrong file or answer says what is wrong', () => {
  assert.throws(() => readSettings(null), /sounds/)
  assert.throws(() => readSettings({ ...settings, sounds: ['distress', 'rustle'] }), /sounds/)
  assert.throws(() => readSettings({ ...settings, sounds: ['distress', 'distress', 'other'] }), /sounds/)
  assert.throws(() => readSettings({ ...settings, possibleFrom: 0 }), /possibleFrom/)
  assert.throws(() => readSettings({ ...settings, possibleFrom: 0.6 }), /possibleFrom/)
  const s = readSettings(settings)
  assert.throws(() => fromOurs([0.5, 0.5], s, silent), /3 scores/)
  assert.throws(() => fromOurs([2.1, -1, 0.3], s, silent), /softmax/)
  assert.throws(() => fromOurs([NaN, 0.5, 0.5], s, silent), /softmax/)
})

test('the clip looks backwards, so its left channel is on the right of the hiker', () => {
  const left = tone(0.8), right = tone(0.2, 7)
  assert.deepEqual(forHiker([left, right]), [right, left])
  assert.equal(withSide([{ kind: 'distress', sure: 0.9 }], forHiker([left, right]))[0].side, 1)
})

test('two channels that are really one give no side', () => {
  const sound = tone(0.8)
  assert.equal(forHiker([sound]).length, 1)
  assert.equal(forHiker([sound, sound.slice()]).length, 1, 'the same twice')
  assert.deepEqual(forHiker([sound, new Float32Array(1600)]), [sound], 'only the left one works')
  assert.deepEqual(forHiker([new Float32Array(1600), sound]), [sound], 'only the right one works')
  assert.equal(forHiker([new Float32Array(1600), new Float32Array(1600)]).length, 1, 'silence')
  assert.equal('side' in withSide([{ kind: 'distress', sure: 0.9 }], [sound])[0], false)
})

test('a low rumble on one side does not hide on which side the call is', () => {
  const wave = (loud: number, hz: number) => Float32Array.from({ length: RATE / 2 }, (_, i) => loud * Math.sin((2 * Math.PI * hz * i) / RATE))
  const mix = (a: Float32Array, b: Float32Array) => a.map((v, i) => v + b[i])
  const side = (left: Float32Array, right: Float32Array) => withSide([{ kind: 'distress', sure: 0.9 }], [left, right])[0].side
  for (const hz of [1000, 3000]) assert.equal(side(mix(wave(0.3, hz), wave(0.05, 60)), mix(wave(0.1, hz), wave(0.5, 60))), -1)
  assert.equal(side(wave(0.3, 1000), wave(0.3, 1000)), 0)
})

test('the last second is always as long as the model needs', () => {
  const sound = Float32Array.from({ length: 20_000 }, (_, i) => i + 1)
  const [middle] = lastSecond([sound], 18_000)
  assert.deepEqual([middle.length, middle[0], middle.at(-1)], [WINDOW, 18_000 - WINDOW + 1, 18_000])
  const [start] = lastSecond([sound], 100)
  assert.deepEqual([start.length, start.at(-101), start.at(-100), start.at(-1)], [WINDOW, 0, 1, 100])
  const [end] = lastSecond([sound], 20_010)
  assert.deepEqual([end.length, end.at(-11), end.at(-10)], [WINDOW, 20_000, 0])
  assert.deepEqual([...new Set(lastSecond([sound], 0)[0])], [0])
})

test('a call for help is a strong alert with nobody in view, and rustling alone is nothing', () => {
  const alert = new Rules().decide([], withSide(fromReady(ready({ [SCREAM]: 0.8 })), [tone(0.8)]), 0)
  assert.deepEqual([alert?.level, alert?.message, alert?.detail], ['strong', 'Call for help', 'Nearby. Nobody seen yet'])
  assert.equal(new Rules().decide([], fromReady(ready({ [LEAVES]: 0.9 })), 0), null)
})

test('the settings that come with our own model are ones the site accepts', () => {
  readSettings(JSON.parse(readFileSync(new URL('./model/listener.json', import.meta.url), 'utf8')))
})
