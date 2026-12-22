/** What the hiker is told. The rules decide it; the scene and the wrist screen show it. */
export interface Alert {
  level: 'strong' | 'gentle'
  /** -1 left, 1 right, 0 both sides. */
  side: -1 | 0 | 1
  message: string
  detail: string
  /** The camera can't see. */
  blocked?: boolean
}
