import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { END_MS, OLD_MS, OLD_URGENT_MS, RETRY_MS, START_MS, Voice, type Line } from './voice.ts'

type Said = { text: string; voice: unknown; onstart(): void; onend(): void; onerror(): void }
Object.assign(globalThis, { SpeechSynthesisUtterance: class { text: string; constructor(text: string) { this.text = text } } })

const ENGLISH = { lang: 'en-US', localService: true, default: true }
/** A pretend browser voice. `works` false: it never starts. */
function open(voices: object[] = [ENGLISH]) {
  const said: Said[] = [], read: string[] = [], pretend = { works: true, voices, find: () => {} }
  let changes = 0
  const synth = {
    getVoices: () => pretend.voices, cancel: () => {}, addEventListener: (_: string, f: () => void) => { pretend.find = f },
    speak: (s: Said) => { said.push(s); if (pretend.works && s.text) s.onstart() },
  }
  const voice = new Voice(synth as never, (words) => read.push(words), () => { changes++ })
  return { voice, pretend, read, said, words: () => said.map((s) => s.text), end: () => said.at(-1)!.onend(), changes: () => changes }
}
const line = (words: string, more: Partial<Line> = {}): Line => ({ words, about: words, instead: [], urgent: false, lasting: false, ...more })
const urgent = { urgent: true }

beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
})

test('a gentle one waits, and an urgent one goes first', () => {
  const v = open()
  v.voice.say(line('bear', urgent))
  v.voice.say(line('camera', { lasting: true }))
  assert.deepEqual(v.words(), ['bear'])
  mock.timers.tick(5000)
  v.voice.say(line('call', urgent))
  assert.deepEqual(v.words(), ['bear', 'call'])
  v.end(); v.end(); v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'camera', 'bear'])
  assert.deepEqual(v.read, [])
})

test('an answer from one that was cut off changes nothing', () => {
  const v = open()
  v.voice.say(line('bear'))
  v.voice.say(line('call', urgent))
  v.said[0].onend(); v.said[0].onerror()
  assert.deepEqual(v.words(), ['bear', 'call'])
})

test('newer news about the same replaces the old', () => {
  const v = open()
  v.voice.say(line('animal, far', { about: 'animal' }))
  v.voice.say(line('person'))
  v.voice.say(line('animal, close', { ...urgent, about: 'animal' }))
  v.end(); v.end()
  assert.deepEqual(v.words(), ['animal, far', 'animal, close', 'person'])
  // Also when the old one was still waiting.
  v.voice.say(line('call'))
  v.voice.say(line('monkey, far', { about: 'monkey' }))
  v.voice.say(line('monkey, close', { ...urgent, about: 'monkey' }))
  v.end(); v.end()
  assert.deepEqual(v.words().slice(3), ['call', 'monkey, close', 'call'])
})

test('it does not tell where something was a long time ago', () => {
  const v = open()
  v.voice.say(line('call', urgent))
  v.voice.say(line('person'))
  v.voice.say(line('camera', { lasting: true }))
  mock.timers.tick(OLD_MS)
  v.end()
  assert.deepEqual(v.words(), ['call', 'camera'])
})

test('an urgent one gets old too, but not while one other is said', () => {
  const v = open()
  v.voice.say(line('bear', urgent))
  mock.timers.tick(3000)
  v.voice.say(line('call', urgent))
  mock.timers.tick(OLD_URGENT_MS - 3000 - 1)
  v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'bear'])
  v.voice.say(line('deer', urgent))
  mock.timers.tick(1)
  v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'bear', 'deer'])
})

test('one that says it better replaces the others, waiting or cut off', () => {
  const v = open()
  v.voice.say(line('call'))
  v.voice.say(line('nearby'))
  v.voice.say(line('person'))
  v.end()
  v.voice.say(line('animal'))
  v.voice.say(line('bear', { ...urgent, instead: ['nearby', 'animal'] }))
  v.end(); v.end()
  assert.deepEqual(v.words(), ['call', 'nearby', 'bear', 'person'])
})

test('a weaker one does not take the place of an urgent one that waits', () => {
  const v = open()
  v.voice.say(line('animal, close', { ...urgent, about: 'animal' }))
  v.voice.say(line('call', urgent))
  v.voice.say(line('animal, far', { about: 'animal' }))
  v.voice.say(line('monkey, far', { instead: ['animal'] }))
  v.end(); v.end(); v.end()
  assert.deepEqual(v.words(), ['animal, close', 'call', 'monkey, far', 'animal, close'])
})

