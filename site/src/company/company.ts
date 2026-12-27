import { difference, type Clothes } from './clothes.ts'

// Starting values, measured on one practice clip of a busy park. Change them on practice clips only, and never after the trials start.
/** Clothes that differ less than this are the same person's. */
const SAME = 0.5
/** Clothes that differ more than this from everyone's are someone new. In between, it can't tell, so it stays quiet. */
const OTHER = 0.55
/** Someone counts as new after this many looks. One look can be blurred, or half behind someone else. */
const LOOKS = 3
/** Not seen for this long, in milliseconds, and the count starts again. A slow device needs almost 3 seconds for one look. */
const WAIT = 6000
/** How many different looks at one person it keeps: from the front, from the side, in the shade. */
const SIDES = 8
/** A look at someone it knows is worth keeping only if it differs this much from the others. */
const FRESH = 0.3

export type Met = 'new' | 'familiar'
interface Person { looks: Clothes[]; count: number; at: number }

const nearest = (clothes: Clothes, { looks }: Person) => Math.min(...looks.map((l) => difference(clothes, l)))

/**
 * Remembers people by the colours of their clothes, for one hike (ADR-0004). It never looks at faces.
 * All of it is in memory and nothing is saved, so it's gone when the page closes. Use a new one for each hike or clip.
 */
export class Company {
  private known: Person[] = []
  private maybe: Person[] = []

  /**
   * One answer for each person in this look: 'new' once, then 'familiar'. Nothing while it isn't sure yet.
   * `now` is in milliseconds, as for the rules.
   */
  meet(people: (Clothes | undefined)[], now: number): (Met | undefined)[] {
    this.maybe = this.maybe.filter((p) => now - p.at <= WAIT)
    const met: (Met | undefined)[] = people.map(() => undefined)
    this.pair(people, this.known, (i, person, off) => {
      met[i] = 'familiar'
      if (off > FRESH && person.looks.length < SIDES) person.looks.push(people[i]!)
    })
    const strangers = people.map((c, i) => (c && !met[i] && this.known.every((p) => nearest(c, p) > OTHER) ? c : undefined))
    const seen = new Set<number>()
    this.pair(strangers, this.maybe, (i, person) => {
      seen.add(i)
      person.looks.push(strangers[i]!)
      person.at = now
      if (++person.count < LOOKS) return
      met[i] = 'new'
      this.known.push(person)
    })
    strangers.forEach((c, i) => { if (c && !seen.has(i)) this.maybe.push({ looks: [c], count: 1, at: now }) })
    return met
  }

  /** Pairs everyone in this look with someone in the list, best match first. One person can't be in two places. */
  private pair(people: (Clothes | undefined)[], list: Person[], found: (i: number, person: Person, off: number) => void) {
    const pairs = people.flatMap((c, i) => (c ? list.map((person) => ({ i, person, off: nearest(c, person) })) : []))
    const taken = new Set<number | Person>()
    for (const { i, person, off } of pairs.sort((a, b) => a.off - b.off)) {
      if (off >= SAME || taken.has(i) || taken.has(person)) continue
      taken.add(i).add(person)
      found(i, person, off)
    }
  }
}
