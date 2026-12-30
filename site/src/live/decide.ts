import { BUZZ_MS, type Alert } from '../alert.ts'
import type { Company } from '../company/company.ts'
import { CALL, CALL_AGAIN, SURE, isAboutPeople, type Heard, type Seen } from '../rules/rules.ts'
import type { Sighting } from '../vision/boxes.ts'
import { placeOf } from '../vision/place.ts'

/** What the rules need to know: where everything is for the hiker, not in the picture, and who is new. Call it once for each look. */
export function toSeen(list: Sighting[], company: Company, now: number): Seen[] {
  const met = company.meet(list.map((s) => s.clothes), now)
  return list.map(({ kind, sure, box, named, checking }, i) => ({ kind, sure, ...placeOf(box), name: named?.group, met: met[i], ...(checking && { checking }) }))
}

/** What the hiker gets at this moment. */
export interface Now {
  /** The alert that buzzes, as it was given, or null. */
  buzz: Alert | null
  /** What is on the wrist: that alert, and after it what is still there. */
  shown: Alert | null
}

/** Keeps an alert on the wrist and in the 3D scene as long as it buzzes, so all of them say the same. Use a new one for each video. */
export class Holder {
  private given: { alert: Alert; at: number } | null = null

  /** `alert` is new from the rules, `known` is what they say is still there. Call it after every look. */
  now(alert: Alert | null, known: Alert | null, at: number): Now {
    if (alert) this.given = { alert, at }
    const buzz = this.given && at - this.given.at < BUZZ_MS ? this.given.alert : null
    return { buzz, shown: buzz ?? known }
  }
}

const STAYS = 'No new alert.'
const SIDES = { '-1': 'on the left', '0': 'on both sides', '1': 'on the right' }
const LEVELS = { strong: 'Strong', gentle: 'Gentle' }

/** One alert in words, for the voice and for a screen reader. What it is comes first, because saying it all takes seconds. */
export const spoken = (a: Alert) => `${a.message}. ${a.detail}. ${LEVELS[a.level]} alert.`

/** What was decided and what the hiker gets, in words. */
export function explain(seen: Seen[], { buzz, shown }: Now, heard: Heard[] = []): [decide: string, act: string] {
  if (buzz) return [`${buzz.message}. ${buzz.detail}.`, `${LEVELS[buzz.level]} alert ${SIDES[buzz.side]}.`]
  // A person gets one notice, even if they come closer or come back, so these words don't fit them.
  if (shown && !isAboutPeople(shown)) {
    const when = shown.message === CALL ? `if the calls go on for ${CALL_AGAIN / 1000} seconds, or stop and come back` : 'only if this gets stronger, or stops and comes back'
    return [`Already told: ${shown.message}. It tells you again ${when}.`, STAYS]
  }
  const sure = seen.filter((s) => s.sure >= SURE), people = sure.filter((s) => s.kind === 'person')
  const why = sure.some((s) => s.kind === 'animal' && s.name !== 'bird') ? 'Maybe an animal. It waits for a second look.'
    : heard.some((h) => h.kind === 'rustle' && h.sure >= SURE) ? 'Rustling. It could be the wind, so it looks harder for 5 seconds.'
    : people.length ? (people.every((s) => s.met === 'familiar') ? 'Someone it has seen before, by the colours of their clothes. It stays quiet.' : "Someone. It can't tell yet if they are new.")
    : sure.length ? 'A bird. It gives no alert for birds.'
    : seen.length ? 'Too unsure to warn about.'
    : 'Nothing to tell.'
  return [why, shown ? STAYS : 'No alert.']
}
