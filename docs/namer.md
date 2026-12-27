# The namer

Our own model that names animals (#11): how good it is, how to train it, and the file format the website expects (#12).

## How good is it?

Trained on 24 December 2026 from 2,860 cut-outs. The final test ran once, on 774 cut-outs the model had never seen. Nothing was changed afterwards. The same rule as on the site: below a score of 0.66 it says "animal".

| Group | Cut-outs | Right name | Wrong name | Says "animal" | Finder found the animal |
|---|---|---|---|---|---|
| bear | 52 | 63% | 0% | 37% | 79% |
| big cat | 51 | 59% | 2% | 39% | 81% |
| wild pig | 51 | 43% | 6% | 51% | 85% |
| monkey | 53 | 83% | 0% | 17% | 72% |
| wolf or dog | 57 | 68% | 0% | 32% | 77% |
| deer | 61 | 67% | 0% | 33% | 84% |
| cattle | 66 | 73% | 0% | 27% | 88% |
| elephant | 46 | 87% | 0% | 13% | 94% |
| large lizard | 30 | 100% | 0% | 0% | 41% |
| bird | 50 | 86% | 0% | 14% | 67% |
| other animal | 63 | - | 11% | 89% | 75% |
| held back | 194 | - | 16% | 84% | 67% |

The last column comes from [photos.md](photos.md), the others from `score.py`.

- **When it gives a name to an animal from the first 11 rows, the name is right 97% of the time** (370 of 381). With the held-back animals it is 90% (370 of 413), because every name for those is wrong.
- **Animals we held back from the training,** such as kangaroos and tortoises: it says "animal" for 162 of 194, and gives the other 32 a wrong name.
- **The model we started from may have seen some of those.** It learned from ImageNet, and its list has wallabies, armadillos, sloths, badgers, otters, weasels and porcupines. We didn't check for the same photos either. For tortoises, rhinos, tapirs and anteaters, which we don't find in that list, it says "animal" for 43 of 57 (75%). The list does have turtles, which look like tortoises.
- **Few Asian bears and tigers.** Only one cut-out in the test shows an Asian bear, and one a tiger, so the scores for "bear" and "big cat" say almost nothing about them ([photos.md](photos.md)).
- **The last column matters too.** The other columns only count photos where the finder found the animal. It misses more than half of the large lizards, and then there is no name at all.
- With 30 to 66 cut-outs in a group, one photo is 2 or 3 percentage points. Small differences between groups mean nothing.
- These are single photos. On a video the site averages up to 5 looks. How well that works on real trail clips is what the [test clips](trials.md) will show.

## Its most common mistakes

1. **It says "animal" when a person would know the name.** This is by far the most common one: 143 of 517 cut-outs of the ten groups. We prefer it to a wrong name.
2. **Wild pigs are its weakest group.** It names fewer than half of them. When it is wrong, it mostly thinks of a wolf or dog. On the site, one pig in a herd of black pigs was called "Cattle".
3. **An animal it doesn't know gets the name of one that looks like it.** Tortoises, a hedgehog and four animals from the list of sloths, armadillos and anteaters were called "large lizard" (10 times), kangaroos and a tapir "deer" (7), and porcupines, tapirs, a hedgehog and a tortoise "wild pig" (6).
4. **An animal called "bird" gives no alert.** The site is quiet for birds, so this mistake hides an animal. It happened to 4 of the 724 cut-outs without a bird. While we checked the site, it also happened with a photo of zebras.
5. **A flock can still give an alert.** If the site knows two of the birds but isn't sure of a third, that one is an "animal".

## On the site

Checked on 24 December 2026 in Chrome on a laptop with Intel graphics:

- **Monkey clip:** "Monkey behind", and never a wrong name. Its score is close to 0.66, so the label often goes back to "Animal".
- **A practice clip of dogs, far away among people:** just "Animal" in two runs. In a third run the site said "Monkey behind", which is wrong.
- **22 short clips, each made from one photo in `choose`:** the site gave the same answer as `score.py` for 20. The other two were a bear whose score was close to the cut-off, and the herd of pigs, where the site looks at more than one animal.
- **Not tested:** an Android phone, a webcam, and a real trail clip.

## How to train it

You need the cut-outs ([photos.md](photos.md)) and the ready-made model that ours starts from ([credits.md](credits.md)). `train.py` names the Python packages and the versions we used. Fourteen rounds took about 50 minutes on a laptop's processor. Its graphics card, an RTX 3050, was not used.

```
cd training/namer
python train.py ../../../marcus-cut ../../../marcus-namer mobilenet_v2-7ebf99e0.pth
python score.py ../../../marcus-namer ../../../marcus-cut choose
python -m unittest
```

- **Picking settings happens on `choose` only.** The rule for `sureFrom` was fixed before the first training: the lowest score, from 0.5, where at least 95% of the names on `choose` are right.
- **We trained twice.** Twice as many rounds gave 86.1% instead of 85.3% on `choose`, counting the highest score and every group the same. We had decided to switch only for 1.5 points or more, so we kept the first.
- **The final test is used up.** `python score.py ... test` makes the table above, except the last column, and refuses a second time in the same folder. Don't change the model because of these results. A new model needs new test photos.

# The file format

What the website expects, so a model can be added without changing code.

**Status:** proposed by Romeo-04 on 22 December 2026. acmrsu still has to agree.

## Two files

Both are in `site/src/vision/model/`. Without them, every animal is just "animal".

- `namer.onnx`: the model, with its weights inside. The site can't load a second file with weights.
- `namer.json`: its settings. The numbers here are examples:

```json
{
  "groups": ["bear", "big cat", "wild pig", "monkey", "wolf or dog", "deer", "cattle", "elephant", "large lizard", "bird", "other animal"],
  "size": 224,
  "mean": [0.485, 0.456, 0.406],
  "std": [0.229, 0.224, 0.225],
  "sureFrom": 0.7
}
```

| Setting | Meaning |
|---|---|
| `groups` | The names, in the order of the model's scores. Spell them as above. Leave out a group that has too few photos. "other animal" is optional, and the site shows it as "animal" |
| `size` | Width and height of the picture the model takes, in pixels |
| `mean`, `std` | For red, green and blue: the value (0 to 1) minus `mean`, divided by `std` |
| `sureFrom` | Below this score the site says "animal". Choose it on photos kept for this, never on test clips |

## In and out

- **In:** one picture, shape `[1, 3, size, size]`, red first, 32-bit numbers.
- **Out:** one score for each group, shape `[1, number of groups]`, 32-bit numbers. Scores are 0 or more and add up to 1, so keep the softmax inside the model.

If something doesn't fit, the browser console says what is wrong and the site keeps saying "animal".

## How the site cuts out the animal

Prepare the training photos the same way. `training/photos/cut.py` does it for all of them ([photos.md](photos.md) explains how to run it). It finds and cuts with the same steps and numbers as the site, apart from tiny differences in scaling.

- **A square around the animal,** as wide as the longest side of the finder's box. It moves inward at the edge of the picture. If it can't fit, the rest is grey (114, 114, 114).
- **Far animals are blurry.** The site cuts from a picture that is 640 pixels on its longest side, so a far animal may be only 100 pixels wide. The script does the same, so keep that step.
- **Several looks count together.** The site averages the scores of the last 5 looks at the same animal, about a second on a laptop, and compares that with `sureFrom`. It needs at least 2 looks for a name.
- **At most 4 animals in one look.** In a herd they take turns, the ones without a name first, then the biggest.
- **Only animals the finder is sure of**, from 0.5. A weaker one never gets a name.

## How big can it be?

The MobileNetV2 layout (2.2 million values, 9 MB) with random weights took about 30 ms for each animal on a laptop with Intel graphics, and 83 ms without the graphics chip. The site still managed about 5 looks a second. An Android phone is not measured yet.
