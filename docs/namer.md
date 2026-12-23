# The namer's file format

What the website expects from our own animal model (#11), so it can be added without changing code (#12).

**Status:** proposed by Romeo-04 on 22 December 2026. acmrsu still has to agree.

## Two files

Put both in `site/src/vision/model/`. Until they are there, every animal is just "animal".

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

Prepare the training photos the same way. This gives the same picture as the site, apart from tiny differences in scaling:

```python
from PIL import Image

def cut_out(photo, x, y, w, h, size=224):
    """x, y, w, h: the finder's box in pixels of this photo, from the top left."""
    small = 640 / max(photo.size)  # the site works on a picture of 640 pixels
    photo = photo.resize((round(photo.width * small), round(photo.height * small)), Image.BILINEAR)
    x, y, w, h = (v * small for v in (x, y, w, h))
    side = round(max(w, h))
    def start(middle, whole):
        return round((whole - side) / 2 if side > whole else min(whole - side, max(0, middle - side / 2)))
    square = Image.new("RGB", (side, side), (114, 114, 114))
    square.paste(photo, (-start(x + w / 2, photo.width), -start(y + h / 2, photo.height)))
    return square.resize((size, size), Image.BILINEAR)
```

- **Far animals are blurry.** The site cuts from a picture that is 640 pixels on its longest side, so a far animal may be only 100 pixels wide. The code above does the same, so keep that step.
- **Several looks count together.** The site averages the scores of the last 5 looks at the same animal, about a second on a laptop, and compares that with `sureFrom`. It needs at least 2 looks for a name.
- **At most 4 animals in one look.** In a herd they take turns, the ones without a name first, then the biggest.
- **Only animals the finder is sure of**, from 0.5. A weaker one never gets a name.

## How big can it be?

The MobileNetV2 layout (2.2 million values, 9 MB) with random weights took about 30 ms for each animal on a laptop with Intel graphics, and 83 ms without the graphics chip. The site still managed about 5 looks a second. An Android phone is not measured yet.
