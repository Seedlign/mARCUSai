# The training photos

`training/photos/photos.csv` lists the 5,467 photos our animal model (the namer) can learn from and be tested on. They come from [iNaturalist](https://www.inaturalist.org), where people post animals they saw. The photos themselves are not in this repo.

**Not checked by a person yet.** The list was made from facts on iNaturalist only. An AI assistant then looked at every cut-out, most of them only as a small picture (see [below](#cut-out-the-animals)). No teammate has.

## How to get them

You need Python 3.9 or newer with the packages `onnxruntime`, `pillow` and `numpy`, and about 740 MB of space (measured on 200 of the photos, give or take 50 MB). Choose a folder outside the repo.

```
cd training/photos
pip install onnxruntime pillow numpy
python download.py ../../../marcus-photos
python -m unittest        # checks the list and the scripts. Needs no photos
```

## Cut out the animals

The namer learns from cut-outs, not from whole photos, because a cut-out is what the site gives it. `cut.py` runs our finder on each photo and cuts the animal out with the same steps and numbers as the site. The site looks at up to four animals in a picture. Here we take only the one with the biggest box. It needs about 85 MB of space, and took about half an hour on a laptop.

```
python cut.py ../../../marcus-photos ../../../marcus-cut
```

It gives 4,243 cut-outs from the 5,467 photos (24 December 2026):

| Group | Finder found the animal | Only in `test` | `train` | `choose` | `test` |
|---|---|---|---|---|---|
| bear | 81% | 79% | 253 | 55 | 52 |
| big cat | 80% | 81% | 234 | 52 | 51 |
| wild pig | 85% | 85% | 244 | 54 | 51 |
| monkey | 72% | 72% | 256 | 47 | 53 |
| wolf or dog | 85% | 77% | 289 | 63 | 57 |
| deer | 88% | 84% | 309 | 63 | 61 |
| cattle | 92% | 88% | 319 | 70 | 66 |
| elephant | 94% | 94% | 221 | 49 | 46 |
| large lizard | 45% | 41% | 153 | 35 | 30 |
| bird | 74% | 67% | 261 | 52 | 50 |
| other animal | 81% | 75% | 321 | 69 | 63 |
| held back | 67% | 67% | 0 | 0 | 194 |

The first percentage counts every photo of the group, the second only the `test` photos. The last three columns are numbers of cut-outs.

- **1,118 photos have no cut-out because the finder saw no animal**, or was less than 50% sure. The site would give no name there either.
- **Large lizards are the weak spot.** The finder finds fewer than half of them. If we accept boxes it is only 20% sure of, it sees something in 66% of the 500 lizard photos instead of 46%, but nobody has checked how many of those extra boxes are on the lizard. A better namer can't fix this.
- **53 photos have no cut-out because the finder's box is around something else:** a log, a rock, or another animal in the same photo. `training/photos/wrong.csv` lists them, with what is in the box. If the animal can be recognised in the box of a `test` photo, the photo stays in, also when it is hard. Two of the 53 are of another kind: one shows only the remains of a cow, and one only loose feathers.
- **How we found them:** an AI assistant looked at all 4,296 cut-outs as small pictures, and at the unclear ones up close. A few wrong ones can still be there. Found one? Add a line to `wrong.csv` and run `cut.py` again.
- **Another 53 photos have no cut-out because there may be a person in it.** The finder can miss a person: three of the photos in `wrong.csv` showed a person's leg, hair or shoe, and at least one cut-out that we kept shows part of a hand. Never put a cut-out in this repo.
- **`found.csv`**, next to the cut-outs, says what happened to each photo.

**For the final test:** a score on the cut-outs only counts photos where the finder did its part. Next to it, report how often the finder found the animal, from the column "Only in `test`". For a large lizard, even a perfect namer would be right in only about 41% of the test photos.

## What is in the list

| Group | Learn (`train`) | Settings (`choose`) | Final test (`test`) |
|---|---|---|---|
| bear | 312 | 66 | 66 |
| big cat | 294 | 63 | 63 |
| wild pig | 290 | 61 | 61 |
| monkey | 350 | 75 | 75 |
| wolf or dog | 350 | 75 | 75 |
| deer | 350 | 75 | 75 |
| cattle | 350 | 75 | 75 |
| elephant | 238 | 51 | 51 |
| large lizard | 350 | 75 | 75 |
| bird | 350 | 75 | 75 |
| other animal | 392 | 84 | 84 |
| held back | 0 | 0 | 291 |

- **`choose`** is for picking settings, such as `sureFrom` in [namer.md](namer.md).
- **`test`** is only for the final numbers. Don't look at the results and then change the model.
- **held back** are animals the model never learns from: kangaroo, tortoise, sloth, armadillo, anteater, hedgehog, badger, otter, weasel, porcupine, rhino and tapir. The site should say "animal" for them.

Each row has the group, the kind of animal, its scientific name, the part, the sighting, the day, the licence, the credit, the page it came from, and the address of the photo.

## How we chose

- **Licence:** only CC0, CC BY and CC BY-SA. Every group has enough of these, so we use no "non-commercial" photos.
- **What it shows:** the animal itself, not tracks or droppings, as people marked it on iNaturalist. We leave out animals marked as dead, but a dead one that nobody marked can still be in the list.
- **Is the name right:** other people on iNaturalist agreed on it. For dogs, house cats, cows and water buffalo we also take photos that nobody confirmed, because iNaturalist doesn't confirm pets and farm animals.
- **Not too many alike:** one photo from each post, and at most 4 from one photographer for each kind of animal.
- **Same sighting:** two photos count as one sighting when they are from the same photographer, or show the same species on the same day within about 50 km. A sighting is never in two parts, also when it has animals from two groups. This puts some photos together that are really different sightings, which does no harm.
- **Held-back animals** come only from photographers who have no photo in the other groups. That is why there are only 13 or 14 each of porcupine, rhino and tapir.
- **Credit:** the name that the photographer chose on iNaturalist. We leave out photos where that name holds an email address, a web address or a long number.

## What to know before training

- Many photos are probably sharper than what a clip on a backpack sees. The [test clips](trials.md) will show how much that matters.
- Some groups lean to one animal. Wild pigs are 78% wild boar, elephants are 75% African bush elephants, and bears are 89% American black bears or brown bears. Only 30 photos show an Asian black bear, a sun bear or a sloth bear, and only one of those is in the final test. The final test also has only 3 tigers. So a good score for "bear" or "big cat" says little about these animals.
- The photos are at most 500 pixels wide or high, to keep the download small. The site works on a picture of 640 pixels, so cut-outs for training are a little softer than on the site. For sharper ones, change `medium` to `large` in the addresses. That is a bigger download.
- `make_list.py` made the list on 24 December 2026. It chooses at random, so a new run gives another list. Don't run it again after the training starts.

## For the team to decide

1. Foxes are not in the list. Are they "wolf or dog" or "other animal"?
2. Small cats, such as house cats and lynxes, are in "other animal", so that the model doesn't call them a big cat. Is that right?

Public photos like these: we found nothing in the competition's rules that forbids them, and we must credit them (checked on 26 December 2026, #1).
