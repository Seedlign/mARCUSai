import type { Alert } from '../alert.ts'
import type { Company } from '../company/company.ts'
import { NEW_PERSON, SURE, type Heard, type Seen } from '../rules/rules.ts'
import type { Sighting } from '../vision/boxes.ts'
import { placeOf } from '../vision/place.ts'

/** What the rules need to know: where everything is for the hiker, not in the picture, and who is new. Call it once for each look. */
export function toSeen(list: Sighting[], company: Company, now: number): Seen[] {
  const met = company.meet(list.map((s) => s.clothes), now)
  return list.map(({ kind, sure, box, named }, i) => ({ kind, sure, ...placeOf(box), name: named?.group, met: met[i] }))
}

const STAYS = 'No new buzz. It stays on the wrist.'
const SIDES = { '-1': 'on the left', '0': 'on both sides', '1': 'on the right' }

/**
 * What was decided and what the hiker gets, in words.
 * `given` is an alert the hiker is getting now, as it was given. `known` is what they were told about that is still there.
 */
export function explain(seen: Seen[], given: Alert | null, known: Alert | null, heard: Heard[] = []): [decide: string, act: string] {
  if (given) return [`${given.message}. ${given.detail}.`, `${given.level === 'strong' ? 'Strong' : 'Gentle'} buzz ${SIDES[given.side]}.`]
  const sure = seen.filter((s) => s.sure >= SURE)
  // A person gets one notice, even if they come closer or come back, so these words don't fit them.
  if (known && known.message !== NEW_PERSON) return ['Already told about this. It says so again only if it gets closer, or leaves and comes back.', STAYS]
  const why = sure.some((s) => s.kind === 'animal' && s.name !== 'bird') ? 'Maybe an animal. It waits for a second look.'
    : heard.some((h) => h.kind === 'rustle' && h.sure >= SURE) ? 'Rustling. It could be the wind, so it looks harder for 5 seconds.'
    : sure.length && sure.every((s) => s.met === 'familiar') ? 'Someone it has seen before, by the colours of their clothes. It stays quiet.'
    : sure.some((s) => s.kind === 'person') ? "Someone. It's still checking if they are new."
    : sure.length ? 'A bird. It gives no alert for birds.'
    : seen.length ? 'Too unsure to warn about.'
    : 'Nothing to tell.'
  return [why, known ? STAYS : 'No buzz.']
}
