"""Turns the sounds from download.py into YAMNet's summaries, the numbers our model learns from.

    python summaries.py ../../../marcus-sounds ../../../marcus-listener

Made with the Python packages numpy 2.1.1, scipy 1.14.1, soundfile 0.14.0 and onnxruntime 1.24.4.
Each sound is heard three times: as it is, and twice with trail noise on top, at another loudness.
"""
import hashlib
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import onnxruntime
import soundfile
from scipy.signal import resample_poly

from download import REPO, place, rows_of

RATE, WINDOW, EVERY = 16_000, 15_600, 6_400  # The same as in site/src/hearing/sounds.ts.
LONGEST = 30 * RATE
NOISES = ("wind and water", "steps", "backpack", "insects", "birds")
VERSIONS = 3
FOLDS = 5
YAMNET = REPO / "site/src/hearing/model/yamnet.onnx"


def fold_of(maker):
    """Sounds by one person stay together, so a sound is never checked by a model that heard the same person or place."""
    return int(hashlib.sha1(maker.encode()).hexdigest(), 16) % FOLDS


def read(file):
    """One channel, 16000 samples a second."""
    sound, rate = soundfile.read(file, dtype="float32", always_2d=True)
    sound = sound.mean(1)
    if rate != RATE:
        step = np.gcd(rate, RATE)
        sound = resample_poly(sound, RATE // step, rate // step).astype(np.float32)
    return sound[:LONGEST]


def windows(sound):
    """What the site listens to: the last second, every 0.4 seconds, until a second of quiet after the sound."""
    padded = np.concatenate([np.zeros(WINDOW - EVERY, np.float32), sound, np.zeros(WINDOW, np.float32)])
    return np.stack([padded[s:s + WINDOW] for s in range(0, len(sound) + EVERY, EVERY)])


def loudness(sound):
    return float(np.sqrt(np.mean(np.square(sound))) + 1e-6)


def with_noise(sound, noise, rng):
    """The sound over trail noise: the sound's loudest second is 0 to 15 dB louder. A microphone can also be nearer or further."""
    noise = np.roll(np.resize(noise, len(sound)), int(rng.integers(len(sound))))
    peak = max(loudness(w) for w in windows(sound))
    mixed = sound + noise * peak / loudness(noise) * 10 ** (-rng.uniform(0, 15) / 20)
    return (mixed / max(np.abs(mixed).max(), 1e-6) * 10 ** (-rng.uniform(1, 25) / 20)).astype(np.float32)


def open_yamnet():
    # One thread for each sound, and many sounds at once.
    one = onnxruntime.SessionOptions()
    one.intra_op_num_threads = 1
    return onnxruntime.InferenceSession(YAMNET, one)


def listen(yamnet, job):
    """For each version: YAMNet's summary and scores for every window, and how loud the sound itself is in it."""
    n, file, noises = job
    rng = np.random.default_rng(n)
    sound = read(file)
    if not len(sound) or np.abs(sound).max() < 1e-4:
        return n, None
    own = np.array([loudness(w) for w in windows(sound)], np.float32)
    versions = []
    for noise in [None, *noises]:
        heard = [yamnet.run(["scores", "summary"], {"sound": w}) for w in windows(sound if noise is None else with_noise(sound, read(noise), rng))]
        versions.append((np.stack([s.ravel() for s, _ in heard]).astype(np.float16), np.stack([t.ravel() for _, t in heard]).astype(np.float16), own / own.max()))
    return n, versions


def main(sounds, out):
    out = Path(out).resolve()
    if out.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo.")
    rows = rows_of()
    missing = sum(not place(row, sounds).exists() for row in rows)
    if missing:
        sys.exit(f"{missing} sounds are missing. Run download.py first.")
    # Noise comes from the same part and the same fifth, so nothing is heard on both sides of a check.
    noise = defaultdict(list)
    for row in rows:
        if row["kind"] in NOISES:
            noise[row["split"], fold_of(row["maker"])].append(place(row, sounds))
    rng = np.random.default_rng(1)
    jobs = [(n, place(row, sounds), [noise[row["split"], fold_of(row["maker"])][i] for i in rng.integers(len(noise[row["split"], fold_of(row["maker"])]), size=VERSIONS - 1)]) for n, row in enumerate(rows)]
    parts = defaultdict(list)
    yamnet = open_yamnet()
    with ThreadPoolExecutor(8) as pool:
        for done, (n, versions) in enumerate(pool.map(lambda job: listen(yamnet, job), jobs), 1):
            if versions is None:
                print(f"{rows[n]['number']}: silent, left out")
                continue
            for v, (scores, summary, loud) in enumerate(versions):
                size = len(loud)
                for name, part in dict(scores=scores, summary=summary, loud=loud, row=np.full(size, n, np.int32), version=np.full(size, v, np.int8), at=np.arange(size, dtype=np.int16)).items():
                    parts[name].append(part)
            if done % 200 == 0:
                print(f"{done} of {len(rows)}", flush=True)
    out.mkdir(parents=True, exist_ok=True)
    size = sum(map(len, parts["row"]))
    np.savez(out / "summaries.npz", **{name: np.concatenate(parts.pop(name)) for name in list(parts)})
    print(f"{size} listens are in {out / 'summaries.npz'}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