test('a repeat never makes an alert too old that nobody heard yet', () => {
  const v = open()
  v.voice.say(line('bear', urgent))
  mock.timers.tick(3000)
  v.voice.say(line('person'))
  mock.timers.tick(1800)
  v.voice.say(line('call', urgent))
  mock.timers.tick(6000)
  v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'person'])
  mock.timers.tick(6000)
  v.end()
  assert.equal(v.words().length, 3)
})

test('also when that one comes after the cut', () => {
  const v = open()
  v.voice.say(line('bear', urgent))
  v.voice.say(line('call', urgent))
  v.voice.say(line('person'))
  v.end(); v.end(); v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'person', 'bear'])
})

test('one that was cut off before it made a sound goes first', () => {
  const v = open()
  v.pretend.works = false
  v.voice.say(line('bear', urgent))
  v.voice.say(line('person'))
  v.pretend.works = true
  v.voice.say(line('call', urgent))
  v.end(); v.end(); v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'bear', 'person'])
})

test('one that never starts is tried once more, then read, with all that waits', () => {
  const v = open()
  v.pretend.works = false
  v.voice.say(line('bear', urgent))
  v.voice.say(line('camera', { lasting: true }))
  mock.timers.tick(START_MS)
  assert.equal(v.voice.state, 'ready')
  mock.timers.tick(RETRY_MS)
  assert.deepEqual(v.words(), ['bear', 'bear'])
  assert.deepEqual(v.read, [])
  mock.timers.tick(START_MS)
  assert.deepEqual(v.read, ['bear camera'])
  assert.equal(v.voice.state, 'broken')
  v.voice.say(line('call', urgent))
  assert.deepEqual(v.read, ['bear camera', 'call'])
})

test('one passing error loses nothing', () => {
  const v = open()
  v.voice.say(line('bear'))
  v.said[0].onerror()
  mock.timers.tick(RETRY_MS)
  v.end()
  assert.deepEqual([v.words(), v.read, v.voice.state], [['bear', 'bear'], [], 'ready'])
})

test('something urgent during the wait for a second try is not lost', () => {
  const v = open()
  v.voice.say(line('bear', { lasting: true }))
  v.said[0].onerror()
  v.voice.say(line('call', urgent))
  v.end(); mock.timers.tick(RETRY_MS); v.end()
  assert.deepEqual(v.words(), ['bear', 'call', 'bear'])
})

test('a browser that never tells that it is done does not block the next', () => {
  const v = open()
  v.voice.say(line('bear'))
  v.voice.say(line('camera', { lasting: true }))
  mock.timers.tick(END_MS)
  assert.deepEqual(v.words(), ['bear', 'camera'])
})

test('hush forgets everything and gives a broken voice a new chance', () => {
  const v = open()
  v.pretend.works = false
  v.voice.say(line('bear'))
  for (const ms of [START_MS, RETRY_MS, START_MS]) mock.timers.tick(ms)
  assert.equal(v.voice.state, 'broken')
  v.voice.hush()
  assert.equal(v.voice.state, 'ready')
  v.pretend.works = true
  v.voice.say(line('one')); v.voice.say(line('two'))
  v.voice.hush()
  v.said.at(-1)!.onend()
  assert.deepEqual([v.words().slice(2), v.read], [['one'], ['bear']])
})

test('turning the voice off reads what was not said', () => {
  const v = open()
  v.voice.say(line('bear')); v.voice.say(line('camera'))
  v.voice.handOver()
  assert.deepEqual(v.read, ['bear camera'])
  v.voice.handOver()
  assert.equal(v.read.length, 1)
})

test('only an English voice on the device counts, and it may come later', () => {
  const v = open([{ ...ENGLISH, localService: false }, { ...ENGLISH, lang: 'fil-PH' }])
  assert.equal(v.voice.state, 'none')
  v.voice.say(line('bear'))
  assert.deepEqual([v.words(), v.read], [[], ['bear']])
  v.pretend.voices = [{ ...ENGLISH, lang: 'en_GB' }]
  v.pretend.find()
  assert.equal(v.voice.state, 'ready')
  v.voice.say(line('call'))
  assert.equal((v.said[0].voice as typeof ENGLISH).lang, 'en_GB')
  // It can also go away again.
  v.pretend.voices = []
  v.pretend.find()
  assert.deepEqual([v.read.at(-1), v.voice.state], ['call', 'none'])
})

test('a browser without any voices still gets every alert read', () => {
  const read: string[] = []
  const voice = new Voice(undefined, (w) => read.push(w), () => {})
  voice.say(line('bear')); voice.hush(); voice.unlock()
  assert.deepEqual([read, voice.state], [['bear'], 'none'])
})
