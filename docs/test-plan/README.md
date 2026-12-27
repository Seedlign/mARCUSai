# The test plan

What we test, what counts as right, and what we aim for. We write it before we test, so we can't move the goal afterwards.

**Status:** drafted by Romeo-04 on 27 December 2026. **Not agreed yet.** Ric leads this (#10), and every number under "Targets" is a proposal. No trial runs before this page is merged.

## The trials

68 trials in five parts. The full list, with each clip and sound, is [trials.csv](trials.csv). The [trial runner](../trials.md) reads that file.

| Part | Trials | What we show it | What should happen |
|---|---|---|---|
| A. Animals | 1-20 | Each of the 9 groups that should give an alert, once near and once far. Two near animals of kinds we didn't train | Near is strong, far is gentle |
| B. People | 21-30 | Someone new, someone who leaves and comes back, a second person, a group | One gentle notice for each new person, then quiet |
| C. Calls for help | 31-44 | 5 screams, 5 shouts and 4 whistles, with an empty trail in view | Strong |
| D. Quiet | 45-62 | Empty trails, birds, laughter, thunder, leaves, steps with a backpack, wind, rain, a stream | Nothing |
| E. Two things at once | 63-68 | Rustling and a half-hidden animal, a whistle while walking, a scream next to a bear, a new person and laughter | See the list |

It needs 38 clips and 30 sounds. Some are used more than once, so we say that next to the results. The clips come from #5 and the sounds from #6.

### Choosing clips and sounds

- Never from the training photos or sounds, and never one of the practice clips in [credits.md](../credits.md).
- A person chooses them by watching and listening. Don't try them on our AI first.
- Mix easy and hard ones: a walking camera, shade, plants in the way.
- **Near** means the animal's longest side is at least a third of the picture's width or height. **Far** means smaller, for the whole clip.
- The thing starts at least 2 seconds into the clip, if possible. The clip goes on for at least 5 seconds after that.
- Write down the source and licence of each one in `docs/credits.md`. Keep the files out of the repo.
- Nobody screams or blows a whistle on a public trail.

If we can't find a clip, we take its trial out before the first run, and say so. At least 60 must stay.

## Before the first run

1. Put the files in one folder, with the names from `trials.csv`.
2. Replace each `?` under `starts` with the second when a person can first see or hear the thing. The runner refuses the plan while a `?` is left. Two people do this together.
3. Set the cut-offs of the simple alarms on practice clips, so they get a fair chance.
4. Commit `trials.csv`. Write down that commit, the laptop and the browser.

From then on nothing changes: not the AI, the rules, the cut-offs, the clips or the targets. If we find a bug that spoils the results, we write it down, fix it, run **all** trials again and keep both tables.

## What counts as right

Two people score the saved table apart from each other, then compare. A third person decides where they differ.

**A trial is right when the expected alert comes within 5 seconds after the thing starts.** After 5 seconds the rules drop an alert as old news.

| Expected | Our AI is right when |
|---|---|
| `strong bear` | A strong "Bear behind" **or** "Animal behind". The gentle one may come first |
| `gentle bear` | A gentle "Bear behind" or "Animal behind", and no strong one |
| `strong animal` | A strong "Animal behind". Any name is wrong |
| `one gentle person` | Exactly one "New person behind" or "New people behind" in the whole clip |
| `gentle person for each` | One notice for each person, or one "New people behind" for both |
| `strong call` | "Call for help". A gentle "Possible call for help" is not enough, but we count those separately |
| `gentle something nearby` | "Something nearby", or an alert for the animal that is really there |
| `nothing` | No alert in the whole clip |

- **A wrong name makes the trial wrong,** even if the right one follows.
- **A false alarm** is an alert for something that isn't there: before it starts, of the wrong kind, or a second notice for the same person. A trial can be right and still have a false alarm. We count both.
- **Response time** is from `starts` to the right alert. Read it from `happened`, because `seconds_to_first_alert` counts any alert.
- **"Did not run"** is not a result. Fix the file or the browser, run that trial again and say so.

## The simple alarms

They get the same clips, sounds and rules, in the same run. They can't name anything or tell a person from an animal, so we score them more kindly:

- In parts A and B, and for the half-hidden animals, any "Animal behind" in time is right, strong or gentle.
- For a call, "Call for help" in time is right. For `nothing`, it's the same as for our AI.

**An alarm that was already ringing** gives no new alert when the thing starts. We propose that this is **not right**, for our AI too: an alert that came for nothing doesn't tell the hiker that something new is there. We say how often it happened, so anyone can count it the other way.

## Targets

**Proposed, for the team to change before the merge.** They say what we think is good enough to show. They are not predictions.

| What | Target for our AI |
|---|---|
| Right, all trials | 75% or more: 51 of 68 |
| Right, in each part | Half or more, so a weak part can't hide |
| Quiet trials (D) with a false alarm | 2 of 18 at most |
| Response time | Half of the right alerts within 2 seconds |
| Names | 9 of 10 names it gives are right |
| Against the simple alarms | More trials right **and** fewer quiet trials with a false alarm |

What we know so far, from practice and from test photos, not from trials:

- Part C is at risk. YAMNet missed two of three short screams, and nobody has tried a real shout ([listener.md](../listener.md)).
- The two half-hidden animals are at risk too. Real leaves never scored high enough to count as rustling.
- The finder misses many large lizards ([namer.md](../namer.md)).

**We report a missed target as missed.**

## What we report

- For our AI and the simple alarms, for each part and in total: how many right, how many false alarms, how many quiet trials with one, and the middle response time.
- Names: right, wrong, and "animal".
- Every mistake in one line, with what probably caused it.
- The whole saved table, how many different clips and sounds we used, and what we didn't test.

These numbers go into the design note (#22).

## Checks by hand

The trial runner can't do these. We report them as done or not done, not as part of the 68.

| Check | How |
|---|---|
| Works without internet | Save the site for offline use, turn the internet off, open it again, run a clip |
| Sends no video or sound | Watch the browser's network list during a clip and with the webcam |
| Camera or microphone fails | Unplug or block each one. It says so, and keeps using the other |
| Works without sight | Someone gets an alert with the screen covered, and says what it was |
| Works without hearing | The same, with the sound off |
| A real phone | Voice, vibration and screen on an Android phone |

## For Ric to decide

1. Are the targets right?
2. Is an alarm that was already ringing not right, as proposed?
3. Is a "Possible call for help" not enough, as proposed?
4. The judges should see three versions: simple alarms, vision, then vision and sound. The runner compares only the first and the last. Do we want the middle one too? It needs a small change before 1 January.
