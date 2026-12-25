import { isWeak, overlap, type Box, type Sighting } from './boxes.ts'
import { placeOf, sizeOf } from './place.ts'

/** Boxes that overlap this much in two looks are the same person. names.ts follows animals the same way. */
const FOLLOWED = 0.3
/** This much, and two looks at one spot saw the same thing. Not more, because an animal can be smaller than the box it had as a "person". */
const SAME_PLACE = 0.4
/** This much, and two boxes are around one thing. Less can be someone with an animal in front of them. */
const ONE_THING = 0.8
/** An old answer counts for this many looks when there is no time for new ones. For longer, someone real could stay hidden. */
const LASTS = 3
/** One picture can need three looks, and an animal must be in two pictures at most 5 seconds apart. */
const QUICK_MS = 1000

/** Is there time to look again, when the first look took this long? A clip that `waits` always gives it, so a slow device decides the same. */
export const hasTime = (ms: number, waits: boolean) => waits || ms < QUICK_MS

/** Looks at one spot again, drawn so that it fills this part of the finder's square. */
type Again = (spot: Box, part: number) => Promise<Sighting[]>

/** Someone in the last look, who may be an animal. */
interface Spot {
  person: Sighting
  /** The look in which it had its last turn. 0 is not yet. */
  asked: number
  /** What was there then: a person, an animal, or nothing. */
  answer?: Sighting
}

/**
 * Up close, the finder sometimes takes an animal for a person. The mistake often goes away when it sees the same spot at another size.
 * So when someone new is near, it looks at that spot again. They stay a person only if it sees a person there again, and no animal.
 * One spot for each picture, so an alert doesn't wait for a whole crowd. They take turns. Until the first, someone counts as a person, and after that as what was there last.
 * Use a new one for each video.
 */
export class SecondLook {
  private spots: Spot[] = []
  private looks = 0
  /** How many looks in a row there was no time for `again`. */
  private slow = 0

  /** Gives what the first look saw, without the mistakes it found. Leave out `again` when there is no time for it. Everyone then stays what they were for a while. */
  async check(seen: Sighting[], again?: Again): Promise<Sighting[]> {
    this.looks++
    this.slow = again ? 0 : this.slow + 1
    this.spots = follow(seen.filter((s) => s.kind === 'person'), this.slow > LASTS ? [] : this.spots)
    // A person stays one while it can follow them. Far away, the first look decides.
    const open = this.spots.filter((s) => s.answer?.kind !== 'person' && placeOf(s.person.box).near)
    const [next] = [...open].sort((a, b) => a.asked - b.asked || sizeOf(b.person.box) - sizeOf(a.person.box))
    if (next && again) {
      next.asked = this.looks
      next.answer = await whatIsThere(next.person, seen, again)
    }
    let found = seen
    for (const { person, asked, answer } of open) {
      if (!asked || answer?.kind === 'person') continue
      found = found.filter((s) => s !== person)
      // A copy, because the namer writes on it. An old answer is no new look, so on its own it gives no alert.
      if (answer) found = withAnimal(found, { ...answer, ...(asked < this.looks && { checking: true }) })
    }
    return found
  }
}

/** Everyone in this look, with what it knew about them. The best pairs go first, so an animal doesn't pass for the person it stands in front of. */
function follow(people: Sighting[], before: Spot[]): Spot[] {
  const spots = people.map((person): Spot => ({ person, asked: 0 })), taken = new Set<Spot>()
  const pairs = spots.flatMap((spot) => before.map((old) => ({ spot, old, same: overlap(spot.person.box, old.person.box) })))
  for (const { spot, old, same } of pairs.sort((a, b) => b.same - a.same)) {
    if (same <= FOLLOWED || taken.has(spot) || taken.has(old)) continue
    taken.add(spot).add(old)
    // An animal that waits for its next turn is where the first look sees it now.
    Object.assign(spot, { asked: old.asked, answer: old.answer && { ...old.answer, box: spot.person.box } })
  }
  return spots
}

/** The same person, the animal that is there instead, or nothing. */
async function whatIsThere(person: Sighting, seen: Sighting[], again: Again): Promise<Sighting | undefined> {
  // At a half, the finder never took a real person for an animal when we measured it, so an animal is believed.
  const half = decide(person, seen, await again(person.box, 1 / 2))
  // At a quarter, it took the fewest animals for people, so that decides the rest.
  return half?.kind === 'animal' ? half : decide(person, seen, await again(person.box, 1 / 4))
}

/** What one more look says about this person. `seen` is everything in the first look. */
function decide(person: Sighting, seen: Sighting[], found: Sighting[]): Sighting | undefined {
  const animals = found.filter((s) => s.kind === 'animal').sort((a, b) => b.sure - a.sure)
  // Something in almost the same box as this person is not beside them. It is the same thing.
  const beside = seen.filter((s) => overlap(s.box, person.box) <= ONE_THING), others = beside.filter((s) => s.kind === 'person')
  // The box of something beside this person is not about them. One box around both is.
  const here = (s: Sighting, rest: Sighting[]) => overlap(s.box, person.box) > SAME_PLACE && rest.every((o) => overlap(s.box, o.box) <= Math.max(ONE_THING, overlap(s.box, person.box)))
  // A person in the box of an animal still counts, so nobody gets lost when the finder mixes them up.
  const isPerson = found.some((s) => s.kind === 'person' && here(s, others) && !animals.some((a) => overlap(a.box, s.box) > ONE_THING))
  return isPerson ? person : animals.find((s) => here(s, beside))
}

/** The first look may have had this animal too. One box is enough, so the surest stays. But an old answer gives way to one that this look is sure about, or the alert would wait. */
function withAnimal(seen: Sighting[], animal: Sighting): Sighting[] {
  const worth = (s: Sighting) => s.sure + (s.checking || isWeak(s) ? 0 : 1)
  const twin = seen.find((s) => s.kind === 'animal' && overlap(s.box, animal.box) > SAME_PLACE)
  if (twin && worth(twin) >= worth(animal)) return seen
  return [...seen.filter((s) => s !== twin), animal]
}
