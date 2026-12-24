"""Counts how often the namer is right, the way the site uses it. Runs the finished model on one part of the cut-outs.

    python score.py ../../../marcus-namer ../../../marcus-cut choose

Use "test" instead of "choose" only once, at the very end. It writes test-results.csv, and refuses a second time.
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

OTHER = "other animal"
HELD_BACK = "held back"


def answer(scores, groups, sure_from):
    """What the site would say: one of the ten names, or just "animal"."""
    best = int(np.argmax(scores))
    return groups[best] if scores[best] >= sure_from and groups[best] != OTHER else "animal"


def cut_offs(truth, scores, groups):
    """For each cut-off: how many photos get a name, and how many of those names are right."""
    for sure_from in np.arange(50, 100) / 100:
        said = [answer(s, groups, sure_from) for s in scores]
        named = [(t, a) for t, a in zip(truth, said) if a != "animal"]
        yield float(sure_from), len(named), sum(t == a for t, a in named)


def choose_cut_off(truth, scores, groups, right=0.95):
    """The lowest cut-off, from 0.5, where at least 95% of the names are right. We chose this rule before the first training."""
    for sure_from, named, good in cut_offs(truth, scores, groups):
        if named and good >= right * named:
            return sure_from
    raise SystemExit(f"No cut-off makes {right:.0%} of the names right. The model isn't good enough.")


def table(truth, said):
    """For each group: the right name, a wrong name, or "animal", as parts of its cut-outs."""
    lines = ["| Group | Cut-outs | Right name | Wrong name | Says \"animal\" |", "|---|---|---|---|---|"]
    for group in dict.fromkeys(truth):
        got = Counter(a for t, a in zip(truth, said) if t == group)
        n, right, animal = got.total(), got[group], got["animal"]
        wrong = n - right - animal
        # For these two, "animal" is the right thing to say, and there is no right name.
        first = "-" if group in (OTHER, HELD_BACK) else f"{100 * right / n:.0f}%"
        lines.append(f"| {group} | {n} | {first} | {100 * wrong / n:.0f}% | {100 * animal / n:.0f}% |")
    return "\n".join(lines)


def mix_ups(truth, said):
    return Counter((t, a) for t, a in zip(truth, said) if a not in (t, "animal")).most_common()


def files_of(cuts, split, groups):
    """Every cut-out of one part, as (file, group), always in the same order."""
    return [(file, group) for group in groups for file in sorted((Path(cuts) / split / group).glob("*.jpg"))]


def load_model(folder):
    import onnxruntime
    settings = json.loads((Path(folder) / "namer.json").read_text(encoding="utf-8"))
    session = onnxruntime.InferenceSession(str(Path(folder) / "namer.onnx"), providers=["CPUExecutionProvider"])

    def scores(file):
        with Image.open(file) as opened:
            picture = np.asarray(opened.convert("RGB"), np.float32) / 255
        picture = ((picture - np.float32(settings["mean"])) / np.float32(settings["std"])).transpose(2, 0, 1)[None]
        return session.run(None, {session.get_inputs()[0].name: picture})[0][0]
    return settings, scores


def main(folder, cuts, split):
    settings, scores = load_model(folder)
    results = Path(folder) / f"{split}-results.csv"
    if split == "test" and results.exists():
        sys.exit("The final test was already done. Running it again and changing the model would make its numbers worthless.")
    rows = files_of(cuts, split, [*settings["groups"], HELD_BACK])
    if not rows:
        sys.exit(f"There are no cut-outs in {Path(cuts) / split}.")
    truth = [group for _, group in rows]
    found = [scores(file) for file, _ in rows]
    said = [answer(s, settings["groups"], settings["sureFrom"]) for s in found]
    with open(results, "w", encoding="utf-8", newline="") as f:
        lines = csv.writer(f)
        lines.writerow(["cut-out", "group", "said", *settings["groups"]])
        for (file, group), a, s in zip(rows, said, found):
            lines.writerow([file.name, group, a, *(f"{n:.4f}" for n in s)])
    named = [(t, a) for t, a in zip(truth, said) if a != "animal"]
    print(table(truth, said))
    print(f"\nIt gave a name to {len(named)} of {len(rows)}, and {sum(t == a for t, a in named)} of those names are right.")
    for (t, a), n in mix_ups(truth, said)[:12]:
        print(f"{n} x {t} called {a}")


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[3] not in ("choose", "test"):
        sys.exit(__doc__)
    main(*sys.argv[1:])
