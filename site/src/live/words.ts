import type { Sighting } from '../vision/boxes'

/** Below this the finder is more likely wrong than right by its own score, so we say "maybe". */
export const isWeak = (s: Sighting) => s.sure < 0.5

export function label(s: Sighting): string {
  const name = isWeak(s) ? `Maybe ${s.kind}` : s.kind === 'person' ? 'Person' : 'Animal'
  return `${name} ${Math.round(s.sure * 100)}%`
}

function count(list: Sighting[]): string {
  const people = list.filter((s) => s.kind === 'person').length
  const animals = list.length - people
  return [
    people && `${people} ${people === 1 ? 'person' : 'people'}`,
    animals && `${animals} ${animals === 1 ? 'animal' : 'animals'}`,
  ].filter(Boolean).join(', ')
}

export function summary(list: Sighting[]): string {
  const strong = list.filter((s) => !isWeak(s))
  if (strong.length) return count(strong)
  // Quiet never means safe, so say that it can miss things.
  return list.length ? `Not sure. Maybe ${count(list)}` : 'Nothing found. It can miss things'
}

export function speed(msPerLook: number): string {
  const perSecond = Math.round(1000 / msPerLook)
  if (msPerLook > 1000) return `One look every ${(msPerLook / 1000).toFixed(1)} seconds`
  return `${perSecond} ${perSecond === 1 ? 'look' : 'looks'} a second`
}
