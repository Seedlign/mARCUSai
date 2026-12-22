import { isWeak, type Sighting } from '../vision/boxes.ts'
import { placeOf, sizeOf } from '../vision/place.ts'

export function label(s: Sighting): string {
  const name = isWeak(s) ? `Maybe ${s.kind}` : s.kind === 'person' ? 'Person' : 'Animal'
  return `${name} ${Math.round(s.sure * 100)}%`
}

function where(list: Sighting[], name: string): string {
  const closest = list.reduce((a, b) => (sizeOf(b.box) > sizeOf(a.box) ? b : a))
  const { side, near } = placeOf(closest.box)
  return `${name} ${near ? 'close' : 'far'} behind${side ? `, on your ${side < 0 ? 'left' : 'right'}` : ''}${list.length > 1 ? `, and ${list.length - 1} more` : ''}`
}

/** What the finder sees, for the hiker. */
export function summary(list: Sighting[]): string {
  const sure = list.filter((s) => !isWeak(s))
  const animals = sure.filter((s) => s.kind === 'animal'), people = sure.filter((s) => s.kind === 'person')
  if (sure.length) return [animals.length && where(animals, 'Animal'), people.length && where(people, 'Person')].filter(Boolean).join('. ')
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
