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
- **An alert that is already going isn't given again** (`docs/rules.md`). So a simple alarm that rings all the time can have no time after `starts`.
- **One bad clip doesn't stop the run.** If the AI itself stops, the page opens it again for the next trial.

## Why the comparison is fair

- Both get the same pictures and the same sound, 5 times a second. That is about what the live site manages on a laptop.
- Both go through the same rules.
- Clip time is used, not the clock, so a slow computer gives the same decisions. Another device or browser can shrink the picture or calculate slightly differently, so run all trials on one.
- When someone new is close, our AI looks at the same picture up to 3 times (`docs/people.md`). The clip waits for that, on a slow computer too. The live site can't wait. On our laptop it then manages about 2 pictures a second, so its alert can come later than the table says. On a device that needs more than a second for one look, it doesn't look again, so it can take an animal for a person where the table doesn't.
- Both hear the same sound. Our AI listens every 0.4 seconds, the loudness alarm every 0.2 seconds.

Until our own sound model is there (#13), YAMNet's ready-made names stand in, and the table says so.
