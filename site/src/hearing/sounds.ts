import { sideOf } from '../rules/alarms.ts'
import { SURE, type Heard } from '../rules/rules.ts'

/** Samples a second, and how many samples the model takes: 0.975 seconds. */
export const RATE = 16_000
export const WINDOW = 15_600
/** Listens this often, so a sound at the edge of one listen is in the middle of the next. */
export const EVERY_MS = 400

type Found = Pick<Heard, 'kind' | 'sure'>

// YAMNet's own names, by their number in its list. Without our own model they decide everything, with it only whistles.
// Each kind of call comes with the sounds it is mixed up with. A bird can sound like a whistle, but not like a scream.
/** Shout, yell, screaming. Six kinds of laughter, thunder. */
const VOICE = { call: [6, 9, 11], other: [13, 14, 15, 16, 17, 18, 280, 281] }
/** Whistling, whistle. Birds. */
const WHISTLE = { call: [35, 396], other: [106, 107, 108] }
/** Rustling leaves, rustle. */
const RUSTLES = [278, 481]
const NAMES = 521
// Starting values. Change them on practice sounds only, and never after the trials start.
/** Below this it isn't even a possible call. */
const POSSIBLE = 0.25
/** From here on it stays a possible call, even when it sounds more like something else. */
const TOO_CLEAR_TO_DROP = 0.8
/** The surest a call can be that is only possible. */
const UNSURE = SURE - 0.01

const best = (scores: ArrayLike<number>, names: number[]) => Math.max(...names.map((i) => scores[i]))
/** How sure YAMNet is of a call. */
function sureOf(scores: ArrayLike<number>, { call, other }: typeof VOICE) {
  if (scores.length !== NAMES) throw new Error(`YAMNet gave ${scores.length} scores instead of ${NAMES}`)
  const sure = best(scores, call)
  return sure > best(scores, other) ? sure : sure >= TOO_CLEAR_TO_DROP ? UNSURE : 0
}

/** What YAMNet's 521 scores mean for the hiker. */
export function fromReady(scores: ArrayLike<number>): Found[] {
  const call = Math.max(sureOf(scores, VOICE), sureOf(scores, WHISTLE)), rustle = best(scores, RUSTLES)
  return [
    ...(call >= POSSIBLE ? [{ kind: 'distress' as const, sure: call }] : []),
    ...(rustle >= POSSIBLE ? [{ kind: 'rustle' as const, sure: rustle }] : []),
  ]
}

/** listener.json, which comes with our own model. docs/listener.md explains each part. */
export interface Settings { sounds: Heard['kind'][]; possibleFrom: number }

export function readSettings(file: unknown): Settings {
  const s = (file ?? {}) as Settings
  if (!Array.isArray(s.sounds) || [...s.sounds].sort().join() !== 'distress,other,rustle') throw new Error('listener.json: sounds must be "distress", "rustle" and "other", in the order of the scores')
  if (!(s.possibleFrom > 0 && s.possibleFrom <= 0.5)) throw new Error('listener.json: possibleFrom must be above 0 and at most 0.5')
  return s
}

/** What our own model's scores mean for the hiker. It never learned what a whistle is, so for those YAMNet's scores still count. */
export function fromOurs(output: ArrayLike<number>, { sounds, possibleFrom }: Settings, ready: ArrayLike<number>): Found[] {
  const scores = Array.from(output)
  if (scores.length !== sounds.length) throw new Error(`The listener must give ${sounds.length} scores, not ${scores.length}`)
  const sum = scores.reduce((a, b) => a + b)
  if (!(scores.every((n) => n >= 0) && Math.abs(sum - 1) < 0.01)) throw new Error("The listener's scores must be 0 or more and add up to 1. Is the softmax missing?")
  const whistle = sureOf(ready, WHISTLE)
  return sounds.flatMap((kind, i) => {
    const called = kind === 'distress' && whistle >= POSSIBLE && whistle > scores[i]
    return kind !== 'other' && (called || scores[i] >= possibleFrom) ? [{ kind, sure: called ? whistle : scores[i] }] : []
  })
}

/** Two channels closer than this are really one. It is a share of their energy, so it works for loud and quiet sounds. */
const SAME = 1e-4
const energy = (channel: Float32Array) => channel.reduce((sum, v) => sum + v * v, 0)

/**
 * From a recording made by the clip to what is on the hiker's left, then right.
 * The clip looks backwards, so its left is the hiker's right. Many recordings hold one channel twice, or one that is empty. Those have no sides.
 */
export function forHiker([left, right]: Float32Array[]): Float32Array[] {
  if (!right) return [left]
  const l = energy(left), r = energy(right)
  if (r <= l * SAME) return [left]
  if (l <= r * SAME) return [right]
  const apart = left.reduce((sum, v, i) => sum + (v - right[i]) ** 2, 0)
  return apart <= (l + r) * SAME ? [left] : [right, left]
}

/** What the model listens to: the last second before `end`, a place in the recording. Silence where there is no sound. */
export const lastSecond = (channels: Float32Array[], end: number) => channels.map((channel) => {
  const sound = new Float32Array(WINDOW), start = end - WINDOW
  sound.set(channel.subarray(Math.max(0, start), Math.max(0, end)), Math.max(0, -start))
  return sound
})

/** Calls and whistles are higher than this, in Hz. Wind, thunder and footsteps are mostly lower, and say nothing about the side of a call. */
const HIGH = 500
/** Only the high part of a sound: the same simple filter, twice. */
export function high(channel: Float32Array): Float32Array {
  const keep = 1 / (1 + (2 * Math.PI * HIGH) / RATE)
  let sound = channel
  for (let twice = 0; twice < 2; twice++) {
    let last = 0
    sound = sound.map((v, i, all) => (last = i ? keep * (last + v - all[i - 1]) : 0))
  }
  return sound
}

/** Adds the side, only when there are two channels. */
export function withSide(found: Found[], [left, right]: Float32Array[]): Heard[] {
  return right && found.length ? found.map((f) => ({ ...f, side: sideOf(high(left), high(right)) })) : found
}
