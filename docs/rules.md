# When the hiker is told something

The AI only says what it sees and hears. These rules decide what the hiker gets. They are plain code with no AI, in `site/src/rules/rules.ts`, and every rule below has a test.

```mermaid
flowchart LR
  A[Our AI] --> R[rules.decide]
  B[Simple alarms] --> R
  R --> T[One alert, or nothing]
```

## From the PRD

| What happens | What the hiker gets |
|---|---|
| Animal, far or near | "Bear behind", gentle or strong. "Animal behind" when it has no name |
| Bird | Nothing |
| New person | "New person behind", gentle, once |
| Familiar person | Nothing |
| Call for help | "Call for help", strong, even with nobody in view. "Possible call for help", gentle, if unsure |
| Rustling | For 5 seconds, a weak animal guess is enough for a gentle "Something nearby" |
| Camera or microphone fails | Says so once, and keeps using the other one |

## What we had to choose

The PRD doesn't answer these. Each one is a named number or a short line in the code, so it's easy to change.

| Question | Choice for now |
|---|---|
| When do we believe it? | From 0.5. Below that, a call is "possible" and an animal gives nothing |
| Is one look enough? | No. An animal must be there in two looks in a row. On a practice clip, one look called a rock an animal. It costs about 0.2 seconds on a laptop |
| Does the same alert repeat? | No. Only when it gets stronger, or comes back after more than 10 seconds |
| Two things at once? | Strong before gentle. Then call, animal, failure, person, "something nearby" |
| How close together? | 3 seconds apart, unless the next one is stronger. It waits up to 5 seconds, then it's dropped |
| Only rustling, nothing seen? | Nothing. It could be the wind |
| Someone who may be new or familiar? | Nothing, until it's sure. `docs/people.md` explains how it tells |

## How to use it

```ts
const rules = new Rules()                     // new ones for each hike or clip
const alert = rules.decide(seen, heard, now)  // after every look
```

- Call it once for each look, with what was heard since the last one.
- `seen` and `heard` hold only what is new. `[]` means nothing, `null` means the camera or microphone doesn't work.
- `now` is in milliseconds. Use the clip's own time, so a clip always gives the same decisions.
- An alert comes back once. `rules.still(now)` gives what the hiker was told and is still there, so a screen never goes blank too early.
- `met: 'new'` is given once for each person.

## The simple alarms

Our AI has to beat these. They are in `site/src/rules/alarms.ts` and use no AI. Both go through the same rules, so the comparison is fair.

| Alarm | What it does |
|---|---|
| `loudness` | Anything loud is a call for help. With two channels, the louder one gives the side |
| `motion` | Anything that moves is an animal. A lot of movement is near |

Their cut-offs are starting values. Set them on practice clips, before the trials, and give the alarms a fair chance: a weak opponent proves nothing.
