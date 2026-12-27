"""Finds the animal in each photo and cuts it out, the same way as the site does, so our namer can learn from it.

    python cut.py ../../../marcus-photos ../../../marcus-cut

Needs the photos (download.py) and the Python packages onnxruntime, pillow and numpy.
Each cut-out goes to <folder>/<split>/<group>/<number>.jpg. found.csv says what happened to each photo.
Photos in wrong.csv get no cut-out: we looked, and the finder's box there is around something else.
"""
import csv
import math
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from download import HERE, REPO, place

FINDER = REPO / "site" / "src" / "vision" / "model" / "finder.onnx"
# These are the site's own numbers, from site/src/vision/boxes.ts and names.ts.
# One difference: the site leaves out a person under SURE. Here a weak one counts, so that no cut-out shows a person.
SIDE = 640
CUT_OFF = 0.2
SURE = 0.5
GREY = (114, 114, 114)
KINDS = ("animal", "person")
SIZE = 224
SPLITS = ("train", "choose", "test")
NOT_LOOKED = ("not downloaded", "damaged")


def whole(n):
    """Rounds like the site. Python's own round() makes 2.5 a 2."""
    return math.floor(n + 0.5)


def shrink(photo):
    """The photo at the size the site works with."""
    scale = SIDE / max(photo.size)
    return photo.resize((whole(photo.width * scale), whole(photo.height * scale)), Image.BILINEAR)


def to_boxes(rows, frame):
    """The finder's rows as (kind, sure, x, y, w, h). The last four are parts of the photo, 0 to 1, from the top left."""
    fx, fy, fw, fh = frame
    found = []
    for x1, y1, x2, y2, sure, label in rows:
        if int(label) >= len(KINDS) or sure < CUT_OFF:
            continue
        left, right, top, bottom = max(x1, fx), min(x2, fx + fw), max(y1, fy), min(y2, fy + fh)
        w, h = right - left, bottom - top
        # Keep a box only if most of it is on the photo and not on a grey bar.
        if w <= 0 or h <= 0 or w * h < (x2 - x1) * (y2 - y1) / 2:
            continue
        found.append((KINDS[int(label)], float(sure), (left - fx) / fw, (top - fy) / fh, w / fw, h / fh))
    return found


def square(box, width, height):
    """x, y and side of the square to cut out, in pixels. It leaves the photo only when it can't fit."""
    x, y, w, h = box[0] * width, box[1] * height, box[2] * width, box[3] * height
    side = whole(max(w, h))

    def start(middle, size):
        return whole((size - side) / 2 if side > size else min(size - side, max(0, middle - side / 2)))
    return start(x + w / 2, width), start(y + h / 2, height), side


def cut_out(photo, box, size=SIZE):
    photo = shrink(photo)
    x, y, side = square(box, *photo.size)
    out = Image.new("RGB", (side, side), GREY)
    out.paste(photo, (-x, -y))
    return out.resize((size, size), Image.BILINEAR)


def pick(found, width, height):
    """What to do with a photo, and the animal to cut out: the biggest one the finder is sure of."""
    animals = [f for f in found if f[0] == "animal" and f[1] >= SURE]
    if not animals:
        return "no animal", None
    best = max(animals, key=lambda f: f[4] * f[5])
    x, y, side = square(best[2:], width, height)
    for kind, _, px, py, pw, ph in found:
        # We never save a cut-out with a person in it, so a weak guess counts too.
        if kind == "person" and px * width < x + side and (px + pw) * width > x and py * height < y + side and (py + ph) * height > y:
            return "person", None
    return "cut", best


def load_finder(path=FINDER):
    import onnxruntime
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 4
    session = onnxruntime.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])

    def find(photo):
        small = shrink(photo)
        x, y = (SIDE - small.width) // 2, (SIDE - small.height) // 2
        picture = Image.new("RGB", (SIDE, SIDE), GREY)
        picture.paste(small, (x, y))
        layers = (np.asarray(picture, np.float32) / 255).transpose(2, 0, 1)[None]
        return to_boxes(session.run(None, {"images": layers})[0].reshape(-1, 6), (x, y, *small.size))
    return find


def run(rows, photos, out, find, wrong=(), workers=4):
    out.mkdir(parents=True, exist_ok=True)
    # An older run may have left cut-outs that we don't want any more, or that are now in another part.
    for split in SPLITS:
        for old in (out / split).rglob("*.jpg"):
            old.unlink()

    def one(row):
        source = place(row, photos)
        if not source.exists():
            return "not downloaded", None
        try:
            with Image.open(source) as opened:
                photo = ImageOps.exif_transpose(opened).convert("RGB")
        except OSError:
            return "damaged", None
        result, animal = pick(find(photo), *shrink(photo).size)
        if result == "cut" and place(row, "").as_posix() in wrong:
            result = "wrong"
        if result == "cut":
            to = place(row, out).with_suffix(".jpg")
            to.parent.mkdir(parents=True, exist_ok=True)
            cut_out(photo, animal[2:]).save(to, quality=95)
        return result, animal

    results = []
    with ThreadPoolExecutor(workers) as pool, open(out / "found.csv", "w", encoding="utf-8", newline="") as f:
        lines = csv.writer(f)
        lines.writerow(["photo", "result", "sure", "x", "y", "w", "h"])
        for row, (result, animal) in zip(rows, pool.map(one, rows)):
            lines.writerow([place(row, "").as_posix(), result, *(f"{n:.4f}" for n in (animal or ())[1:])])
            results.append(result)
            if len(results) % 500 == 0:
                print(f"{len(results)} of {len(rows)}", flush=True)
    return results


def table(rows, results):
    """For each group: how often the finder found the animal, and the cut-outs in each part."""
    looked, found, cuts = Counter(), Counter(), Counter()
    for row, result in zip(rows, results):
        if result not in NOT_LOOKED:
            for part in ("all", row["split"]):
                looked[row["group"], part] += 1
                found[row["group"], part] += result not in ("no animal", "wrong")
            cuts[row["group"], row["split"]] += result == "cut"
    lines = ["| Group | Finder found the animal | Only in `test` | `train` | `choose` | `test` |", "|---|---|---|---|---|---|"]
    for group in dict.fromkeys(row["group"] for row in rows):
        rates = " | ".join(f"{100 * found[group, part] / looked[group, part]:.0f}%" if looked[group, part] else "-" for part in ("all", "test"))
        parts = " | ".join(str(cuts[group, split]) for split in SPLITS)
        lines.append(f"| {group} | {rates} | {parts} |")
    return "\n".join(lines)


def main(photos, out):
    photos, out = Path(photos).resolve(), Path(out).resolve()
    if out.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo. The cut-outs must never be committed.")
    if out.is_relative_to(photos) or photos.is_relative_to(out):
        sys.exit("Keep the photos and the cut-outs in separate folders, because this script deletes old cut-outs.")
    if out.exists() and any(out.iterdir()) and not (out / "found.csv").exists():
        sys.exit("That folder has other things in it. Choose an empty one, because this script deletes old cut-outs.")
    with open(HERE / "photos.csv", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    with open(HERE / "wrong.csv", encoding="utf-8", newline="") as f:
        wrong = {line["photo"] for line in csv.DictReader(f)}
    results = run(rows, photos, out, load_finder(), wrong)
    print(table(rows, results))
    print(", ".join(f"{result}: {n}" for result, n in Counter(results).most_common()))
    if any(result in NOT_LOOKED for result in results):
        sys.exit("Some photos are missing or damaged. found.csv says which. Delete the damaged ones and run download.py again.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
