"""Trains our sound model on the summaries from summaries.py, and saves it the way docs/listener.md asks.

    python train.py ../../../marcus-listener

Made with the Python packages torch 2.11.0, onnx 1.21.0 and numpy 2.1.1.
It learns from "train" only. It checks itself five times: each time it learns from four fifths of the people who
recorded the sounds, and is checked on the last fifth. It never opens "test". score.py does that once, at the end.
"""
import json
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn

from download import REPO, rows_of
from score import SOUNDS, SURE, highest, load, ours, ready, show, sound_of, table
from summaries import FOLDS, fold_of

ROUNDS = 8
BATCH = 512
LISTENS = 24
# A long shout has quiet parts. Only its loud parts, at most 12 dB below the loudest, count as a shout.
LOUD = 0.25
# How many of the other recordings may give a wrong call: a strong one, and a possible or strong one.
# The test plan allows a false alarm in 1 of 9 quiet trials. This is much stricter.
WRONG_SURE = 1 / 40
WRONG_POSSIBLE = 1 / 20


def new_model(mean, std):
    class Layer(nn.Module):
        def __init__(self):
            super().__init__()
            self.register_buffer("mean", torch.tensor(mean))
            self.register_buffer("std", torch.tensor(std))
            self.layers = nn.Sequential(nn.Linear(1024, 128), nn.ReLU(), nn.Dropout(0.4), nn.Linear(128, len(SOUNDS)))

        def forward(self, summary):
            return self.layers((summary - self.mean) / self.std)
    return Layer()


def learn(data, rows, use):
    """use: which listens it may learn from."""
    torch.manual_seed(1)
    sound = np.array([SOUNDS.index(sound_of(row)) for row in rows])[data["row"]]
    use = np.flatnonzero(use & ((sound == SOUNDS.index("other")) | (data["loud"] >= LOUD)))
    # Every recording counts the same, long or short: each round takes the same number of listens from it, by chance.
    _, first, many = np.unique(data["row"][use], return_index=True, return_counts=True)
    x, y = torch.tensor(data["summary"][use]), torch.tensor(sound[use])
    # Every sound counts the same, so the model doesn't favour the one with the most recordings.
    weights = torch.tensor([len(first) / len(SOUNDS) / (sound[use][first] == s).sum() for s in range(len(SOUNDS))], dtype=torch.float32)
    few = x[::4].float()
    model = new_model(few.mean(0).numpy(), few.std(0).numpy() + 1e-3)
    batches = len(first) * LISTENS // BATCH
    steps = torch.optim.AdamW(model.parameters(), 1e-3, weight_decay=0.05)
    turn = torch.optim.lr_scheduler.OneCycleLR(steps, 1e-3, total_steps=ROUNDS * batches)
    rng = np.random.default_rng(1)
    model.train()
    for _ in range(ROUNDS):
        order = rng.permutation(np.concatenate([first + (rng.random(len(first)) * many).astype(int) for _ in range(LISTENS)]))
        for b in torch.tensor(order[:batches * BATCH]).view(batches, BATCH):
            steps.zero_grad()
            nn.functional.cross_entropy(model(x[b].float()), y[b], weight=weights).backward()
            steps.step()
            turn.step()
    return model.eval()


@torch.no_grad()
def logits(model, summary):
    return np.concatenate([model(torch.tensor(summary[i:i + 4096]).float()).numpy() for i in range(0, len(summary), 4096)])


def softmax(x):
    x = np.exp(x - x.max(1, keepdims=True))
    return x / x.sum(1, keepdims=True)


def check(data, rows):
    """The five-way check: every recording is heard by a model that never heard the person who made it."""
    fold = np.array([fold_of(row["maker"]) for row in rows])[data["row"]]
    answers = np.zeros((len(fold), len(SOUNDS)), np.float32)
    for f in range(FOLDS):
        answers[fold == f] = logits(learn(data, rows, fold != f), data["summary"][fold == f])
        print(f"check {f + 1} of {FOLDS} done", flush=True)
    return answers


def shift(answers, call, rustle):
    """Makes the model more careful with a call or with rustling, by taking points off."""
    return softmax(answers - np.array([call, rustle, 0], np.float32))


def wrong_calls(sure, data, rows, start):
    """In which part of the other recordings it hears a call that isn't there. The worse of clean and with noise."""
    other = np.array([row["kind"] != "distress" for row in rows])
    parts = [highest(sure, data, [version], len(rows))[other, 0] for version in (0, 1)]
    return max(float((best[best >= 0] >= start).mean()) for best in parts)


def choose(answers, data, rows):
    """How careful to be with calls and with rustling. Together, because one changes the other.

    As many calls as possible without too many wrong ones, then as much rustling as possible.
    Rustling alone never gives an alert, so it may be wrong in 1 of 20 recordings.
    """
    good = []
    for call in np.arange(0, 7.01, 0.25):
        for rustle in np.arange(0, 7.01, 0.5):
            sure = ours(shift(answers, call, rustle), data["scores"])
            count = table(sure, data, rows)
            others = [n for (_, kind), n in count.items() if kind != "rustle"]
            if wrong_calls(sure, data, rows, SURE) <= WRONG_SURE and sum(n[2] for n in others) <= 0.05 * sum(n[0] for n in others):
                caught = [count["clean", kind][at] + count["noise", kind][at] for kind, at in (("distress", 1), ("rustle", 2))]
                good.append((*caught, float(call), float(rustle)))
    if not good:
        sys.exit("It always gives too many wrong calls. Keep YAMNet.")
    return max(good)[2:]


def choose_possible(sure, data, rows):
    """Where a possible call starts: as low as the wrong ones allow. The site takes at most 0.5."""
    return next((float(round(s, 2)) for s in np.arange(0.1, 0.5, 0.01) if wrong_calls(sure, data, rows, s) <= WRONG_POSSIBLE), 0.5)


def save(model, careful, possible_from, out):
    class Whole(nn.Module):
        def __init__(self):
            super().__init__()
            self.model = model
            self.register_buffer("careful", torch.tensor([*careful, 0.0]))

        def forward(self, summary):
            return (self.model(summary) - self.careful).softmax(1)
    torch.onnx.export(Whole().eval(), (torch.zeros(1, 1024),), out / "listener.onnx", input_names=["summary"], output_names=["scores"],
                      dynamic_axes={"summary": {0: "n"}, "scores": {0: "n"}}, opset_version=17, dynamo=False)
    (out / "listener.json").write_text(json.dumps({"sounds": SOUNDS, "possibleFrom": possible_from}, indent=2) + "\n", encoding="utf-8")


def main(folder):
    folder = Path(folder).resolve()
    if folder.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo. Copy listener.onnx and listener.json into the site when they are good.")
    rows = rows_of()
    data = load(folder, "train", rows)
    answers = check(data, rows)
    np.save(folder / "answers.npy", answers)
    careful = choose(answers, data, rows)
    sure = ours(shift(answers, *careful), data["scores"])
    possible_from = choose_possible(sure, data, rows)
    print(f"careful: {careful}, possibleFrom: {possible_from}")
    print(f"wrong calls: {wrong_calls(sure, data, rows, SURE):.1%} strong, {wrong_calls(sure, data, rows, possible_from):.1%} possible or strong")
    print(show("YAMNet alone, on the five-way check", ready(data["scores"]), data, rows))
    print(show("Ours, on the five-way check", sure, data, rows))
    save(learn(data, rows, np.ones(len(data["row"]), bool)), careful, possible_from, folder)
    print(f"listener.onnx and listener.json are in {folder}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
