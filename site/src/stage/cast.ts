import { isWeak, type Sighting } from '../vision/boxes.ts'
import type { Group } from '../vision/names.ts'
import { offsetOf, sizeOf } from '../vision/place.ts'

/** A body in the 3D scene that stands for something the finder sees. x: left -, right +. z: behind the hiker +. */
export interface Part {
  kind: Sighting['kind']
  /** Which animal, if it could be named. */
  group?: Group
  on: boolean
  x: number
  z: number
}
interface Role extends Part { goalX: number; goalZ: number; seenAt: number }

const BODIES = 4 // of each kind, so a crowd stays readable
/** The finder often misses someone for a look or two. In milliseconds, because a slow device takes long for one look. */
const LEAVES_AFTER = 1000
/** Further than this, in metres of the scene, it's someone else and not one body that slides across. */
const SAME = 1.5
// Chosen so everyone stays in view of the scene's camera, on a laptop and on a phone.
export const NEAREST = 1.7, FARTHEST = 4.4
const SPREAD = 0.6

/** Where a body that is long in front stands. Near the clip it steps `back`, so the camera sees its face. Far away it doesn't, or it leaves the picture. */
export const standAt = (z: number, back = 0) => z + (back * (FARTHEST - z)) / (FARTHEST - NEAREST)

/** The box says roughly where to stand. It's a picture of the result, not a measured distance. */
function spotOf({ box }: Sighting) {
  const z = Math.min(FARTHEST, Math.max(NEAREST, 1.5 * sizeOf(box) ** -0.55))
  return { x: offsetOf(box) * SPREAD * z, z }
}

/** Decides which body plays which sighting, and keeps it from one look to the next. */
export class Cast {
  private roles: Role[] = (['person', 'animal'] as const).flatMap((kind) =>
    Array.from({ length: BODIES }, () => ({ kind, on: false, x: 0, z: 0, goalX: 0, goalZ: 0, seenAt: 0 })))
  get parts(): readonly Part[] { return this.roles }

  /** Give it every look, and when that was in milliseconds. */
  see(list: Sighting[], now: number) {
    for (const kind of ['person', 'animal'] as const) {
      const free = this.roles.filter((r) => r.kind === kind)
      const seen = list.filter((s) => s.kind === kind && !isWeak(s)).sort((a, b) => sizeOf(b.box) - sizeOf(a.box)).slice(0, BODIES)
      for (const s of seen) {
        const spot = spotOf(s)
        // The closest body carries on as this one. If none is close, one that's off stage comes in.
        const gap = (r: Role) => {
          const away = Math.hypot(r.goalX - spot.x, r.goalZ - spot.z)
          return !r.on ? SAME : away < SAME ? away : SAME + away
        }
        const role = free.reduce((a, b) => (gap(b) < gap(a) ? b : a))
        free.splice(free.indexOf(role), 1)
        if (gap(role) >= SAME) Object.assign(role, spot)
        Object.assign(role, { on: true, group: s.named?.group, seenAt: now, goalX: spot.x, goalZ: spot.z })
      }
      for (const r of free) if (now - r.seenAt >= LEAVES_AFTER) r.on = false
    }
  }

  glide(dt: number) {
    const k = 1 - Math.exp(-4 * dt)
    for (const r of this.roles) {
      r.x += (r.goalX - r.x) * k
      r.z += (r.goalZ - r.z) * k
    }
  }

  clear() {
    for (const r of this.roles) r.on = false
  }
}
