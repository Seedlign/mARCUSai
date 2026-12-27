import type { Alert } from '../alert.ts'
import { isAboutPeople } from '../rules/rules.ts'
import type { Line } from './voice.ts'

/** What the clip says before it knows which animal it is. */
const NO_NAME = ['Something nearby', 'Animal behind']

/** How the voice should treat an alert. `words` is what it says. */
export function lineFor(alert: Alert, words: string): Line {
  const { level, message, unplaced } = alert
  const call = /call for help$/i.test(message), animal = / behind$/.test(message) && !isAboutPeople(alert)
  return {
    words, urgent: level === 'strong',
    about: call ? 'call' : message,
    // One animal often gets its name a little later. Told apart, it would sound like two.
    instead: animal ? NO_NAME : [],
    // Only something that doesn't work has no place and is still true later.
    lasting: !!unplaced && !call,
  }
}
