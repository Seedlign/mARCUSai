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
interface Role extends Part { goalX: number; goalZ: number; missed: number }

const BODIES = 4 // of each kind, so a crowd stays readable
const LOOKS_TO_LEAVE = 3 // the finder often misses someone for a look or two
// Chosen so everyone stays in view of the scene's camera, on a laptop and on a phone.
const NEAREST = 1.7, FARTHEST = 4.4, SPREAD = 0.6

/** The box says roughly where to stand. It's a picture of the result, not a measured distance. */
function spotOf({ box }: Sighting) {
  const z = Math.min(FARTHEST, Math.max(NEAREST, 1.5 * sizeOf(box) ** -0.55))
  return { x: offsetOf(box) * SPREAD * z, z }
}

/** Decides which body plays which sighting, and keeps it from one look to the next. */
export class Cast {
  private roles: Role[] = (['person', 'animal'] as const).flatMap((kind) =>
    Array.from({ length: BODIES }, () => ({ kind, on: false, x: 0, z: 0, goalX: 0, goalZ: 0, missed: 0 })))
  get parts(): readonly Part[] { return this.roles }

  see(list: Sighting[]) {
    for (const kind of ['person', 'animal'] as const) {
      const free = this.roles.filter((r) => r.kind === kind)
      const seen = list.filter((s) => s.kind === kind && !isWeak(s)).sort((a, b) => sizeOf(b.box) - sizeOf(a.box)).slice(0, BODIES)
      for (const s of seen) {
        const spot = spotOf(s)
        const gap = (r: Role) => (r.on ? Math.hypot(r.x - spot.x, r.z - spot.z) : Infinity)
        // The closest body carries on as this one. A body that's off stage comes last.
        const role = free.reduce((a, b) => (gap(b) < gap(a) ? b : a))
        free.splice(free.indexOf(role), 1)
        if (!role.on) Object.assign(role, spot)
        Object.assign(role, { on: true, group: s.named?.group, missed: 0, goalX: spot.x, goalZ: spot.z })
      }
      for (const r of free) if (++r.missed >= LOOKS_TO_LEAVE) r.on = false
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
