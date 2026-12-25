import type { Clothes } from '../company/clothes.ts'
import type { Named } from './names.ts'

/** Something the finder saw. */
export interface Sighting {
  kind: 'animal' | 'person'
  /** How sure the finder is, 0 to 1. */
  sure: number
  /** Only for an animal, and only when our namer is sure enough. Without it, it's just "animal". */
  named?: Named
  /** Only for an animal: our namer has not looked at it often enough yet. */
  checking?: boolean
  /** Only for a person, when enough of their clothes can be seen. */
  clothes?: Clothes
  /** Fractions of the video frame, from the top left. */
  box: Box
}
/** Below this the finder is more likely wrong than right by its own score, so we say "maybe". */
export const isWeak = (s: Sighting) => s.sure < 0.5
export interface Box { x: number; y: number; w: number; h: number }

/** 1 for the same box, 0 for boxes that don't touch. */
export function overlap(a: Box, b: Box) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  if (w <= 0 || h <= 0) return 0
  return (w * h) / (a.w * a.h + b.w * b.h - w * h)
}

/** The finder only takes a square of this many pixels. */
export const SIDE = 640
/** 0.2 comes with the model. A weak animal can still matter, when something rustles. A weak person changes no alert and is often just a thing, so it is left out. */
const CUT_OFF = { animal: 0.2, person: 0.5 }
const VALUES_PER_ROW = 6
const KINDS = ['animal', 'person'] as const // The third class, vehicle, is not used.

/** Where a video of this size sits inside the square. Grey bars fill the rest. */
export function fit(width: number, height: number): Box {
  const scale = SIDE / Math.max(width, height)
  const w = Math.round(width * scale), h = Math.round(height * scale)
  return { x: Math.floor((SIDE - w) / 2), y: Math.floor((SIDE - h) / 2), w, h }
}

export function toSightings(rows: Float32Array, frame: Box): Sighting[] {
  const found: Sighting[] = []
  for (let i = 0; i < rows.length; i += VALUES_PER_ROW) {
    const [x1, y1, x2, y2, sure, label] = rows.subarray(i, i + VALUES_PER_ROW)
    const kind = KINDS[label]
    if (!kind || sure < CUT_OFF[kind]) continue
    const left = Math.max(x1, frame.x), right = Math.min(x2, frame.x + frame.w)
    const top = Math.max(y1, frame.y), bottom = Math.min(y2, frame.y + frame.h)
    const w = right - left, h = bottom - top
    // The finder sometimes calls a grey bar a person. Keep a box only if most of it is on the video.
    if (w <= 0 || h <= 0 || w * h < ((x2 - x1) * (y2 - y1)) / 2) continue
    found.push({ kind, sure, box: { x: (left - frame.x) / frame.w, y: (top - frame.y) / frame.h, w: w / frame.w, h: h / frame.h } })
  }
  return found
}
