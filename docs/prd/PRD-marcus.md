# PRD: marcus (working name)

**Type:** create
**Status:** approved
**Branch:** `feat/<issue>-<slug>` into `main`, each pull request checked by one teammate. A ticket can have many pull requests, and is closed by hand
**Finished by:** Mon 4 Jan 2027. 5-9 Jan is buffer only.
**Challenge deadline:** Sat 9 Jan 2027. Demo Weekend: Sun 31 Jan 2027

## Goal
A website where real trail video and sound run through two AI models, and a 3D hiker reacts the way the real backpack clip would. It warns hikers about what they can't see behind them or hear.

**Who it's for:** day hikers in any country with trails, including visually impaired and hearing-impaired hikers. All three groups test and comment on it.

**Build order:** 1) the website, 2) the same website on a phone, 3) a real clip for a backpack. Only step 1 must be finished by 4 January.

## How it behaves

| What happens | What the hiker gets |
|---|---|
| Animal it can name | Its name. Gentle alert when far, strong when near |
| Surely an animal, unsure which | "Animal". Same near and far rule |
| Bird | Nothing |
| Person not seen before on this hike | One gentle "New person behind", then nothing |
| Familiar person | Nothing |
| Scream, shout or whistle | Strong alert, even if the camera sees nobody. Gentle if unsure |
| Rustling bushes | The camera looks harder. At most a gentle "Something nearby" |
| Camera or microphone fails | Says so, and keeps using the other one |

Every alert comes as voice, vibration and screen. Each can be turned off, but never all three. On a laptop, vibration is shown in the 3D scene.

**Animals (10 groups):** bear, big cat, wild pig, monkey, wolf or dog, deer, cattle, elephant, large lizard, bird. Anything else is "animal".

## Done when
- [ ] Anyone can open the website from a link, pick a trail clip or use their webcam, and see the 3D hiker react to the real AI result
- [ ] The vision model names the 10 groups, and says "animal" when unsure
- [ ] It gives one notice for a new person, then stays quiet for them
- [ ] The sound model tells distress calls and rustling from other trail sounds
- [ ] It keeps working with the internet turned off after loading, and sends no video or sound anywhere
- [ ] The same clips can be run through a simple loudness and motion alarm, to compare
- [ ] A test plan is written before testing, then 60+ trials report success rate, false alarms and response time (the challenge asks for 20+)
- [ ] Every alert can be understood without sight, and without hearing
- [ ] Hikers and at least one visually or hearing-impaired person have tried it or commented on it
- [ ] The design note, process log, intro and reflections are ready to hand in

## Out of scope
- The physical clip, real vibration motors and sensors (after the deadline)
- An app-store app. The phone step reuses the website
- Face recognition, or remembering anyone after the hike
- Snake detection: too small and well hidden to promise
- Saying which animals are dangerous, or that something is safe
- GPS, maps, calling rescuers, accounts, a server, storing video

## Architecture
A static website (TypeScript, Vite, Three.js), starting from the 3D mock-up, in `site/`. Python is used only for training.

- **Modules and interfaces**
  - `source`: gives video frames and sound. `open() -> frames, audio`
  - `vision`: finds and names. `look(frame) -> sightings` (kind, how sure, position, size)
  - `company`: remembers people by clothing, in memory only. `meet(crop) -> new | familiar`
  - `hearing`: `listen(samples) -> sounds` (distress, rustle or other, how sure, side if known)
  - `rules`: `decide(sightings, sounds, now) -> alert | none`. Plain written rules, no AI, fully testable
  - `alerts`: `deliver(alert)` as voice, vibration and screen
  - `stage`: the 3D scene. `show(sightings, alert)`
  - `training/vision`, `training/sound`: collect data, train, and export the model files
- **Seams / adapters:** `source` has two adapters (clip, webcam). `rules` takes input from either the AI or the simple alarms, so both are judged on the same clips.

## Decisions
- `docs/adr/adr-0001-run-both-models-in-the-browser.md`: both models run in the browser, not on a server
- `docs/adr/adr-0002-real-video-drives-the-3d-simulation.md`: real footage goes to the AI, and the 3D scene shows the result
- `docs/adr/adr-0003-ready-made-finder-and-our-own-namer.md`: a ready-made model finds, our trained model names
- `docs/adr/adr-0004-remember-people-by-clothing-for-one-hike.md`: people are remembered by clothing, for one hike only

