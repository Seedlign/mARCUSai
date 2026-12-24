# The training photos

`training/photos/photos.csv` lists the 5,467 photos our animal model (the namer) can learn from and be tested on. They come from [iNaturalist](https://www.inaturalist.org), where people post animals they saw. The photos themselves are not in this repo.

**Not checked yet:** nobody has looked at the photos. The list was made from facts on iNaturalist only.

## How to get them

You need Python 3.9 or newer, and about 740 MB of space (measured on 200 of the photos, give or take 50 MB). Choose a folder outside the repo.

```
cd training/photos
python download.py ../../../marcus-photos
python -m unittest        # checks the list. Needs no photos
```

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
- Run the finder on the photos first and cut the animals out, as in [namer.md](namer.md).
- `make_list.py` made the list on 24 December 2026. It chooses at random, so a new run gives another list. Don't run it again after the training starts.

## For the team to decide

1. Foxes are not in the list. Are they "wolf or dog" or "other animal"?
2. Small cats, such as house cats and lynxes, are in "other animal", so that the model doesn't call them a big cat. Is that right?
3. Do the competition's rules allow public photos like these? That is ticket #1.
