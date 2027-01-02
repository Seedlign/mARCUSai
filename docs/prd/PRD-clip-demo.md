# PRD: the clip demo (working name)

**Type:** create
**Status:** approved by Ric on 1 January 2027
**Lead:** acmrsu
**Branch:** `feat/<issue>-<slug>` into `main`, each pull request checked by one teammate
**Finished by:** Mon 4 Jan 2027
**Belongs to:** [PRD-marcus.md](PRD-marcus.md). This page adds to it and changes none of its behaviour.

## An exception to our own rule
Our plan says no new features after 1 January 2027. This demo is built on 2 to 4 January. **Ric decided on 1 January 2027 to allow it, and only it.** `AGENTS.md` rule 8 and PRD-marcus say so too.

It is a small exception, because the demo is a page of its own. It may read `rules`, but it changes no file that the trials use.

## Goal
A short game in the browser where a visitor puts the backpack clip together from real parts, then decides what it should tell the hiker. After about three minutes they know what is inside, how a picture becomes an alert, and why it stays quiet so often.

**Who it's for:** judges and visitors who have never heard of marcus. Also people who can't use a mouse, see well or hear.

**Why not only the site we have?** That one shows what the AI does with real video. It doesn't show what the clip would be made of. There is no real clip yet, so this is how people can look inside one.

## How it plays

| Level | What the player sees | What the player does | What they learn |
|---|---|---|---|
| 1. Build it | An open, empty clip in 3D that can be turned, with the parts beside it | Puts each part in its place. A wrong place gives a hint, never a penalty | What each part does, and that the parts exist |
| 2. Follow the signal | The closed clip, seen through | Puts four steps in order: sense, AI, rules, alert. Then a light runs along them | The AI says what is there. Written rules decide |
| 3. You decide | The hiker on a trail, and what the AI reports, such as "Animal, 0.9 sure, near" | Picks strong alert, gentle alert or quiet, in 6 rounds | Why a bird gives nothing, and a call for help always goes through |

- **The answer in level 3 comes from our real `rules` code,** not from a list typed by hand. So the game can't teach something that the site doesn't do.
- After each round it says why, in one sentence. At the end it shows how often the player and the rules agreed.
- The end screen links to the real site: "Now see it with real video".
- Any level can be opened at once, so a judge can skip ahead.

## The parts
The 3D model uses the real outside sizes. Facts were read on Raspberry Pi's product pages on 1 January 2027.

| Part | In the model | What we know |
|---|---|---|
| Camera | [Raspberry Pi AI Camera](https://www.raspberrypi.com/products/ai-camera/) | 25 × 24 × 11.9 mm. Sony IMX500 sensor, 12.3 megapixels, 78.3° (±3°) view. It has an AI chip on the camera |
| Small computer | [Raspberry Pi Zero 2 W](https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/) | 65 × 30 mm. Four cores at 1 GHz, 512 MB memory, camera connector |
| Two microphones, left and right | A plain shape | Not chosen |
| Two vibration motors, left and right | A plain shape | Not chosen |
| Battery | A plain shape | Not chosen. We don't know how long it would last |
| Case with a clip | Our own shape | Our own design, made to fit the parts above |

Raspberry Pi says that this camera works with all its models that use the standard camera cable. We own none of these parts and have tried nothing on them.

**Embedded AI** means AI that runs inside the device, with no internet. The demo may say that the clip is designed to work that way. It may **not** say that our models run on these parts. Nobody has tried. Our finder file alone is 29 MB, so it would probably have to be made smaller first.

## Done when
- [ ] Anyone can open it from a link, on a laptop and at phone width, and finish all three levels
- [ ] The camera and the computer have their real outside sizes, and each part says what it does
- [ ] Every answer in level 3 comes from `rules`, and a test proves it for all 6 rounds
- [ ] It works with only a keyboard, without sound, and with reduced motion. A screen reader can read every step
- [ ] Each screen says that this is a design, that the situations are scripted, and that no real clip exists
- [ ] 2 people outside the team finish it and can say what the clip does. Emyol finds them
- [ ] The site, the trials page and all their tests work as before

## Out of scope
- Buying, wiring or programming real hardware
- Running our AI on a Raspberry Pi, or saying how fast it would be
- AI or a webcam in the demo. The site does that already, and the demo links to it
- Accounts, a list of high scores, or saving anything about the player
- Logos of Raspberry Pi or others. We draw the boards ourselves, with simple shapes
- Any change to `rules`, `vision`, `hearing`, `company` or `trials`
- Names of dangerous animals, or saying that something is safe

## Architecture
A page of its own in the same Vite project, as `trials.html` already is: `site/clip.html`, online at `/mARCUSai/clip.html`. It uses TypeScript and Three.js, which we already have, and adds no package.

| Module in `site/src/clip-demo/` | Does | Interface |
|---|---|---|
| `parts.ts` | The parts, with size, text and place. Only data | `PARTS` |
| `game.ts` | Levels, hints and score. Knows nothing about 3D or the page | `next(state, action) -> state` |
| `rounds.ts` | The 6 situations, and what `rules` says about each | `answer(round) -> strong, gentle or quiet` |
| `clip3d.ts` | Draws the clip: open, closed and seen through | `show(state)` |
| `page.ts` | Buttons and text. Joins the others | none |

- Every action is a normal button. Dragging in 3D is an extra, so the keyboard works from the start.
- `rules` wants an animal in two looks in a row before it warns. `rounds.ts` must give it two looks, or the right answer comes out as "quiet".
- Add `clip.html` to the list of pages in `vite.config.js`. The offline download then takes it along by itself, so keep the page small.
- The clip in `world.ts` is drawn large so people can see it, so don't copy its sizes. Draw this one in real millimetres.
- If 3D doesn't start, the game still works with its buttons and text.

## Rules it must follow
- It is never evidence (ADR-0002). No number from the game goes into the results.
- Nothing leaves the browser (ADR-0001). It asks for no camera or microphone.
- Name every source in `docs/credits.md`. Add "Raspberry Pi is a trademark of Raspberry Pi Ltd." to the page, as [their rules](https://www.raspberrypi.com/trademark-rules/) ask.
- The team makes the choices and can explain the code. AI help goes into the process log (#23).

## Assumptions
Not confirmed. Challenge these.
- "Actual camera, actual item" means a 3D model of parts that people can buy, not a photo scan, and not the visitor's own camera.
- This camera and this computer are the right choice. They were picked because they are small and made for each other, not because we tested them.
- The challenge has no rule against a second page. We found none in the [rules](https://yai.sg/rules/) on 1 January 2027. We hand in one main link.

## Plan
About 16 hours for acmrsu. The hours are guesses.

| # | What | Waits for | Hours | By | Priority |
|---|---|---|---|---|---|
| 1 | Show the clip and its real parts in 3D | nothing | 5 | 2 Jan | P1 |
| 2 | Make levels 1 and 2: build the clip, follow the signal | 1 | 4 | 3 Jan | P1 |
| 3 | Make level 3: decide what to tell the hiker | nothing | 4 | 3 Jan | P1 |
| 4 | Test the demo with keyboard, phone and 2 new people, then link it from the site | 1, 2, 3 | 3 | 4 Jan | P1 |

**If we fall behind, cut in this order:** the running light in level 2, dragging, then all of level 2. Levels 1 and 3 together are already a demo.

**Stop rule:** if level 1 or level 3 doesn't work by the evening of 3 January, we don't link the demo from the site. What we hand in never waits for it.
