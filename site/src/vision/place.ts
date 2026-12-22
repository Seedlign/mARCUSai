import type { Box } from './boxes'

/** Where something is, for the hiker who wears the camera. */
export interface Place {
  /** -1 left, 0 straight behind, 1 right. */
  side: -1 | 0 | 1
  near: boolean
}

/**
 * Things this big in the picture, or bigger, are near. One camera can't measure distance, so this is a stand-in.
 * In our practice clip of a street, the people at the front are 0.41 to 0.70 and those at the back 0.12 to 0.28.
 */
const NEAR = 1 / 3

/** How much of the picture it fills, by its longest side. A large animal far away can look like a small one close by. */
export const sizeOf = (box: Box) => Math.max(box.w, box.h)

/** How far off centre: -1 is the hiker's far left, 1 the far right. The camera looks backwards, so the picture swaps them. */
export const offsetOf = (box: Box) => 1 - 2 * (box.x + box.w / 2)

export function placeOf(box: Box): Place {
  const offset = offsetOf(box)
  return { side: Math.abs(offset) < 1 / 3 ? 0 : offset < 0 ? -1 : 1, near: sizeOf(box) >= NEAR }
}
