import type { Alert } from '../alert.ts'
import { Rules, type Heard, type Seen } from '../rules/rules.ts'

/** What was seen and heard at one moment of a clip. */
export interface Step {
  /** Milliseconds from the start of the clip. */
  at: number
  seen: Seen[]
  heard: Heard[]
}
export interface Given { at: number; alert: Alert }

const SIDES = { '-1': 'left', '0': 'both sides', '1': 'right' }

/** Every alert the hiker would get. Clip time, not the clock, so the speed of the computer changes nothing. */
export function decideAll(steps: Step[]): Given[] {
  const rules = new Rules()
  return steps.flatMap(({ at, seen, heard }) => {
    const alert = rules.decide(seen, heard, at)
    return alert ? [{ at, alert }] : []
  })
}

export const inWords = (given: Given[]) =>
  given.map(({ at, alert: a }) => `${at / 1000} s ${a.level}, ${SIDES[a.side]}: ${a.message}. ${a.detail}`).join(' | ') || 'Nothing'

/** Reads what `inWords` wrote: when each alert came, how strong it was, and what it said. */
export const fromWords = (words: string): { at: number; level: string; message: string }[] =>
  [...words.matchAll(/(?:^| \| )(\d+(?:\.\d+)?) s (gentle|strong), [^:|]+: ([^.|]+)\./g)].map(([, at, level, message]) => ({ at: Number(at), level, message }))

/** Seconds from `starts` to the first alert after it, or null if there was none. */
export function waited(given: Given[], starts: number): number | null {
  const from = Math.round(starts * 1000), first = given.find((g) => g.at >= from)
  return first ? (first.at - from) / 1000 : null
}
