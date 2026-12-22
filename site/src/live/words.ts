import { isWeak, type Sighting } from '../vision/boxes.ts'
import { nameOf } from '../vision/names.ts'
import { placeOf, sizeOf } from '../vision/place.ts'

const called = (s: Sighting) => nameOf(s.kind, s.named?.group)

export function label(s: Sighting): string {
  return `${isWeak(s) ? `Maybe ${s.kind}` : called(s)} ${Math.round((s.named ?? s).sure * 100)}%`
}

/** For things with the same name, closest first. */
function where(list: Sighting[]): string {
  const { side, near } = placeOf(list[0].box)
  return `${called(list[0])} ${near ? 'close' : 'far'} behind${side ? `, on your ${side < 0 ? 'left' : 'right'}` : ''}${list.length > 1 ? `, and ${list.length - 1} more` : ''}`
}

/** What the finder sees, for the hiker. */
export function summary(list: Sighting[]): string {
  // Animals before people, then the closest first.
  const sure = list.filter((s) => !isWeak(s)).sort((a, b) => a.kind.localeCompare(b.kind) || sizeOf(b.box) - sizeOf(a.box))
  if (sure.length) return [...new Set(sure.map(called))].map((name) => where(sure.filter((s) => called(s) === name))).join('. ')
  // Quiet never means safe, so say that it can miss things.
  if (!list.length) return 'Nothing found. It can miss things'
  const best = list.reduce((a, b) => (b.sure > a.sure ? b : a))
  return `Not sure. Maybe ${best.kind === 'animal' ? 'an animal' : 'a person'}`
}

export function speed(msPerLook: number): string {
  const perSecond = Math.round(1000 / msPerLook)
  if (msPerLook > 1000) return `One look every ${(msPerLook / 1000).toFixed(1)} seconds`
  return `${perSecond} ${perSecond === 1 ? 'look' : 'looks'} a second`
}
