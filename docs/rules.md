# When the hiker is told something

The AI only says what it sees and hears. These rules decide what the hiker gets. They are plain code with no AI, in `site/src/rules/rules.ts`, with their tests in `rules.test.ts`.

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
| New person | "New person behind", gentle, once. If more come before the hiker is told, one "New people behind" for all of them |
| Familiar person | Nothing |
| Call for help | "Call for help", strong, even with nobody in view. Again every 30 seconds while the calls go on. "Possible call for help", gentle, if unsure |
| Rustling | For 5 seconds, a weak animal guess is enough for a gentle "Something nearby" |
| Camera or microphone fails | Says so once, and keeps using the other one |

## What we had to choose

The PRD doesn't answer these. Each one is a named number or a short line in the code, so it's easy to change.

| Question | Choice for now |
|---|---|
| When do we believe it? | From 0.5. Below that, a call is "possible" and an animal gives nothing |
| Is one look enough? | No. An animal must be there in two looks in a row, at most 5 seconds apart. On a practice clip, one look called a rock an animal. It costs about 0.2 seconds on a laptop, and about half a second while the finder looks again at someone close (`docs/people.md`). It takes longer when several are close, because they take turns |
| What if a device needs more than 5 seconds for each look? | Then no animal can give an alert. The page says "this device is too slow to warn about animals", in a line that a screen reader reads too. Calls for help still work |
| It has no name yet? | It waits until our namer has looked at it twice, usually the same two looks. One that moves too fast to follow is told as "Animal behind" at the third look in a row. That can also happen for a bird that flies past, because nothing knows it is a bird yet. If a name comes later, the hiker is told once more, with the name |
| Far in one look and near in the next? | The newest look decides |
| A call for help during a look? | It waits until that look is done. On a laptop without a fast graphics chip, one look takes about 2.6 seconds, so the call can come that much later |
| Nobody has the page in view? | When the tab is hidden, looking and listening both pause, so there are no alerts. A phone with its screen off probably does the same. Nobody has tried that yet (#25) |
| Does the same alert repeat? | Only a sure call for help: 30 seconds after the hiker was told, the next sure call is told again, so nobody who keeps calling is forgotten. A new strong alert always goes before it. A gentle one waits for it, like for any strong alert, and can get too old. Everything else comes again only when it gets stronger, when it comes back after more than 10 seconds, or when an animal was only far for more than 10 seconds and comes close again |
| A weaker call after a strong one? | It's the end of the same call, so nothing |
| Two things at once? | Strong before gentle. Then call, animal, failure, person, "something nearby" |
| How close together? | 3 seconds apart, unless the next one is stronger, or is strong and new right after a call that was told again. It waits up to 5 seconds, then it's dropped. A notice about someone new waits for as long as someone is in view, because it comes only once |
| Only rustling, nothing seen? | Nothing. It could be the wind |
| It had a name, and now it's just "animal"? | The same animal, so nothing new, also when the name comes back. The price: another animal may not be told while a near one without a name is around, even if the first has left |
| Someone who may be new or familiar? | Nothing, until it's sure. `docs/people.md` explains how it tells |

## How to use it

```ts
const rules = new Rules()                     // new ones for each hike or clip
const alert = rules.decide(seen, heard, now)  // after every look
```

- Call it once for each look, with what was heard since the last one.
- `seen` and `heard` hold only what is new. `[]` means nothing, `null` means the camera or microphone doesn't work.
- `now` is in milliseconds. The trials use the clip's own time, so a clip always gives the same decisions. The live site uses a clock that never jumps (`performance.now()`).
- An alert comes back once. Only a call for help that goes on comes again. `rules.still(now)` gives what the hiker was told and is still there: the strongest, then the newest. So a screen never goes blank too early.
- `checking` on an animal means it needs another look first, by our namer or by the finder (`docs/people.md`).
- `unplaced` on an alert means it has no side: a call heard with one microphone, or a camera that stopped. The screen then shows no direction.
- `broken` on an alert means the camera or the microphone doesn't work. It has no side either, and the screen says "Check the clip".
- `met: 'new'` is given once for each person.

## The simple alarms

Our AI has to beat these. They are in `site/src/rules/alarms.ts` and use no AI. Both go through the same rules, so the comparison is fair.

| Alarm | What it does |
|---|---|
| `loudness` | Anything loud is a call for help. With two channels, the louder one gives the side |
| `motion` | Anything that moves is an animal. A lot of movement is near |

**An alarm that is already going** when the thing to notice starts gives no new alert, so the table shows no time for it. The [test plan](test-plan/README.md) says that is not right, and that we say how often it happens (decided by Ric on 27 December 2026, #10).

Their cut-offs are starting values. Set them on practice clips, before the trials, and give the alarms a fair chance: a weak opponent proves nothing.
