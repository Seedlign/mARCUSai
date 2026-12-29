# How we made the AI models

The whole story on one page: which models marcus uses, which one we trained, how good it is, and what is not done. The numbers are from 22 to 29 December 2026. The linked pages have the details.

## The short version

- marcus uses four AI models. **We trained two of them: the namer, which says which animal it is, and the last part of the listener, which hears a call for help.** The other two are ready-made.
- When the namer gives a name to a kind of animal it learned from, the name is right 97% of the time (370 of 381). For kinds of animals it never learned, it says just "animal" 84% of the time (162 of 194).
- It is careful. When the finder has found the animal, the namer gives the right name for 72% of the ten groups. For almost all the others it says "animal". **Counting the photos where the finder failed too, 54% get the right name** (370 of 691).
- Our sound model is sure of 74% of the screams and shouts it never heard before (102 of 137). Google's model alone manages 31%. With trail noise ours drops to 34%, and it gives more wrong calls than Google's: 16 in 486 other sounds, against 6.
- The trials with real trail clips are not done yet (#21).

## Four models, and one part without AI

```mermaid
flowchart TB
  V[Video] --> F["Finder: where is an animal or a person?<br>Ready-made"]
  F -->|animal| N["Namer: which animal?<br>Trained by us"]
  F -->|person| P["Clothing colours: new or familiar?<br>No AI"]
  S[Sound] --> Y["YAMNet: what does it sound like?<br>Ready-made"]
  Y --> L["Our listener: call for help or rustling?<br>Trained by us"]
  N --> R["Written rules decide about the alert<br>No AI"]
  P --> R
  L --> R
  Y -->|whistle| R
```

| Part | Model | Made by | Size |
|---|---|---|---|
| Finder | MegaDetector V6, `MDV6-mit-yolov9-c` | Microsoft | 29 MB |
| Namer | Started from MobileNetV2, then trained on animal photos | Us, starting from a torchvision model | 9 MB |
| Listener, first part | YAMNet | Google | 16 MB |
| Listener, last part | A small network on top of YAMNet | Us | 0.5 MB |

All of them run in the browser, so no video or sound leaves the device ([ADR-0001](adr/adr-0001-run-both-models-in-the-browser.md)).

Other pages say "two AI models": one for seeing and one for hearing. The one for seeing is really two, the finder and the namer. The one for hearing is YAMNet with our part on top.

**Why two models for seeing?** One model that finds and names needs photos with a box drawn around each animal. The open photos we could get only say which animal it is. So a ready-made model finds the animal, and ours names it ([ADR-0003](adr/adr-0003-ready-made-finder-and-our-own-namer.md)).

## 1. The finder: chosen, not trained

We chose it for its licence (MIT) and because it runs in a browser. On our laptop it took about 7 looks a second alone, and about 5 on the site (22 December). On 25 December the site managed 3 or 4.

We didn't train it further. We worked around its mistakes in our own code:

| What went wrong | What we changed |
|---|---|
| It called rocks on an empty path "animal" | Anything under 50% sure is only "maybe", and an animal alert needs two looks |
| It gave things a weak person score, so the site said "Maybe person" | A person under 50% sure is not shown |
| It called some animals close to the camera a person, such as a teammate's cat | When someone new is near, the site looks at that spot again at another size. Until that second look, it counts as a person |

We tried the last change on 148 views where the finder had called an animal a person. Afterwards 87 showed an animal, 37 "maybe animal", 18 nothing, and 6 still a person. Of 440 close views of real people, 7 lost their person box for a moment. This was practice with photos and one clip, not a trial. It also costs time: one picture then takes 2 or 3 looks, so the site manages about 2 pictures a second. A device that needs more than a second for one look skips it.

## 2. The namer: trained by us

### The photos

We listed 5,467 photos from iNaturalist, only with licences that allow reuse (CC0, CC BY and CC BY-SA). Then we split them into three parts before any training. One sighting is never in two parts, so the final test hardly ever shows an animal the model has already seen.

The site gives the namer a cut-out of the animal, not the whole photo. So we ran our finder on every photo and cut the animals out the way the site does:

| Part | What it is for | Photos | Cut-outs |
|---|---|---|---|
| `train` | Learning | 3,626 | 2,860 |
| `choose` | Picking settings | 775 | 609 |
| `test` | The final test, once | 1,066 | 774 |

Most missing cut-outs are photos where the finder saw no animal (1,118). We also left out 53 where its box was around something else, and 53 that may show a person. The `test` part has 194 cut-outs of animals we **held back**, such as kangaroos and tortoises. The namer never learned from those kinds. More in [photos.md](photos.md).

### The training

- **The start:** MobileNetV2, a small model that already learned from ImageNet, a big set of photos. We replaced its last layer with one for our groups: ten kinds of animal, and "other animal".
- **What it learned:** the first layers only see edges and colours, so we left them as they were. The rest learned from our cut-outs.
- **Closer to a trail:** each time it saw a photo, we changed it a little: another crop, mirrored, darker or lighter, sometimes blurred or grey.
- **Small groups count as much as big ones:** a mistake in a small group weighed more.
- **The time:** 14 rounds took about 50 minutes on a laptop's processor. Its graphics card, an RTX 3050, was not used.

After each round we counted how often the highest score was right on `choose`, with every group counting the same. It went from 72.2% after the first round to 85.3% after the last.

**We tried twice as many rounds.** That gave 86.1%. We had decided to switch only for 1.5 points or more, so we kept the first model.

### When is it sure enough?

A wrong name is worse than "animal". Before the training we fixed a rule: take the lowest score, from 0.5, where at least 95% of the names on `choose` are right. That gave **0.66**. Below it, the site says "animal". On a video, the site also averages up to 5 looks and needs at least 2.

### The result

The final test ran once, on 24 December 2026. We changed nothing afterwards.

| | `choose` | Final test |
|---|---|---|
| Names that are right, without held-back animals | 95% (390 of 410) | **97% (370 of 381)** |
| Cut-outs of the ten groups with the right name | 72% (390 of 540) | **72% (370 of 517)** |
| All photos of the ten groups with the right name, also where the finder failed | not counted | **54% (370 of 691)** |
| Held-back animals called just "animal" | none in this part | **84% (162 of 194)** |

The two columns are close, so the model didn't only fit the photos we picked its settings on. If we count the held-back animals too, 90% of the names in the final test are right (370 of 413).

**Why 72% here and 85% above?** The 85% counts the highest score, even when the model is unsure, and includes "other animal". The 72% counts only names it was sure enough to say, for the ten groups.

- **Best:** large lizard (100%), elephant (87%), bird (86%).
- **Weakest:** wild pig (43%). For half of the wild pigs it says "animal". That is well below its 63% on `choose`.
- **Large lizards look better than they are.** The finder sees only 41% of them, and without a box there is no name.
- **"Bird" gives no alert,** so a wrong "bird" hides an animal. That happened to 4 of the 724 cut-outs without a bird.

The table for each group and the most common mistakes are in [namer.md](namer.md).

## 3. The listener: our last part on a ready-made model

Every 0.4 seconds YAMNet, from Google, gets about the last second of sound and turns it into 1,024 numbers. Our own small model reads those numbers and says: a call for help, rustling, or something else. Whistles still come from YAMNet, because we found no whistles to train on.

- **The sounds:** 2,282 recordings from FSD50K, an open collection. 1,659 to learn from and 623 for the test, and nobody has sounds in both.
- **Closer to a trail:** the model also heard every recording with wind, water, steps, a backpack, insects or birds on top, and at other loudness levels.
- **The time:** about two minutes on a laptop, after 15 minutes of listening by YAMNet.

The final test ran once, on 29 December 2026. A strong call is one the site is sure of:

| | Ours | Google's YAMNet alone |
|---|---|---|
| Screams and shouts with a strong call | **74% (102 of 137)** | 31% (42 of 137) |
| The same, with trail noise | **34% (46 of 137)** | 9% (13 of 137) |
| Other sounds with a wrong strong call | 3.3% (16 of 486) | 1.2% (6 of 486) |
| The same, with trail noise | 1.9% (9 of 486) | 0.8% (4 of 486) |

Laughter gave 2 wrong calls in 58 recordings, thunder and insects none, a backpack 2 in 50. Cheering crowds are the hardest: 4 in 40. **Rustling is still weak:** it was sure of 2 of the 10 recordings of leaves. Part of the gain is only that ours is less strict, and with noise that is most of it. The whole story, also about the rule we changed before the test, is in [listener.md](listener.md).

## 4. People: no AI model

The site compares the colours of people's clothes to tell someone new from someone familiar. It never uses faces, and it forgets everyone when the video stops. More in [people.md](people.md).

## How we kept the numbers honest

- The rules for choosing were fixed before we saw the results. For the sound model we changed one rule after the check on the training sounds, and before the test. [listener.md](listener.md) says why.
- Each final test is used up. The scripts refuse to run it again in the same folder. A changed model needs new test photos or sounds.
- Test clips are never used for training.
- We also count the photos where the finder failed, not only the ones where the namer had a chance.

## What we don't know yet

- **How well it works on a trail.** The photos are probably sharper than video from a moving backpack. The trials will show it (#21), next to a simple loudness and motion alarm.
- **How fast it is on a phone.** We only measured laptops.
- **Asian bears and tigers.** The final test has only one cut-out of an Asian black, sun or sloth bear, and one of a tiger. So the scores say almost nothing about them.
- **How new the held-back animals really were.** ImageNet has some of the same kinds, so the starting model may have seen them. For four kinds we don't find in its list, it says "animal" for 43 of 57 (75%).
- **If ImageNet's terms matter.** A copy on Hugging Face says its photos are only for non-commercial research and education. We found nothing that says if that covers a model that started from one trained on them ([credits.md](credits.md)).
- **If every cut-out is right.** An AI assistant looked at all of them, most only as small pictures. No teammate has.

## Do it again

1. Get the photos and cut out the animals: [photos.md](photos.md).
2. Train and score the namer: [namer.md](namer.md).
3. Make the site's sound file from Google's: `training/sound/yamnet_to_onnx.py`.
4. Get the sounds, and train and score our part of the listener: [listener.md](listener.md).

Every model, photo and sound we used is in [credits.md](credits.md).
