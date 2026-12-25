/** What the hiker is told. The rules decide it; the scene and the wrist screen show it. */
export interface Alert {
  level: 'strong' | 'gentle'
  /** -1 left, 1 right, 0 both sides. */
  side: -1 | 0 | 1
  message: string
  detail: string
  /** Nobody knows where it is, so no arrow should point there. */
  unplaced?: boolean
  /** A part of the clip doesn't work. */
  broken?: boolean
}

/** How long one alert buzzes and stays on the wrist as it was given. */
export const BUZZ_MS = 3000
