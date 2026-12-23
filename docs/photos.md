# The training photos

`training/photos/photos.csv` lists the 5,448 photos our animal model (the namer) can learn from and be tested on. They come from [iNaturalist](https://www.inaturalist.org), where people post animals they saw. The photos themselves are not in this repo.

**Not checked yet:** nobody has looked at the photos. The list was made from facts on iNaturalist only.

## How to get them

You need Python 3.9 or newer, and about 710 MB of space (measured on 200 of the photos, give or take 55 MB). Choose a folder outside the repo.

```
cd training/photos
python download.py ../../../marcus-photos
python -m unittest        # checks the list. Needs no photos
```

## What is in the list

| Group | Learn (`train`) | Settings (`choose`) | Final test (`test`) |
|---|---|---|---|
| bear | 350 | 75 | 75 |
| big cat | 307 | 65 | 65 |
| wild pig | 299 | 63 | 63 |
| monkey | 350 | 75 | 75 |
| wolf or dog | 350 | 75 | 75 |
| deer | 350 | 75 | 75 |
| cattle | 340 | 72 | 72 |
| elephant | 226 | 48 | 48 |
| large lizard | 350 | 75 | 75 |
| bird | 350 | 75 | 75 |
| other animal | 350 | 75 | 75 |
| held back | 0 | 0 | 280 |

- **`choose`** is for picking settings, such as `sureFrom` in [namer.md](namer.md).
- **`test`** is only for the final numbers. Don't look at the results and then change the model.
- **held back** are animals the model never learns from: kangaroo, tortoise, sloth, armadillo, anteater, porcupine, rhino and tapir. The site should say "animal" for them.

Each row has the group, the kind of animal, its scientific name, the part, the sighting, the licence, the credit, the page it came from, and the address of the photo.

## How we chose

- **Licence:** only CC0, CC BY and CC BY-SA. Every group has enough of these, so we use no "non-commercial" photos.
- **What it shows:** the living animal, as marked on iNaturalist. No tracks, droppings or dead animals.
- **Is the name right:** other people on iNaturalist agreed on it. For dogs and cows we also take photos that nobody confirmed, because iNaturalist doesn't confirm pets and farm animals.
- **Not too many alike:** one photo from each post, and at most 4 from one photographer for each kind of animal.
- **Same sighting:** two photos in a group count as one sighting when they are from the same photographer, or show the same species on the same day within about 50 km. A sighting is never in two parts. This puts some photos together that are really different sightings, which does no harm.

## What to know before training

- Most photos are sharp and taken by day, by someone who saw the animal. A clip on a backpack sees worse pictures. The [test clips](trials.md) show how much that matters.
- Bears are mostly American black bears, wild pigs mostly wild boar, and big cats mostly lions.
- Run the finder on the photos first and cut the animals out, as in [namer.md](namer.md).
- `make_list.py` made the list on 23 December 2026. It chooses at random, so a new run gives another list. Don't run it again after the training starts.

## For the team to decide

1. Foxes are not in the list. Are they "wolf or dog" or "other animal"?
2. Do the competition's rules allow public photos like these? That is ticket #1.
