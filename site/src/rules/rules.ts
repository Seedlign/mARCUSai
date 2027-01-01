import { BUZZ_MS, type Alert } from '../alert.ts'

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
  /** An animal that was not looked at often enough yet, by our namer or by the finder's second look. The look counts, but the hiker is told a little later. */
  checking?: boolean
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
/** The strong one. It is the only alert that comes again while it goes on. */
export const CALL = 'Call for help'
const NEW_PERSON = 'New person behind', NEW_PEOPLE = 'New people behind'
/** Whether an alert is about someone new. They get one notice, so nothing about them comes a second time. */
export const isAboutPeople = ({ message }: Alert) => message === NEW_PERSON || message === NEW_PEOPLE
/** All in milliseconds. */
/** How long something still counts after it was last seen or heard. Sounds and pictures don't arrive together. */
const CLUE_LASTS = 5000
/** An animal must be there in two looks in a row, at most this far apart. */
export const LOOKS_APART = 5000
/** Gone for longer than this, and it counts as new when it comes back. */
const GONE_AFTER = 10_000
/** Someone who keeps calling for help is told again after this long. */
export const CALL_AGAIN = 30_000
/** Time to feel and hear one alert before the next. Only a stronger one cuts in, or a new strong one after a call that is told again. */
const ONE_AT_A_TIME = BUZZ_MS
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
  /** When it was last here, also as an animal without its name. */
  hereAt: number
  /** How strongly the hiker was told: 0 is not yet. */
  told: number
  toldAt: number
  /** A call the hiker knows about, that goes on. Any new alert that is just as strong goes first. */
  again: boolean
  /** When it last was strong: a near animal. */
  strongAt: number
}

/**
 * Decides when the hiker is told something. Plain rules, no AI. docs/rules.md explains them.
 * It remembers what it already said, so use new rules for each hike or clip.
 */
export class Rules {
  private going = new Map<string, Situation>()
  private rustledAt = -Infinity
  private personAt = -Infinity
  /** When the look before this one was, if it was sure about an animal. */
  private animalAt = -Infinity
  private last = { at: -Infinity, strength: 0 }

  /**
   * Gives each alert once, at the moment the hiker should get it. Only a call for help that goes on comes again. Call it once for each look, with what was heard since the last one.
   * `seen` and `heard` are only what is new since the last time: [] is nothing, null is a camera or microphone that doesn't work.
   * `now` is in milliseconds. Use the clip's own time, so a clip always gives the same decisions.
   */
  decide(seen: Seen[] | null, heard: Heard[] | null, now: number): Alert | null {
    for (const [key, s] of this.going) if (now - s.hereAt > GONE_AFTER) this.going.delete(key)
    if (seen?.some((s) => s.kind === 'person' && s.sure >= SURE)) this.personAt = now
    this.listen(!!seen, heard ?? [], now)
    this.look(seen ?? [], now)
    this.animalAt = seen?.some(isSureAnimal) ? now : -Infinity
    this.check(!seen, !heard, now)
    return this.pick(now)
  }

  /** What the hiker was told and is still there, as it is now, or null: the strongest, then the newest. For a screen that shows more than the moment of the alert. */
  still(now: number): Alert | null {
    return this.all().filter(({ s, told }) => told && now - s.at <= CLUE_LASTS).sort((a, b) => b.strength - a.strength || b.s.toldAt - a.s.toldAt)[0]?.s.alert ?? null
  }

  private listen(camera: boolean, heard: Heard[], now: number) {
    for (const { kind, sure, side } of heard) {
      if (kind === 'rustle' && sure >= SURE) this.rustledAt = now
      if (kind !== 'distress') continue
      const strong = sure >= SURE
      // The end of a scream is weaker. It is still the same call.
      const before = this.going.get('call')
      if (!strong && before?.alert.level === 'strong') continue
      if (strong && before?.told === STRENGTH.strong && now - before.toldAt >= CALL_AGAIN) Object.assign(before, { told: 0, again: true })
      const who = !camera ? '' : now - this.personAt <= CLUE_LASTS ? '. Someone is behind you' : '. Nobody seen yet'
      this.note('call', 'call', {
        level: strong ? 'strong' : 'gentle', side: side ?? 0,
        message: strong ? CALL : 'Possible call for help',
        detail: (side === undefined ? 'Nearby' : side ? SIDES[side] : 'Ahead or behind') + who, ...(!side && { unplaced: true }),
      }, now)
    }
  }

