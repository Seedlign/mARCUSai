# marcus (working name)

A website where real trail video and sound go through two AI models, and a 3D hiker reacts the way the real backpack clip would. This file is for AI assistants. Read `docs/workflow.md` before you change anything.

## Commands

Run these in `site/`.

```
npm ci
npm run dev        # also shows a Network address for a phone
npm test           # logic tests, files named *.test.ts
npm run build      # checks types, then builds. Run it before every pull request
npm run trials     # scores and counts the trials. docs/trials.md explains it
```

Tests use Node's own test runner, so there is nothing extra to install. A test imports files with the `.ts` ending.

## Layout

```
docs/prd/PRD-marcus.md   what we build, how it behaves, the module interfaces
docs/prd/PRD-clip-demo.md   the clip demo: a small game that shows the real parts in 3D. Not built yet
docs/adr/                why it is designed this way
docs/workflow.md         how we work
docs/models.md           how we made the AI models: the whole story on one page
docs/namer.md            our own animal model: how good it is, its mistakes, how to train it, its file format
docs/trials.md           how to run the test clips, and the format of the plan
docs/test-plan/          what we test, what counts as right, our targets, and the list of trials
docs/photos.md           the photos our animal model learns from, how to get them and cut out the animals
docs/listener.md         how the site hears, how good our own sound model is, how to train it, its file format
docs/people.md           how the site tells new people from familiar ones, without faces
docs/alerts.md           how an alert reaches the hiker: voice, vibration and screen
docs/credits.md          source and licence of every model, clip and sound
docs/interviews.md       what we ask hikers, and what we keep, change or drop because of it
site/src/events.ts       the scripted situations and their wording
site/src/main.ts         the page: situations, wrist screen, what the hiker is told
site/src/alert.ts        what an alert is. The rules and the stories make them
site/src/alerts/         the voice, and which ways are on. Never all off
site/src/rules/          when the hiker is told something, and the simple alarms. docs/rules.md explains it
site/src/stage/          the 3D scene. show(sightings, alert) acts out a real video, play(event) a scripted story
site/src/world.ts        forest, people, the wild pig, the monkey, the bird and the clip
site/src/animals.ts      the other seven animals the site can name
site/src/vision/         the finder: people and animals in a video frame, which side and how near. The namer: which animal
site/src/hearing/        the listener: calls for help and rustling, and which side
site/src/company/        remembers people by the colours of their clothes, in memory only
site/src/live/           runs the finder and the listener on a clip or webcam and tells the page what they found
site/src/offline/        keeps the site and the AI on the device, so it works without internet
site/src/trials/         the page trials.html: test clips through our AI and the simple alarms, saved as a table. score.ts counts the scores
site/scripts/            the command npm run trials
training/photos/         the list of training photos, and the scripts that made it, download it and cut out the animals
training/namer/          trains our own animal model on the cut-outs, and counts how often it is right
training/sound/          makes the site's sound model file from Google's, and trains our own part on top of it
```

`rules` uses no AI, and must work without the site or the 3D scene.

## Rules that must never break

1. Camera, microphone and chosen files stay in the browser. No server and no uploads (ADR-0001).
2. No faces. People are remembered by clothing, in memory only. Never save a crop (ADR-0004).
3. The site never says that something is safe, or which animals are dangerous.
4. The site says what is scripted and what is real AI. The 3D scene is never evidence (ADR-0002).
5. This repo is public. No secrets, contact details, interviewee names, proof of eligibility, or text from the private challenge files.
6. Keep training photos out of the repo. Commit the list and the download script. Record the source and licence of every photo, clip, sound and model.
7. Test clips are never used for training. Targets never change after results are seen.
8. No new features after 1 January 2027. One exception, decided by Ric on 1 January 2027: the clip demo in `docs/prd/PRD-clip-demo.md`, until 4 January. It is a page of its own and changes nothing the trials use.
9. Never invent a number, a date or a test result.
10. Never force-push. Never merge a pull request that no teammate has checked. Exception, 23 December 2026, decided by Ric and passed on by Romeo-04: they may merge their own, after an agent's review and a check against the ticket (`docs/workflow.md`).

## Decisions

Read the records in `docs/adr/` that cover what you touch. If a change goes against one, say so before you build. Add a new record or a dated note. Don't rewrite the old one.

## Tickets

Use the `/tickets` skill. A pull request says `Part of #<ticket>`. Never close, reassign or delete someone else's ticket.

## Writing

Plain, short English that a student who joined today can follow.
