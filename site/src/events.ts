import type { Alert } from './alert'

export type Level = Alert['level'] | 'none'
export type Actor = 'caller' | 'boar' | 'friends' | 'passer' | 'bird' | 'monkey' | 'hidden' | 'bushes'

/** Every outcome here is scripted. Real results must come from the trained models. */
export interface TrailEvent {
  id: string
  label: string
  group: 'Should warn' | 'Should stay quiet' | 'Something fails'
  actor?: Actor
  /** Where the sound comes from, relative to the hiker (x: left -, right +; z: behind +). */
  sound?: [number, number, number]
  /** Label the camera model would put on what it sees. */
  seen?: 'Person' | 'Wild pig' | 'Monkey' | 'Bird' | 'Animal' | 'Maybe animal'
  /** -1 left, 1 right, 0 both sides. */
  side: -1 | 0 | 1
  level: Level
  sense: string
  decide: string
  act: string
  message: string
  detail: string
  loud: boolean
  flash?: boolean
  /** The part of the clip that stops working. */
  fails?: 'camera' | 'microphone'
}

export const EVENTS: TrailEvent[] = [
  {
    id: 'scream', label: 'Scream, left', group: 'Should warn', actor: 'caller', seen: 'Person',
    sound: [-1.25, 1.5, 2.3], side: -1, level: 'strong', loud: true,
    sense: 'Loud sound, stronger in the left microphone. A shape appears behind.',
    decide: 'Scream, confident. The camera sees a person.',
    act: 'Strong alert on the left.',
    message: 'Call for help', detail: 'Left. Someone is behind you',
  },
  {
    id: 'whistle', label: 'Whistle, nobody in view', group: 'Should warn',
    sound: [6, 1.2, 5], side: 1, level: 'strong', loud: true,
    sense: 'Sharp sound, stronger in the right microphone. Only trees behind.',
    decide: 'Whistle blast, confident. Nobody seen, but trees may hide them.',
    act: 'Strong alert on the right anyway.',
    message: 'Call for help', detail: 'Right. Nobody seen yet',
  },
  {
    id: 'faint', label: 'Faint shout', group: 'Should warn',
    sound: [-8, 1.2, 6], side: -1, level: 'gentle', loud: false,
    sense: 'Quiet sound on the left, mixed with insects.',
    decide: 'Might be a shout. Not sure.',
    act: 'Gentle alert on the left.',
    message: 'Possible call for help', detail: 'Left. Nobody seen yet',
  },
  {
    id: 'boar', label: 'Wild pig behind', group: 'Should warn', actor: 'boar', seen: 'Wild pig',
    side: 0, level: 'strong', loud: false,
    sense: 'No unusual sound. A shape moves in the rear camera.',
    decide: 'Wild pig, confident, and close.',
    act: 'Strong alert on both sides.',
    message: 'Wild pig behind', detail: 'Close',
  },
  {
    id: 'far', label: 'Wild pig, far away', group: 'Should warn', actor: 'boar', seen: 'Wild pig',
    side: -1, level: 'gentle', loud: false,
    sense: 'No unusual sound. A small shape moves far behind, on the left.',
    decide: 'Wild pig, confident, but far.',
    act: 'Gentle alert on the left. It gets strong if the pig comes close.',
    message: 'Wild pig behind', detail: 'Left, far',
  },
  {
    id: 'monkey', label: 'Monkey behind', group: 'Should warn', actor: 'monkey', seen: 'Monkey',
    side: 0, level: 'strong', loud: false,
    sense: 'No unusual sound. A shape follows in the rear camera.',
    decide: 'Monkey, confident, and close.',
    act: 'Strong alert on both sides.',
    message: 'Monkey behind', detail: 'Close',
  },
  {
    id: 'hidden', label: 'Half-hidden animal', group: 'Should warn', actor: 'hidden', seen: 'Animal',
    side: 1, level: 'strong', loud: false,
    sense: 'A dark shape behind the ferns, on the right.',
    decide: 'Surely an animal, but not sure which one. So it just says "animal".',
    act: 'Strong alert on the right.',
    message: 'Animal behind', detail: 'Right, close',
  },
  {
    id: 'rustle', label: 'Rustling bushes', group: 'Should warn', actor: 'bushes', seen: 'Maybe animal',
    sound: [-1.7, 0.4, 3.7], side: -1, level: 'gentle', loud: false,
    sense: 'Leaves rustle on the left. Only bushes in the rear camera.',
    decide: 'It could be the wind, so the camera looks harder. Maybe an animal.',
    act: 'Gentle alert on the left. Rustling alone gives none.',
    message: 'Something nearby', detail: 'Left',
  },
  {
    id: 'passer', label: 'Someone new walks past', group: 'Should warn', actor: 'passer', seen: 'Person',
    side: 1, level: 'gentle', loud: false,
    sense: 'No unusual sound. A shape gets closer on the right.',
    decide: 'A person, with no call for help. The colours of their clothes are new to it.',
    act: 'Gentle alert on the right, only once. No picture is saved.',
    message: 'New person behind', detail: 'Right, close',
  },
  {
    id: 'laugh', label: 'Friends laughing', group: 'Should stay quiet', actor: 'friends', seen: 'Person',
    sound: [0, 1.6, 5.4], side: 0, level: 'none', loud: true,
    sense: 'Loud voices. Two shapes behind.',
    decide: 'Laughter, not a call for help. It has seen these two before.',
    act: 'No alert.',
    message: 'Listening', detail: 'Nothing to report',
  },
  {
    id: 'thunder', label: 'Thunder', group: 'Should stay quiet',
    sound: [9, 7, -16], side: 0, level: 'none', loud: true, flash: true,
    sense: 'Very loud, low rumble.',
    decide: 'Thunder, not a call for help.',
    act: 'No alert. Storm warnings are not part of this version.',
    message: 'Listening', detail: 'Nothing to report',
  },
  {
    id: 'bird', label: 'Junglefowl on the trail', group: 'Should stay quiet', actor: 'bird', seen: 'Bird',
    side: 0, level: 'none', loud: false,
    sense: 'Small movement low in the rear camera.',
    decide: 'Bird, confident. Not something to warn about.',
    act: 'No alert.',
    message: 'Listening', detail: 'Nothing to report',
  },
  {
    id: 'blocked', label: 'Leaf covers camera', group: 'Something fails',
    side: 0, level: 'gentle', loud: false, fails: 'camera',
    sense: 'The rear camera picture goes dark.',
    decide: 'Camera blocked. The microphones still work.',
    act: 'Gentle alert. The light stays amber until the camera is clear.',
    message: 'Camera not working', detail: 'Still listening',
  },
  {
    id: 'muffled', label: 'Mud covers microphones', group: 'Something fails',
    side: 0, level: 'gentle', loud: false, fails: 'microphone',
    sense: 'Both microphones go silent.',
    decide: 'Microphones blocked. The camera still works.',
    act: 'Gentle alert. The light stays amber until they are clear.',
    message: 'Microphone not working', detail: 'Still looking',
  },
]

/** What the hiker gets from a story, or nothing. */
export function alertOf(e: TrailEvent): Alert | null {
  const { level, side, message, detail, fails } = e
  return level === 'none' ? null : { level, side, message, detail, ...(fails && { broken: true, unplaced: true }) }
}
