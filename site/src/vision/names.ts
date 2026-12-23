import type { Box } from './boxes.ts'

/** The animals the site can name. Anything else is just "animal". */
export const GROUPS = ['bear', 'big cat', 'wild pig', 'monkey', 'wolf or dog', 'deer', 'cattle', 'elephant', 'large lizard', 'bird'] as const
export type Group = (typeof GROUPS)[number]

/** "Wild pig" when it could be named, or else "Animal" or "Person". */
export function nameOf(kind: 'animal' | 'person', group?: Group): string {
  const name = group ?? kind
  return name[0].toUpperCase() + name.slice(1)
}

export interface Named {
  group: Group
  /** 0 to 1, from our own namer. Not the same as how sure the finder is that it's an animal. */
  sure: number
}

/** namer.json, which comes with the model. docs/namer.md explains each part. */
export interface Settings {
  groups: (Group | 'other animal')[]
  size: number
  mean: number[]
  std: number[]
  sureFrom: number
}

export function readSettings(file: unknown): Settings {
  const s = (file ?? {}) as Settings
  const need = (ok: boolean, what: string) => { if (!ok) throw new Error(`namer.json: ${what}`) }
  const three = (list: unknown, ok: (n: number) => boolean) => Array.isArray(list) && list.length === 3 && list.every((n) => Number.isFinite(n) && ok(n))
  need(Array.isArray(s.groups) && s.groups.length > 0, 'groups must be a list of names')
  for (const g of s.groups) need(g === 'other animal' || GROUPS.includes(g), `the site doesn't know the group "${g}"`)
  need(new Set(s.groups).size === s.groups.length, 'a group is listed twice')
  need(Number.isInteger(s.size) && s.size > 0, 'size must be a whole number of pixels')
  need(three(s.mean, () => true), 'mean must be three numbers')
  need(three(s.std, (n) => n > 0), 'std must be three numbers above 0')
  need(s.sureFrom > 0 && s.sureFrom <= 1, 'sureFrom must be between 0 and 1')
  return s
}

/** Checks one answer from the model. */
export function readScores(output: ArrayLike<number>, { groups }: Settings): number[] {
  const scores = Array.from(output)
  if (scores.length !== groups.length) throw new Error(`The namer gave ${scores.length} scores for ${groups.length} groups`)
  const sum = scores.reduce((a, b) => a + b)
  if (!(scores.every((n) => n >= 0) && Math.abs(sum - 1) < 0.01)) throw new Error("The namer's scores must be 0 or more and add up to 1. Is the softmax missing?")
  return scores
}

/** The square to cut out of the picture, in pixels. It only leaves the picture when it can't fit, and the rest is grey. */
export function cutOut(box: Box, width: number, height: number) {
  const w = box.w * width, h = box.h * height
  const side = Math.round(Math.max(w, h))
  const start = (middle: number, whole: number) =>
    Math.round(side > whole ? (whole - side) / 2 : Math.min(whole - side, Math.max(0, middle - side / 2)))
  return { x: start(box.x * width + w / 2, width), y: start(box.y * height + h / 2, height), side }
}

function overlap(a: Box, b: Box) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  if (w <= 0 || h <= 0) return 0
  return (w * h) / (a.w * a.h + b.w * b.h - w * h)
}

/** An animal it follows from look to look. */
export interface Animal {
  box: Box
  looks: number[][]
  missed: number
  /** How often in a row it may have moved too far to follow. */
  lost: number
}
const LOOKS = 5 // about a second on a laptop
const ENOUGH = 2 // as many as the rules need, so waiting for a name costs no time
const SAME = 0.3 // boxes that overlap this much are the same animal
const LOOKS_TO_FORGET = 3
const TOO_FAST = 2 // lost this often, it may never get a name, so it doesn't wait for one

/** Names animals from their last few looks together, so one odd look doesn't change a name. */
export class Names {
  private animals: Animal[] = []
  private settings: Settings
  constructor(settings: Settings) { this.settings = settings }

  /** Give it every animal of one look. It says which ones they are, in the same order. */
  follow(boxes: Box[]): Animal[] {
    const known = [...this.animals]
    const now = boxes.map((box) => {
      const best = known.reduce<Animal | undefined>((a, b) => (overlap(b.box, box) > (a ? overlap(a.box, box) : SAME) ? b : a), undefined)
      if (best) known.splice(known.indexOf(best), 1)
      const animal = best ?? { box, looks: [], missed: 0, lost: 0 }
      if (!best) this.animals.push(animal)
      return { best, animal: Object.assign(animal, { box, missed: 0 }) }
    })
    // One that was here in the last look and now isn't may be any of the new ones.
    const lost = Math.max(0, ...known.filter((a) => !a.missed).map((a) => a.lost + 1))
    for (const { best, animal } of now) animal.lost = best ? 0 : lost
    for (const a of known) a.missed++
    this.animals = this.animals.filter((a) => a.missed < LOOKS_TO_FORGET)
    return now.map(({ animal }) => animal)
  }

  /** Adds the model's scores for one look at an animal. */
  add(animal: Animal, scores: number[]) { animal.looks = [...animal.looks, scores].slice(-LOOKS) }

  /** Its name, nothing when it isn't sure or can't keep up, or 'checking' when it hasn't looked often enough. */
  nameOf({ looks, lost }: Animal): Named | 'checking' | undefined {
    if (looks.length < ENOUGH) return lost < TOO_FAST ? 'checking' : undefined
    const mean = this.settings.groups.map((_, i) => looks.reduce((sum, look) => sum + look[i], 0) / looks.length)
    const sure = Math.max(...mean), group = this.settings.groups[mean.indexOf(sure)]
    return group !== 'other animal' && sure >= this.settings.sureFrom ? { group, sure } : undefined
  }

  /** For a new video. */
  forget() { this.animals = [] }
}

/** Which animals to score in this look: the ones it has looked at least, then the first. */
export const nextOf = (animals: Animal[], most: number) => [...animals].sort((a, b) => Math.min(a.looks.length, ENOUGH) - Math.min(b.looks.length, ENOUGH)).slice(0, most)