## Assumptions
Not confirmed yet, unless a line says when it was checked. Challenge these.
- The rules allow pre-trained models and public data. **Checked on 26 December 2026:** we found nothing in the rules that forbids them, and no sentence that says "allowed" in those words. We must credit all of them. What we read is in #1.
- Sound: we train the last part of a pre-trained sound model (YAMNet is the first candidate) on public clips and our own recordings.
- The finder will be a small MegaDetector version with a permissive licence. **Checked on 22 December 2026:** the licence is MIT, and it takes 3 to 5 looks a second on the site on our laptop (ADR-0003). A phone is not measured yet.
- iNaturalist has enough photos for the main groups (counts checked 22 Dec). Some are non-commercial only, so each photo's licence is recorded.
- FSD50K covers screams and shouts, but not whistles. The team records whistles and backpack noise.
- Clothing is matched by colour first. A smarter method comes only if tests show it's needed.
- Left or right for sound needs two-channel sound. With one channel, the alert says "nearby".
- Vibration on phones: expected in Chrome on Android. iPhones may not support it from a website.
- The site is hosted on GitHub Pages, since the repo is public.

## Known limits
- A stranger who keeps following becomes "familiar" after the first notice.
- Two people dressed alike may be mixed up, and someone who changes jackets looks new.
- Darkness, rain, fog, wind and animals hidden by plants reduce what it can notice.
- An animal that our model takes for a bird gives no alert. In our photo test this happened to 4 of 724 cut-outs without a bird (`docs/namer.md`). Decided in #46: we keep the cut-off at 0.66.
- Quiet never means safe. It's an extra aid, not a safety device.

## Security
no. There's no login, server, database, payment or secret. Camera, microphone and chosen files stay in the browser. Privacy is covered by ADR-0001 and ADR-0004.

## Layer plan

| L | What | Depends on | UI | Who | By |
|---|------|-----------|----|-----|----|
| 0 | Mock-up becomes the site, and goes online automatically | nothing | UI | Romeo-04 | 23 Dec |
| 1 | Alert rules, with tests, plus the simple loudness and motion alarms | nothing | | Ric | 24 Dec |
| 2 | Finder runs on trail clips and webcam | L0 | UI | Romeo-04 | 27 Dec |
| 3 | Collect photos, then train and export the animal namer | nothing | | acmrsu | 28 Dec |
| 4 | The 3D hiker reacts to live results | L0, L1 | UI | Emyol | 28 Dec |
| 5 | Namer in the site, "animal" fallback, near and far | L2, L3 | | Romeo-04 | 29 Dec |
| 6 | Train and export the sound model | nothing | | acmrsu | 30 Dec |
| 7 | 3D models for the remaining animal groups | L4 | UI | Emyol | 31 Dec |
| 8 | Sound in the site, rustle as a clue for the camera | L1, L6 | | Romeo-04 | 31 Dec |
| 9 | Voice, vibration and screen alerts, failure warnings, works offline | L1, L4 | UI | Ric | 31 Dec |
| 10 | Remember people, and notice new ones | L2 | | acmrsu | 1 Jan |
| 11 | Trial runner: AI and simple alarms on the same clips, results saved as a table | L5, L8 | | Romeo-04 | 1 Jan |
| 12 | Extra: the site on an Android phone with rear camera and vibration | L9 | UI | Romeo-04 | 1 Jan, only if all else is done by then. Otherwise not built |

**Three versions for the judges:** V1 = simple alarms (L0-L1). V2 = vision (L2-L5). V3 = vision and sound (L6-L11).

**If we fall behind, cut in this order:** L12, L7, L10, then rustling. Never cut testing.

## Dates

| When | What |
|---|---|
| Week 1: 22-28 Dec | Site online, rules, finder, animal namer trained, interviews, test plan |
| Week 2: 29 Dec-4 Jan | Sound, people, 3D animals, alerts. **No new features after 1 Jan.** One exception, decided by Ric on 1 January 2027: the clip demo ([PRD-clip-demo.md](PRD-clip-demo.md)), by 4 Jan. Trials 2-3 Jan, documents done 4 Jan |
| Buffer: 5-9 Jan | No planned work and no new features. Only for serious faults, late tests or documents, and handing in |

## Team areas

**Changed by Ric on 1 January 2027.** Until then, acmrsu had the models and Emyol the 3D scene. The layer plan above shows that first split.

| Who | Main area | Also |
|---|---|---|
| Ric (Seedlign) | Any area: rules, alerts, models, 3D scene | Photos, clips, sound recordings, test plan, process log, handing in |
| acmrsu | The clip demo | |
| Romeo-04 | Web: the site, running the models in it, trial runner | Trials, demo flow, design note |
| Emyol | External representative: everything that needs someone from outside the team | Interviews, outsiders who try the site and the demo |

Each ticket has one lead and usually a helper from another area. Everyone must be able to explain the whole system, and writes their own reflection.