  private look(seen: Seen[], now: number) {
    const people = seen.filter((s) => s.kind === 'person' && s.sure >= SURE).length
    for (const { kind, sure, side, near, name, met, checking } of seen) {
      const detail = side ? `${SIDES[side]}, ${near ? 'close' : 'far'}` : near ? 'Close' : 'Far'
      if (kind === 'person') {
        // Everyone gets one notice, so it waits as long as someone is there. People who wait together share it.
        const before = this.going.get('person'), waiting = before && !before.told && now - before.at <= TOO_OLD ? before : undefined
        const notice: Alert = { level: 'gentle', side, message: waiting?.alert.message ?? NEW_PERSON, detail }
        if (met === 'new') {
          this.going.delete('person')
          const apart = waiting && waiting.alert.side !== side
          this.note('person', 'person', waiting ? { ...notice, message: NEW_PEOPLE, ...(apart && { side: 0, detail: 'On different sides' }) } : notice, now)
        } else if (sure >= SURE && waiting) {
          // With more people in view it can't tell where the new one went.
          Object.assign(waiting, { at: now, hereAt: now, ...(people === 1 && { alert: notice }) })
        }
      } else if (name === 'bird') continue
      else if (sure >= SURE) {
        // One look can be a mistake, such as a rock. The next one follows quickly.
        if (now - this.animalAt > LOOKS_APART || checking) continue
        const called = name ?? 'animal'
        this.note(called, 'animal', { level: near ? 'strong' : 'gentle', side, message: `${called[0].toUpperCase()}${called.slice(1)} behind`, detail }, now)
      } else if (now - this.rustledAt <= CLUE_LASTS) {
        this.note('nearby', 'nearby', { level: 'gentle', side, message: 'Something nearby', detail: side ? SIDES[side] : 'Straight behind' }, now)
      }
    }
  }

  private check(noCamera: boolean, noMicrophone: boolean, now: number) {
    const say = (what: string, detail: string) =>
      this.note(what, 'broken', { level: 'gentle', side: 0, message: `${what} not working`, detail, unplaced: true, broken: true }, now)
    if (noCamera && noMicrophone) say('Camera and microphone', 'No alerts until one works again')
    else if (noCamera) say('Camera', 'Still listening')
    else if (noMicrophone) say('Microphone', 'Still looking')
  }

  private note(key: string, what: Situation['what'], alert: Alert, now: number) {
    const before = this.going.get(key), strong = alert.level === 'strong'
    // Two of the same in one look: the strongest counts.
    if (before?.at === now && before.alert.level === 'strong' && !strong) return
    const { toldAt, strongAt, again } = before ?? { toldAt: -Infinity, strongAt: now, again: false }
    // Only far for a long time, so coming close is news again.
    const told = Math.min(key === 'animal' ? this.toldAnimal() : before?.told ?? 0, now - strongAt > GONE_AFTER ? STRENGTH.gentle : STRENGTH.strong)
    // It may be one that had a name, so that name is not news when it comes back.
    if (key === 'animal') for (const s of this.going.values()) if (s.what === 'animal' && s.told) Object.assign(s, { hereAt: now, ...(strong && { strongAt: now }) })
    this.going.set(key, { what, alert, at: now, hereAt: now, told, toldAt, again, strongAt: strong ? now : strongAt })
  }

  /** How strongly the hiker knows about any animal. One without a name may be one they already know about. */
  private toldAnimal = () => Math.max(0, ...[...this.going.values()].map((s) => (s.what === 'animal' ? s.told : 0)))

  /** Everything going on, and how strongly the hiker knows about it. */
  private all() {
    const toldAnimal = this.toldAnimal()
    return [...this.going].map(([key, s]) => ({ s, strength: STRENGTH[s.alert.level], told: key === 'animal' || key === 'nearby' ? Math.max(s.told, toldAnimal) : s.told }))
  }

  private pick(now: number): Alert | null {
    const [next] = this.all()
      .filter(({ s, strength, told }) => strength > told && now - s.at <= TOO_OLD)
      .sort((a, b) => b.strength - a.strength || Number(a.s.again) - Number(b.s.again) || ORDER.indexOf(a.s.what) - ORDER.indexOf(b.s.what))
    if (!next || (now - this.last.at < ONE_AT_A_TIME && next.strength <= this.last.strength)) return null
    // Something new and strong may cut in on a call that is told again.
    this.last = { at: now, strength: next.s.again ? STRENGTH.gentle : next.strength }
    Object.assign(next.s, { told: next.strength, toldAt: now, again: false })
    return next.s.alert
  }
}
