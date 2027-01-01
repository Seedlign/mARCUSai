# The trial runner

Runs the same clips through our AI and the simple alarms, and saves a table. It is the page `trials.html` of the site, a tool for the team. Nothing on the site links to it.

**Status:** the plan's format below was proposed by Romeo-04 on 23 December 2026. The [test plan](test-plan/README.md), which Ric agreed to on 27 December, uses it.

**Don't run the real trials before the test plan is merged.** Use practice clips until then.

## How to use it

1. Put all test clips and sounds in one folder, with a plan called `trials.csv`. Keep the folder out of the repo.
2. In `site/`, run `npm run dev`. Open the address it shows in Chrome on a laptop, with `/trials.html` at the end.
3. Choose the folder, then press Run. A mistake in the plan shows before anything runs.
4. Press "Save the table". If you press Run or Choose first, the page warns you first that the table isn't saved.

The files stay in the browser. On our test laptop it takes about 3 times as long as the clips themselves.

## The plan: `trials.csv`

A spreadsheet can save this. One line for each trial:

```csv
trial,clip,sound,starts,expected
1,boar.mp4,,3.5,strong animal
2,empty-path.mp4,scream.wav,2,strong call
3,,wind.wav,,nothing
```

| Column | Meaning |
|---|---|
| `trial` | Its number or name. Each one once |
| `clip` | A video in the folder. Leave it out for sound only |
| `sound` | Played instead of the clip's own sound. Leave it out to use the clip's own |
| `starts` | The second when the thing to notice starts. Empty is 0 |
| `expected` | What should happen, in the test plan's words |

Record two channels to test left and right. The clip looks backwards, so the left channel is on the hiker's right.

A trial lasts as long as its clip. **Let the clip go on for at least 5 seconds after the thing starts**, because an alert can wait for its turn for that long (`docs/rules.md`).

## The table it saves

Two lines for each trial, one for each side: `our AI` and `simple alarms`. It repeats the plan and adds:

| Column | Meaning |
|---|---|
| `tested` | `our AI` or `simple alarms` |
| `happened` | Every alert the hiker would get, with its second in the clip, or "Nothing". "Did not run" says why |
| `seconds_to_first_alert` | From `starts` to the first alert after it. **Any** alert counts, right or wrong, so read `happened` too. Empty if there was none |
| `ms_per_look` | How long this device usually needed for one picture, with the extra looks, on top of the wait |
| `chip` | `graphics`, or `main` for a device that can't use its graphics chip |
| `started` | When this run started, so two tables are never mixed up |
| `note` | Something to know, such as a clip without sound, or that it can't name animals yet |

It doesn't say who was right. The [test plan](test-plan/README.md) decides that.

- **Alerts before `starts` are in `happened` too.** They are false alarms, unless the plan says otherwise.
- **An alert that is already going isn't given again** (`docs/rules.md`). So a simple alarm that rings all the time can have no time after `starts`. Only "Call for help" comes again, every 30 seconds while the calls go on. For the simple alarms, that is any loud sound. Cut test clips and sounds to 30 seconds or less, so it never happens in a trial. The page doesn't check this.
- **One bad clip doesn't stop the run.** If the AI itself stops, the page opens it again for the next trial.

## Scoring and counting

People decide what is right. These commands only do the copying and the adding up, so two people can't count differently. Run them in `site/`. They never write over a file.

```mermaid
flowchart LR
  R[Saved table] -->|sheets| A[Sheet a] & B[Sheet b]
  A & B -->|compare| C[Agreed sheet]
  C -->|a third person decides the rest, then count| D[results.md]
```

| Step | Command | What it does |
|---|---|---|
| 1 | `npm run trials -- vision <folder>` | Makes the folder for the run without sound, next to the first one: the clips again, the silence and the shorter plan. It refuses a `?` left under `expected`, and words that the test plan doesn't use. Do this before you commit the plan. Clips must be shorter than 5 minutes |
| 2 | `npm run trials -- sheets <results.csv>` | Makes two empty sheets, `a` and `b`, one for each person. Where nothing happened, the score is already there. Notes of the trial runner come along |
| 3 | `npm run trials -- compare <scores-a.csv> <scores-b.csv>` | Makes one agreed sheet, and lists where the two differ. A sheet with a slip goes back first. Cells that differ show both answers until a third person puts in the right one |
| 4 | `npm run trials -- count <trials.csv> <agreed.csv> [<agreed.csv of the run without sound>]` | Checks that every trial of the plan is there, unchanged. Then writes `results.md`: each part, the targets, every mistake, and the three versions. Add what we didn't test by hand |

**Trials that did not run:** run a plan with only those lines, then give both tables to step 2, the first one first. The second table can only fill in what did not run. It can't replace a result. The results say which trials ran again.

### What to write in a sheet

What counts as right is in the [test plan](test-plan/README.md#what-counts-as-right). A spreadsheet can open the sheet. Save it as CSV again.

| Column | Write |
|---|---|
| `right` | `yes` or `no` |
| `right_alert_at` | The second of the right alert, copied from `happened`. The first one, if there are more. Empty when it's not right, or when nothing was expected |
| `false_alarms` | How many of the alerts were false alarms, `0` if none |
| `wrong_names` | Only when our AI gave an animal a name: how many different names were wrong, `0` if none. Else empty |
| `already_ringing` | `yes` when it's not right because an alarm was already going when the thing started. Else empty |
| `why` | For a mistake: what probably caused it, in a few words |

Steps 3 and 4 refuse a score that goes against the plan's table, both ways: a gentle alert that counts as a strong one, or a right alert that counts as wrong. **They can't see the clip.** So a person must still judge the false alarms, an alarm that was already ringing, the names in clips without an expected animal, and if the right one was noticed in 28 to 30, 63 and 64.

Two things it takes for granted:

- In an animal clip and in a quiet one, no other animal is in the picture. So any other name is wrong. Leave out a clip that shows a second kind of animal.
- "Exactly once" for a new person also means no "New people behind".

## Why the comparison is fair

- Both get the same pictures and the same sound, 5 times a second. That is about what the live site manages on a laptop.
- Both go through the same rules.
- Clip time is used, not the clock, so a slow computer gives the same decisions. Another device or browser can shrink the picture or calculate slightly differently, so run all trials on one.
- When someone new is close, our AI looks at the same picture up to 3 times (`docs/people.md`). The clip waits for that, on a slow computer too. The live site can't wait. On our laptop it then manages about 2 pictures a second, so its alert can come later than the table says. On a device that needs more than a second for one look, it doesn't look again, so it can take an animal for a person where the table doesn't.
- Both hear the same sound. Our AI listens every 0.4 seconds, the loudness alarm every 0.2 seconds.

Our own sound model is in the site since 29 December 2026. Without its files, YAMNet's ready-made names stand in, and the table says so.
