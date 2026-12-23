import type { Alert } from '../alert.ts'
import { SURE, type Heard, type Seen } from '../rules/rules.ts'
import { isWeak, type Sighting } from '../vision/boxes.ts'
import { placeOf } from '../vision/place.ts'

/** What the rules need to know: not where it is in the picture, but where it is for the hiker. */
export const toSeen = ({ kind, sure, box, named }: Sighting): Seen => ({ kind, sure, ...placeOf(box), name: named?.group })

const SIDES = { '-1': 'on the left', '0': 'on both sides', '1': 'on the right' }

/**
 * What was decided and what the hiker gets, in words.
 * `given` is an alert the hiker is getting now, as it was given. `known` is true while something they were told about is still there.
 */
export function explain(list: Sighting[], given: Alert | null, known: boolean, heard: Heard[] = []): [decide: string, act: string] {
  if (given) return [`${given.message}. ${given.detail}.`, `${given.level === 'strong' ? 'Strong' : 'Gentle'} buzz ${SIDES[given.side]}.`]
  if (known) return ['Already told about this. It says so again only if it gets closer, or leaves and comes back.', 'No new buzz. It stays on the wrist.']
  const sure = list.filter((s) => !isWeak(s))
  const why = sure.some((s) => s.kind === 'animal' && s.named?.group !== 'bird') ? 'Maybe an animal. It waits for a second look.'
    : heard.some((h) => h.kind === 'rustle' && h.sure >= SURE) ? 'Rustling. It could be the wind, so it looks harder for 5 seconds.'
    : sure.some((s) => s.kind === 'person') ? "A person. It can't tell new people from familiar ones yet, so it stays quiet."
    : sure.length ? 'A bird. It gives no alert for birds.'
    : list.length ? 'Too unsure to warn about.'
    : 'Nothing to tell.'
  return [why, 'No buzz.']
}
