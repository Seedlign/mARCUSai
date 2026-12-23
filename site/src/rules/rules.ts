import type { Alert } from '../alert.ts'

/** Something seen behind the hiker, by our AI or by the simple motion alarm. */
export interface Seen {
  kind: 'animal' | 'person'
  /** 0 to 1. */
  sure: number
  /** For the hiker: -1 left, 0 straight behind, 1 right. */
  side: -1 | 0 | 1
  near: boolean
  /** The animal's name, only when it's sure. */
  name?: string
  /** 'new' once for each person, the first time they are seen. Leave it out if nobody checked. */
  met?: 'new' | 'familiar'
}

/** Something heard, by our AI or by the simple loudness alarm. */
export interface Heard {
  kind: 'distress' | 'rustle' | 'other'
  /** 0 to 1. */
  sure: number
  /** Only when the sound has two channels. 0 is as loud on both sides, so it could be ahead or behind. */
  side?: -1 | 0 | 1
}

// Starting values. Change them on practice clips only, and never after the trials start.
/** From here on we believe it. Below it, a call is "possible" and an animal needs rustling as well. */
export const SURE = 0.5
export const NEW_PERSON = 'New person behind'
/** All in milliseconds. */
/** How long something still counts after it was last seen or heard. Sounds and pictures don't arrive together. */
const CLUE_LASTS = 5000
/** Gone for longer than this, and it counts as new when it comes back. */
const GONE_AFTER = 10_000
/** Time to feel and hear one alert before the next. Only a stronger one cuts in. */
const ONE_AT_A_TIME = 3000
/** An alert that waited longer than this is old news. */
const TOO_OLD = 5000

const STRENGTH = { gentle: 1, strong: 2 }
/** When two alerts are equally strong, the first in this list wins. */
const ORDER = ['call', 'animal', 'broken', 'person', 'nearby'] as const
const SIDES = { '-1': 'Left', '1': 'Right' }

const isSureAnimal = (s: Seen) => s.kind === 'animal' && s.name !== 'bird' && s.sure >= SURE

interface Situation {
  what: (typeof ORDER)[number]
  alert: Alert
  /** When it was last seen or heard. */
  at: number
  /** How strongly the hiker was told: 0 is not yet. */
  told: number
  toldAt: number
}

/**
 * Decides when the hiker is told something. Plain rules, no AI. docs/rules.md explains them.
 * It remembers what it already said, so use new rules for each hike or clip.
 */
export class Rules {
  private going = new Map<string, Situation>()
  private rustledAt = -Infinity
  private personAt = -Infinity
  /** Whether the look before this one was sure about an animal. */
  private animalBefore = false
  private last = { at: -Infinity, strength: 0 }

  /**
   * Gives each alert once, at the moment the hiker should get it. Call it once for each look, with what was heard since the last one.
   * `seen` and `heard` are only what is new since the last time: [] is nothing, null is a camera or microphone that doesn't work.
   * `now` is in milliseconds. Use the clip's own time, so a clip always gives the same decisions.
   */
  decide(seen: Seen[] | null, heard: Heard[] | null, now: number): Alert | null {
    for (const [key, s] of this.going) if (now - s.at > GONE_AFTER) this.going.delete(key)
    if (seen?.some((s) => s.kind === 'person' && s.sure >= SURE)) this.personAt = now
    this.listen(!!seen, heard ?? [], now)
    this.look(seen ?? [], now)
    this.animalBefore = !!seen?.some(isSureAnimal)
    this.check(!seen, !heard, now)
    return this.pick(now)
  }

  /** What the hiker was told and is still there, as it is now, or null. For a screen that shows more than the moment of the alert. */
  still(now: number): Alert | null {
    return this.all().filter(({ s, told }) => told && now - s.at <= CLUE_LASTS).sort((a, b) => b.s.toldAt - a.s.toldAt)[0]?.s.alert ?? null
  }

  private listen(camera: boolean, heard: Heard[], now: number) {
    for (const { kind, sure, side } of heard) {
      if (kind === 'rustle' && sure >= SURE) this.rustledAt = now
      if (kind !== 'distress') continue
      const who = !camera ? '' : now - this.personAt <= CLUE_LASTS ? '. Someone is behind you' : '. Nobody seen yet'
      const strong = sure >= SURE
      this.note('call', 'call', {
        level: strong ? 'strong' : 'gentle', side: side ?? 0,
        message: strong ? 'Call for help' : 'Possible call for help',
        detail: (side === undefined ? 'Nearby' : side ? SIDES[side] : 'Ahead or behind') + who,
      }, now)
    }
  }

  private look(seen: Seen[], now: number) {
    for (const { kind, sure, side, near, name, met } of seen) {
      const detail = side ? `${SIDES[side]}, ${near ? 'close' : 'far'}` : near ? 'Close' : 'Far'
      if (kind === 'person') {
        if (met !== 'new') continue
        this.going.delete('person') // Someone new gets a notice, even just after another one.
        this.note('person', 'person', { level: 'gentle', side, message: NEW_PERSON, detail }, now)
      } else if (name === 'bird') continue
      else if (sure >= SURE) {
        // One look can be a mistake, such as a rock. The next one follows quickly.
        if (!this.animalBefore) continue
        const called = name ?? 'animal'
        this.note(called, 'animal', { level: near ? 'strong' : 'gentle', side, message: `${called[0].toUpperCase()}${called.slice(1)} behind`, detail }, now)
      } else if (now - this.rustledAt <= CLUE_LASTS) {
        this.note('nearby', 'nearby', { level: 'gentle', side, message: 'Something nearby', detail: side ? SIDES[side] : 'Straight behind' }, now)
      }
    }
  }

  private check(noCamera: boolean, noMicrophone: boolean, now: number) {
    const say = (what: string, detail: string, blocked?: true) =>
      this.note(what, 'broken', { level: 'gentle', side: 0, message: `${what} not working`, detail, ...(blocked && { blocked }) }, now)
    if (noCamera && noMicrophone) say('Camera and microphone', 'No alerts until one works again', true)
    else if (noCamera) say('Camera', 'Still listening', true)
    else if (noMicrophone) say('Microphone', 'Still looking')
  }

  private note(key: string, what: Situation['what'], alert: Alert, now: number) {
    const before = this.going.get(key)
    const { told, toldAt } = before ?? { told: 0, toldAt: -Infinity }
    // Something stronger may still be waiting for its turn.
    const waiting = before && STRENGTH[before.alert.level] > Math.max(told, STRENGTH[alert.level])
    this.going.set(key, { what, alert: waiting ? before.alert : alert, at: now, told, toldAt })
  }

  /** Everything going on, and how strongly the hiker knows about it. */
  private all() {
    const all = [...this.going]
    // An animal without a name may be one the hiker already knows about.
    const toldAnimal = Math.max(0, ...all.map(([, s]) => (s.what === 'animal' ? s.told : 0)))
    return all.map(([key, s]) => ({ s, strength: STRENGTH[s.alert.level], told: key === 'animal' || key === 'nearby' ? Math.max(s.told, toldAnimal) : s.told }))
  }

  private pick(now: number): Alert | null {
    const [next] = this.all()
      .filter(({ s, strength, told }) => strength > told && now - s.at <= TOO_OLD)
      .sort((a, b) => b.strength - a.strength || ORDER.indexOf(a.s.what) - ORDER.indexOf(b.s.what))
    if (!next || (now - this.last.at < ONE_AT_A_TIME && next.strength <= this.last.strength)) return null
    next.s.told = next.strength
    next.s.toldAt = now
    this.last = { at: now, strength: next.strength }
    return next.s.alert
  }
}
