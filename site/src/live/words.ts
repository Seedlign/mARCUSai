import { LOOKS_APART, SURE, type Heard } from '../rules/rules.ts'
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

/** What it hears, or nothing. The surest of each kind. */
function hears(heard: Heard[]): string[] {
  const best = (kind: Heard['kind']) => heard.filter((h) => h.kind === kind).sort((a, b) => b.sure - a.sure)[0]
  const call = best('distress'), rustle = best('rustle')
  const side = call?.side ? ` on your ${call.side < 0 ? 'left' : 'right'}` : ''
  return [
    ...(call ? [`Hears ${call.sure >= SURE ? '' : 'what may be '}a call for help${side}`] : []),
    ...(rustle?.sure >= SURE ? ['Hears rustling'] : []),
  ]
}

/** What the AI hears and sees, for the hiker. `null` when the camera gives no pictures. */
export function summary(list: Sighting[] | null, heard: Heard[] = []): string {
  const sounds = hears(heard)
  if (!list) return [...sounds, 'The camera gives no pictures'].join('. ')
  // Quiet never means safe, so say that it can miss things.
  return [...sounds, list.length ? sees(list) : `${sounds.length ? 'Sees nothing' : 'Nothing found'}. It can miss things`].join('. ')
}

function sees(list: Sighting[]): string {
  // Animals before people, then the closest first.
  const sure = list.filter((s) => !isWeak(s)).sort((a, b) => a.kind.localeCompare(b.kind) || sizeOf(b.box) - sizeOf(a.box))
  if (sure.length) return [...new Set(sure.map(called))].map((name) => where(sure.filter((s) => called(s) === name))).join('. ')
  return 'Not sure. Maybe an animal' // Only animals can be weak.
}

/** What it is doing. `recent` is how long each of the last looks took. When all of them were too slow for the rules, no animal can give an alert. */
export function looking(recent: number[]): string {
  // The first look is often slow, because the AI still gets ready.
  const tooSlow = recent.length > 1 && Math.min(...recent) > LOOKS_APART
  return `Looking at the video${tooSlow ? ', but this device is too slow to warn about animals' : ''}`
}

export function speed(msPerLook: number): string {
  const perSecond = Math.round(1000 / msPerLook)
  if (msPerLook > 1000) return `One look every ${(msPerLook / 1000).toFixed(1)} seconds`
  return `${perSecond} ${perSecond === 1 ? 'look' : 'looks'} a second`
}
