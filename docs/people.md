# New and familiar people

Friends walking behind you should not set it off again and again. Someone new gives one gentle notice, and after that they are familiar. This follows ADR-0004: clothing only, never faces, and nothing is kept after the hike.

```mermaid
flowchart LR
  F[Finder: a person, 0.5 or surer] --> C[clothesOf: colours of the upper body and legs]
  C --> L[SecondLook: up close, is it an animal after all?]
  L -->|no| M[company.meet]
  L -->|an animal, or nothing| N[Not a person]
  M -->|new, once| R[rules: New person behind]
  M -->|familiar, or not sure| Q[Quiet]
```

## How it works

The code is in `site/src/company/`. It uses no AI.

1. **Clothes.** `clothesOf` counts how much of each colour is in two parts of the box: from below the chin to the waist, and the legs. It skips the head. The result is two lists of 294 shares, which can't be turned back into a picture.
2. **Compare.** `difference` is 0 for the same colours and 1 for no colour in common.
3. **Remember.** `Company.meet` answers `new` once for each person, then `familiar`. It gives no answer while it isn't sure.

| Choice | Value |
|---|---|
| Same person | Clothes differ by less than 0.5 |
| Someone new | Clothes differ by more than 0.55 from everyone's, in 3 looks at most 6 seconds apart. A device without a fast graphics chip needs almost 3 seconds for one look |
| In between | No answer, so it stays quiet |
| Someone it knows, from another side | It keeps up to 8 different looks at each person |
| Legs out of the picture, even partly | It compares the upper body only |
| Close by, part of the upper body out of the picture | A third of it is enough |
| Head and feet both out of the picture | It compares the upper body only, because it can only guess where the legs start |

Everything is in memory. Stopping the video, starting another one or closing the page forgets everyone. The trial runner starts each clip with an empty memory.

## What we measured

One practice clip of a busy park (`docs/credits.md`), 9 seconds, with people we labelled by hand in 9 looks. **This is practice, not a trial result.** The cut-offs were chosen on this same clip, so expect worse on others.

- The most alike clothes in another look belonged to the same person 55 times out of 55. Average colours, which are simpler, got 52.
- The whole crowd: 10 notices. The same clip a second time, and backwards: none.
- The same clip made 15% darker, or 20% lighter, the second time: no wrong notices. 30% darker: 2. 45% darker: 4.

## Known limits

- **People dressed alike are mixed up.** In a clip with about ten people, someone in dark grey was taken for someone in black, so they gave no notice.
- **An animal can be taken for a person.** Up close, from a third of the picture, the finder looks again to catch this. It is still wrong now and then. A device that needs more than a second for one look doesn't look again, because alerts would come too late. If it only gets slow later, what it found counts for three more looks. The trial runner always looks again, because its clip waits. Further away it never looks again. The mistake is rare there, but such an animal can change between "person" and "animal" when it comes and goes.
- **Someone real can get lost up close.** That happened to 7 of 440 practice views of people, when the finder looked again. They have no box, or show as "maybe animal", until a later look sees a person there. Their notice waits too.
- An animal that takes the place of someone who was already checked stays a person while the site can follow it.
- Someone who changes jackets, or walks from sun into deep shade, can look new.
- When someone stands half behind another person, their colours mix. Three looks help, but not always.
- When only the upper body shows, two people in the same shirt but other trousers are one person to it.
- With many people around, notices come 3 seconds apart. People who wait together share one "New people behind".
- Not checked: a real trail, a real webcam, rain covers, night, people of our own team leaving and coming back.
