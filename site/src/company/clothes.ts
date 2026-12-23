import type { Box } from '../vision/boxes.ts'

/** How much of each colour someone wears, on the upper body and the legs. Never the head. It can't be turned back into a picture. */
export interface Clothes { top: Float32Array; legs?: Float32Array }
export interface Picture { data: ArrayLike<number>; width: number; height: number }

/** Where clothes are on someone standing, as parts of their height. The top starts below the chin. */
const TOP = [0.18, 0.48], LEGS = [0.52, 0.85]
/** The middle half of the box, so there is little background in it. */
const MIDDLE = [0.25, 0.75]
/** People are at least this many times as tall as they are wide. It tells how much of them is out of the picture. */
const TALL = 2.7
/** How much of the upper body must be in the picture. A shirt mostly looks the same all over. */
const ENOUGH = 1 / 3
/** Closer to the edge of the picture than this, the rest may be cut off. */
const EDGE = 0.02
/** Fewer dots than this say too little about colours. */
const FEWEST = 100

/** Lightness, then green to red, then blue to yellow. The steps are smaller near grey, where most clothes are. */
const LIGHT = [0, 20, 40, 60, 80, 100], TINT = [-40, -20, -8, 0, 8, 20, 40]
const COLOURS = LIGHT.length * TINT.length ** 2

const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
const bend = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)

/** CIELAB: colours that look alike are close together. */
function toLab(red: number, green: number, blue: number): [number, number, number] {
  const r = linear[red], g = linear[green], b = linear[blue]
  const x = bend((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = bend(0.2126 * r + 0.7152 * g + 0.0722 * b), z = bend((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

/** The step below a value, and how far it is to the next one. So a small change in light is a small change in the result. */
function between(steps: number[], value: number): [number, number] {
  const v = Math.min(Math.max(value, steps[0]), steps.at(-1)!)
  let i = 0
  while (i < steps.length - 2 && v >= steps[i + 1]) i++
  return [i, (v - steps[i]) / (steps[i + 1] - steps[i])]
}

function colours({ data, width }: Picture, left: number, right: number, top: number, bottom: number): Float32Array | undefined {
  const count = (right - left) * (bottom - top)
  if (right <= left || bottom <= top || count < FEWEST) return
  const share = new Float32Array(COLOURS)
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const dot = (y * width + x) * 4
    const [l, a, b] = toLab(data[dot], data[dot + 1], data[dot + 2])
    const [li, lt] = between(LIGHT, l), [ai, at] = between(TINT, a), [bi, bt] = between(TINT, b)
    for (let k = 0; k < 8; k++) {
      const dl = k & 1, da = (k >> 1) & 1, db = k >> 2
      const part = (dl ? lt : 1 - lt) * (da ? at : 1 - at) * (db ? bt : 1 - bt)
      if (part) share[((li + dl) * TINT.length + ai + da) * TINT.length + bi + db] += part / count
    }
  }
  return share
}

/** The colours someone wears, or nothing when too little of them can be seen. */
export function clothesOf(picture: Picture, { x, y, w, h }: Box): Clothes | undefined {
  const noHead = y < EDGE, noFeet = y + h > 1 - EDGE
  const wide = w * picture.width, seen = h * picture.height
  const tall = noHead || noFeet ? Math.max(seen, wide * TALL) : seen
  // Close by, head and feet can both be out of the picture. Then most of what's missing is legs, and where they start is a guess.
  const start = noHead && !noFeet ? (y + h) * picture.height - tall : y * picture.height
  const inside = (v: number) => Math.min(Math.max(Math.round(v), 0), picture.height)
  const [left, right] = MIDDLE.map((m) => Math.round(x * picture.width + m * wide))
  const first = y * picture.height, last = (y + h) * picture.height
  const part = ([from, to]: number[], enough: number) => {
    const top = Math.max(start + from * tall, first), bottom = Math.min(start + to * tall, last)
    // Half a pair of trousers can have other colours than the whole, with shoes or a long coat.
    if (bottom - top < enough * (to - from) * tall - 1) return
    return colours(picture, left, right, inside(top), inside(bottom))
  }
  const top = part(TOP, ENOUGH), legs = noHead && noFeet ? undefined : part(LEGS, 1)
  return top && { top, ...(legs && { legs }) }
}

/** 0 is the same colours, 1 is no colour in common. */
const apart = (a: Float32Array, b: Float32Array) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / 2

/** How different two sets of clothes are, 0 to 1. Legs count only when both show them. */
export const difference = (a: Clothes, b: Clothes) => (a.legs && b.legs ? (apart(a.top, b.top) + apart(a.legs, b.legs)) / 2 : apart(a.top, b.top))
