import { sideOf } from '../rules/alarms.ts'
import type { Heard } from '../rules/rules.ts'

/** Samples a second, and how many samples the model takes: 0.975 seconds. */
export const RATE = 16_000
export const WINDOW = 15_600
/** Listens this often, so a sound at the edge of one listen is in the middle of the next. */
export const EVERY_MS = 400

type Found = Pick<Heard, 'kind' | 'sure'>

// YAMNet's own names, by their number in its list. They stand in until our own model is trained (#13).
/** Shout, yell, screaming, whistling, whistle. */
const CALLS = [6, 9, 11, 35, 396]
/** Six kinds of laughter, birds, thunder. A call that is less likely than one of these is not a call. */
const NOT_CALLS = [13, 14, 15, 16, 17, 18, 106, 107, 108, 280, 281]
/** Rustling leaves, rustle. */
const RUSTLES = [278, 481]
const NAMES = 521
// Starting value. Change it on practice sounds only, and never after the trials start.
/** Below this it isn't even a possible call. */
const POSSIBLE = 0.25

/** What YAMNet's 521 scores mean for the hiker. */
export function fromReady(scores: ArrayLike<number>): Found[] {
  if (scores.length !== NAMES) throw new Error(`YAMNet gave ${scores.length} scores instead of ${NAMES}`)
  const best = (names: number[]) => Math.max(...names.map((i) => scores[i]))
  const call = best(CALLS), rustle = best(RUSTLES)
  return [
    ...(call >= POSSIBLE && call > best(NOT_CALLS) ? [{ kind: 'distress' as const, sure: call }] : []),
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

/** What our own model's scores mean for the hiker. */
export function fromOurs(output: ArrayLike<number>, { sounds, possibleFrom }: Settings): Found[] {
  const scores = Array.from(output)
  if (scores.length !== sounds.length) throw new Error(`The listener must give ${sounds.length} scores, not ${scores.length}`)
  const sum = scores.reduce((a, b) => a + b)
  if (!(scores.every((n) => n >= 0) && Math.abs(sum - 1) < 0.01)) throw new Error("The listener's scores must be 0 or more and add up to 1. Is the softmax missing?")
  return sounds.map((kind, i) => ({ kind, sure: scores[i] })).filter((f) => f.kind !== 'other' && f.sure >= possibleFrom)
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

/** Adds the side, only when there are two channels. */
export function withSide(found: Found[], [left, right]: Float32Array[]): Heard[] {
  return right ? found.map((f) => ({ ...f, side: sideOf(left, right) })) : found
}
