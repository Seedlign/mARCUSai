import type { Heard, Seen } from './rules.ts'

// The simple alarms our AI has to beat. They use no AI, and the same rules decide what the hiker gets.
// Starting values. Change them on practice clips only, and never after the trials start.
/** Average loudness, where 1 is the loudest a recording can hold. */
const LOUD = 0.1
/** One channel must be this many times louder than the other to give a side. */
const ONE_SIDED = 1.4
/** How much a dot must change, out of 255. */
const CHANGED = 30
/** The share of the picture that must change. */
const MOVED = 0.01
/** A share this big counts as near. */
const MOVED_A_LOT = 0.15

const levelOf = (channel: Float32Array) => (channel.length ? Math.sqrt(channel.reduce((sum, v) => sum + v * v, 0) / channel.length) : 0)

/** Which side is clearly louder, or 0. */
export function sideOf(left: Float32Array, right: Float32Array): -1 | 0 | 1 {
  const l = levelOf(left), r = levelOf(right)
  return l > r * ONE_SIDED ? -1 : r > l * ONE_SIDED ? 1 : 0
}

/** Anything loud is a call for help. Give it one channel, or the hiker's left and right. */
export function loudness(channels: Float32Array[]): Heard[] {
  if (Math.max(...channels.map(levelOf)) < LOUD) return []
  const [left, right] = channels
  return [{ kind: 'distress', sure: 1, ...(right && { side: sideOf(left, right) }) }]
}

/** Anything that moves is an animal. Compares two grey pictures from the rear camera, one byte for each dot. */
export function motion(before: Uint8Array, now: Uint8Array, width: number): Seen[] {
  if (before.length !== now.length) throw new Error('Both pictures must have the same size')
  let changed = 0, across = 0
  for (let i = 0; i < now.length; i++) {
    if (Math.abs(now[i] - before[i]) < CHANGED) continue
    changed++
    across += (i % width) + 0.5
  }
  const share = changed / now.length
  if (!(share >= MOVED)) return []
  // The camera looks backwards, so the left of the picture is on the hiker's right.
  const offset = 1 - (2 * across) / changed / width
  return [{ kind: 'animal', sure: 1, side: Math.abs(offset) < 1 / 3 ? 0 : offset < 0 ? -1 : 1, near: share >= MOVED_A_LOT }]
}
