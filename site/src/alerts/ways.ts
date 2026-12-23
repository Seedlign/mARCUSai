/** The ways an alert reaches the hiker. Some hikers can't see the screen, and some can't hear the voice. */
export const WAYS = ['voice', 'vibration', 'screen'] as const
export type Way = (typeof WAYS)[number]
export type Ways = Record<Way, boolean>

/** What the hiker chose, without a voice this device doesn't have. The screen steps in when nothing else is left. */
export function working(chosen: Ways, canSpeak: boolean): Ways {
  const voice = chosen.voice && canSpeak
  return { ...chosen, voice, screen: chosen.screen || (!voice && !chosen.vibration) }
}

/** Turns one way on or off. `null` when that would leave none, so an alert always reaches the hiker. */
export function turn(chosen: Ways, way: Way, canSpeak: boolean): Ways | null {
  const now = working(chosen, canSpeak)
  // A voice that comes back later is still wanted.
  const next = { ...now, voice: chosen.voice, [way]: !now[way] }
  return (next.voice && canSpeak) || next.vibration || next.screen ? next : null
}
