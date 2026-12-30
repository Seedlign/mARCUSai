# The test plan

What we test, what counts as right, and what we aim for. We write it before we test, so we can't move the goal afterwards.

**Status:** drafted by Romeo-04 and **agreed by Ric on 27 December 2026**, with the targets below (#10). No trial runs before this page is merged.

## The trials

68 trials in five parts. The full list, with each clip and sound, is [trials.csv](trials.csv). The [trial runner](../trials.md) reads that file.

| Part | Trials | What we show it | What should happen |
|---|---|---|---|
| A. Animals | 1-20 | Each of the 9 groups that should give an alert, once near and once far. Two near animals of kinds we didn't train | Near is strong, far is gentle |
| B. People | 21-30 | Someone new, someone who leaves and comes back, a second person, a group | One gentle notice for each new person, then quiet |
| C. Calls for help | 31-44 | 5 screams, 5 shouts and 4 whistles, with an empty trail in view | Strong |
| D. Quiet | 45-62 | Empty trails, birds, laughter, thunder, leaves, steps with a backpack, wind, rain, a stream. Most sounds are played without a picture | Nothing |
| E. Two things at once | 63-68 | Rustling and a half-hidden animal, a whistle while walking, a scream next to a bear, a new person and laughter | See the list |

It needs 38 clips and 30 sounds. Some are used more than once, so we say that next to the results. The clips come from #5 and the sounds from #6.

### Choosing clips and sounds

- Never from the training photos or sounds, and never one of the practice clips in [credits.md](../credits.md).
- A person chooses them by watching and listening. Don't try them on our AI first.
- Mix easy and hard ones: a walking camera, shade, plants in the way.
- **Near** means the animal is at least a third as wide as the picture, or a third as tall. **Far** means smaller than both, for the whole clip. Leave out clips that are close to the line.
- The thing starts at least 2 seconds into the clip, if possible. The clip goes on for at least 5 seconds after that.
- A sound without a picture lasts at least 10 seconds.
- **Cut every clip and sound to 30 seconds or less.** Since 30 December 2026, a call for help that goes on is told again after 30 seconds ([rules.md](../rules.md)). In a longer clip, a noise that started early could be told again just when the real call comes, and look right by luck.
- In 28 and 29, the second person appears at least 5 seconds after the first.
- Write down the source and licence of each one in `docs/credits.md`. Keep the files out of the repo.
- Nobody screams or blows a whistle on a public trail.

If we can't find a clip, we take its trial out before the first run, and say so. At least 60 must stay.

## Before the first run

1. Put the files in one folder, with the names from `trials.csv`.
2. Replace each `?` under `starts` with the second from the table below, to a tenth. Where `expected` says `seen from ?`, write when the animal is first in the picture. The runner refuses a `?` under `starts`, but not under `expected`, so check that none is left. Two people do this together.
3. Set the cut-offs of the simple alarms on practice clips, so they get a fair chance.
4. Make the plan for the [vision-only run](#the-vision-only-run) from `trials.csv`.
5. Commit both plans. Write down that commit, the laptop and the browser.

| Trials | `starts` is when a person can first |
|---|---|
| Near animals | see the animal **near** |
| Far animals, people | see the animal or the person |
| 28 and 29 | see the **second** person |
| Calls, 65 to 67 | hear the call |
| 63 and 64 | see the animal while the leaves rustle |
| 68 | see the person |

From then on nothing changes: not the AI, the rules, the cut-offs, the clips or the targets.

**A bad score is not a bug.** A bug is something that works differently from what our docs say. If we find one, we write it down, fix it and run **all** trials again, the vision-only run too. We show both tables, and the first one stays our main result.

## What counts as right

Two people score the saved table apart from each other, then compare. A third person decides where they differ.

**A trial is right when the expected alert comes within 5 seconds after the thing starts.** We chose 5 seconds because a later warning helps little. Where the plan says `seen from`, it may come as early as that second. Everywhere else it may come half a second early, because people can't write down the exact moment. An early alert counts as 0 seconds.

| Expected | Our AI is right when |
|---|---|
| `strong bear` | A strong "Bear behind" **or** "Animal behind". The gentle one may come first |
| `gentle bear` | A gentle "Bear behind" or "Animal behind", and no strong one |
| `strong animal` | A strong "Animal behind". Any name is wrong |
| `one gentle person` | "New person behind", exactly once in the whole clip |
| `gentle second person` | "New person behind" for the second person. The first one's notice came earlier and is fine |
| `gentle group` | "New person behind" or "New people behind". More than one notice is fine, but never more than there are people |
| `strong call` | "Call for help". A gentle "Possible call for help" is not enough, but we count those separately. In 67, the bear may give an alert too |
| `gentle something nearby` | "Something nearby", or an alert for the animal that is really there |
| `nothing` | No alert in the whole clip |

- **A wrong name makes the trial wrong,** even if the right one follows.
- **A false alarm** is an alert for something that isn't there: nothing is there yet, it's the wrong kind, or it's a second notice for the same person. An alert for something that a person can really see or hear at that moment is not a false alarm, except for a bird, because birds should give nothing. A trial can be right and still have a false alarm. We count both.
- **Response time** is from `starts` to the right alert. Read it from `happened`, because `seconds_to_first_alert` counts any alert.
- **Computing time is not in it,** because the clip waits for the AI. So we also report `ms_per_look`.
- **"Did not run"** is not a result. Fix the file or the browser, run a plan with only that line and say so.
- **Left and right are not scored.** We say so in the results.

## The simple alarms

They get the same clips, sounds and rules, in the same run. They can't name anything or tell a person from an animal, so we score them more kindly:

- Wherever an animal or a person is expected, in part E too, any "Animal behind" in time is right, strong or gentle, and never a false alarm.
- For a call, "Call for help" in time is right. For `nothing`, it's the same as for our AI.

**An alarm that was already ringing** gives no new alert when the thing starts. This is **not right**, for our AI too: an alert that came for nothing doesn't tell the hiker that something new is there. We say how often it happened, so anyone can count it the other way. In 28 and 29 an alarm may still be ringing for the first person, who was real, so we list those two on their own.

## The vision-only run

The judges see three versions: the simple alarms, our AI with vision only, and our AI with vision and sound. The main run gives the first and the last. This second run gives the middle one, and needs no new code.

- **58 trials, not 68.** Copy `trials.csv` to `trials-vision.csv`. Take out the 10 trials without a clip: 51 to 54 and 57 to 62.
- **No sound.** Write `silence.wav` under `sound` in every line that is left. Make it at least as long as the longest clip. An empty cell is wrong, because the runner then plays the clip's own sound.
- **Run it** after the main run, with the same commit, laptop and browser. Use a second folder, because the runner only reads a plan called `trials.csv`.
- **Score it the same way.** Without sound it can't give a "Call for help", so all 17 trials that expect one (31 to 44 and 65 to 67) will be wrong. That shows what the sound adds.
- **Compare the three versions on these 58 trials only.** Take the other two from the main run, and leave out the simple alarms' lines from this one.
- The targets below are for the main run. This run has none.

## Targets

They say what we think is good enough to show. They are not predictions. If we take trials out, the share stays the same.

| What | Target for our AI |
|---|---|
| Right, all trials | 75% or more: 51 of 68 |
| Right, in each part | Half or more, so a weak part can't hide |
| Quiet trials (D) with a false alarm | 1 in 9 at most: 2 of 18 |
| Response time | Half of the right alerts within 2 seconds |
| Names | 9 of 10 names it gives are right |
| Against the simple alarms | More trials right **and** fewer quiet trials with a false alarm |

What we know so far, from practice and from test photos, not from trials:

- Part C is at risk. In practice, three short screams gave one "possible" call and two nothing, so none of them would be right here. Nobody has tried a real shout ([listener.md](../listener.md)).
- The two half-hidden animals are at risk too. Real leaves never scored high enough to count as rustling.
- Those two points were with YAMNet alone. Since 29 December 2026 our own sound model is in the site. On test recordings it is sure of 102 of 137 screams and shouts, but with noise of 46, and rustling is still weak ([listener.md](../listener.md)). Part C stays at risk. No target changed.
- The finder misses many large lizards ([namer.md](../namer.md)).

**We report a missed target as missed.**

## What we report

From the main run, with all 68 trials:

- For our AI and the simple alarms, for each part and in total: how many right, how many false alarms, how many quiet trials with one, and the middle response time.
- Names: right, wrong, and "animal".
- Every mistake in one line, with what probably caused it.
- The saved tables of both runs, how many different clips and sounds we used, and what we didn't test.

Then the three versions side by side, on the 58 trials of the vision-only run: how many right, and how many false alarms.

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

## What Ric decided

On 27 December 2026, in the review of this plan:

1. The targets are right as proposed. Calls for help may miss theirs. We keep the target and report a miss as a miss.
2. An alarm that was already ringing is not right. We say how often it happened.
3. A "Possible call for help" is not enough. We count those separately.
4. We also run vision without sound, so the judges see all three versions.
