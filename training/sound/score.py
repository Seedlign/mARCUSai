"""Counts how often our sound model is right on sounds it has never heard. Run it once, when the model is final.

    python score.py ../../../marcus-listener

It counts recordings, not listens, and decides the way the site does (site/src/hearing/sounds.ts).
It writes test.txt, and refuses to run again when that is there. A changed model needs new test sounds.
"""
import hashlib
import sys
from pathlib import Path

import numpy as np
import onnxruntime

from download import rows_of

SOUNDS = ["distress", "rustle", "other"]
SURE = 0.5
CALLS = [([6, 9, 11], [13, 14, 15, 16, 17, 18, 280, 281]), ([35, 396], [106, 107, 108])]  # Voice, then whistle.
RUSTLES = [278, 481]


def sound_of(row):
    return row["kind"] if row["kind"] in SOUNDS else "other"


def load(folder, split, rows):
    """The listens of one part. Rows outside it are dropped at once, so nobody looks at the test by accident."""
    with np.load(Path(folder) / "summaries.npz") as file:
        row = file["row"]
        keep = np.array([r["split"] == split for r in rows])[row]
        return {name: file[name][keep] for name in file.files}


def call(scores, voice=True, whistle=True):
    """How sure YAMNet is of a call, as in fromReady."""
    sure = np.zeros(len(scores))
    for on, (names, others) in zip((voice, whistle), CALLS):
        if on:
            c, o = scores[:, names].max(1).astype(float), scores[:, others].max(1)
            sure = np.maximum(sure, np.where(c > o, c, np.where(c >= 0.8, SURE - 0.01, 0)))
    return sure


def ready(scores):
    """YAMNet alone: how sure it is of a call and of rustling."""
    return np.stack([call(scores), scores[:, RUSTLES].max(1)], 1)


def ours(model_scores, scores):
    """Our model, with YAMNet's whistle next to it, because we have no whistles to learn from."""
    return np.stack([np.maximum(model_scores[:, 0], call(scores, voice=False)), model_scores[:, 1]], 1)


def highest(sure, data, version, size):
    """For each recording, the surest listen. -1 where there is none."""
    best = np.full((size, 2), -1.0)
    here = np.isin(data["version"], version)
    np.maximum.at(best, data["row"][here], sure[here])
    return best


def table(sure, data, rows):
    """For each kind: how many recordings, and in how many it is sure of a call, possibly hears one, and is sure of rustling. Clean, then with noise."""
    result = {}
    for name, version in (("clean", [0]), ("noise", [1])):
        best = highest(sure, data, version, len(rows))
        for kind in sorted({r["kind"] for r in rows}):
            these = best[np.array([r["kind"] == kind for r in rows]) & (best[:, 0] >= 0)]
            result[name, kind] = (len(these), int((these[:, 0] >= SURE).sum()), int((these[:, 1] >= SURE).sum()))
    return result


def show(name, sure, data, rows):
    count = table(sure, data, rows)
    for version in ("clean", "noise"):
        count[version, "all but distress"] = tuple(map(sum, zip(*(n for (v, kind), n in count.items() if v == version and kind != "distress"))))
    lines = [f"\n{name}", f"{'':16}{'':>10}  sure of a call    sure of rustling", f"{'kind':16}{'sounds':>10}  clean   noise     clean   noise"]
    for kind in dict.fromkeys(kind for _, kind in count):
        (n, *clean), (_, *noise) = count["clean", kind], count["noise", kind]
        lines.append(f"{kind:16}{n:>10}  {clean[0]:>5}   {noise[0]:>5}     {clean[1]:>5}   {noise[1]:>5}")
    return "\n".join(lines)


def main(folder):
    result = Path(folder) / "test.txt"
    if result.exists():
        sys.exit(f"The test is used up. The result is in {result}. A changed model needs new test sounds.")
    rows = rows_of()
    data = load(folder, "test", rows)
    model = onnxruntime.InferenceSession(Path(folder) / "listener.onnx")
    answers = model.run(None, {model.get_inputs()[0].name: data["summary"].astype(np.float32)})[0]
    result.write_text("\n".join([
        f"listener.onnx {hashlib.sha256((Path(folder) / 'listener.onnx').read_bytes()).hexdigest()}",
        show("YAMNet alone, on the test", ready(data["scores"]), data, rows),
        show("Ours, on the test", ours(answers, data["scores"]), data, rows)]) + "\n", encoding="utf-8")
    print(result.read_text(encoding="utf-8"))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
