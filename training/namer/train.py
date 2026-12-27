"""Trains our namer on the cut-outs from ../photos/cut.py, and saves it the way docs/namer.md asks.

    python train.py ../../../marcus-cut ../../../marcus-namer mobilenet_v2-7ebf99e0.pth

Starts from MobileNetV2, a small ready-made model: https://download.pytorch.org/models/mobilenet_v2-7ebf99e0.pth
Made with the Python packages torch 2.11.0, torchvision 0.26.0, onnx 1.21.0, onnxruntime 1.24.4, pillow 10.4.0 and numpy 2.1.1.
It learns from "train" and picks its settings on "choose". It never opens "test". score.py does that once, at the end.
"""
import json
import sys
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch import nn
from torchvision.models import mobilenet_v2
from torchvision.transforms import v2 as change

from score import OTHER, choose_cut_off, files_of

REPO = Path(__file__).resolve().parents[2]
# In the order of the model's scores. The site knows the same names, in site/src/vision/names.ts.
GROUPS = ["bear", "big cat", "wild pig", "monkey", "wolf or dog", "deer", "cattle", "elephant", "large lizard", "bird", OTHER]
SIZE = 224
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]
BATCH = 32
ROUNDS = 14
# The first layers see only edges and colours, which are the same for every photo. Leaving them alone also saves time.
LEFT_ALONE = 4

to_numbers = change.Compose([change.ToImage(), change.ToDtype(torch.float32, scale=True), change.Normalize(MEAN, STD)])
# A trail is darker, blurrier and less tidy than these photos, so no photo looks the same twice.
vary = change.Compose([
    change.RandomResizedCrop(SIZE, scale=(0.55, 1), ratio=(0.8, 1.25)),
    change.RandomHorizontalFlip(),
    change.ColorJitter(0.4, 0.3, 0.3, 0.03),
    change.RandomGrayscale(0.15),
    change.RandomApply([change.GaussianBlur(9, (0.5, 3))], 0.3),
])


class Pictures(torch.utils.data.Dataset):
    def __init__(self, rows, learning):
        self.rows, self.learning = rows, learning

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        file, group = self.rows[i]
        with Image.open(file) as opened:
            picture = opened.convert("RGB")
        return to_numbers(vary(picture) if self.learning else picture), GROUPS.index(group)


def new_model(start=None):
    """MobileNetV2 with a new last layer for our groups."""
    model = mobilenet_v2(dropout=0.3)
    if start:
        model.load_state_dict(torch.load(start, weights_only=True))
    model.classifier[1] = nn.Linear(model.last_channel, len(GROUPS))
    for layer in model.features[:LEFT_ALONE]:
        layer.requires_grad_(False)
    return model


def learn(model, batches, steps, turn, weights):
    model.train()
    for part in model.modules():
        # These count averages over a batch. Our batches are small, so the ready-made averages are better.
        if isinstance(part, nn.BatchNorm2d):
            part.eval()
    for pictures, groups in batches:
        steps.zero_grad()
        loss = nn.functional.cross_entropy(model(pictures), groups, weight=weights, label_smoothing=0.1)
        loss.backward()
        steps.step()
        turn.step()


@torch.no_grad()
def look(model, rows):
    """The model's scores for each picture, adding up to 1."""
    model.eval()
    return np.concatenate([model(pictures).softmax(1).numpy() for pictures, _ in torch.utils.data.DataLoader(Pictures(rows, False), 64)])


def right_by_group(rows, scores):
    """The part of each group that gets the highest score, so a small group counts as much as a big one."""
    seen, right = Counter(), Counter()
    for (_, group), s in zip(rows, scores):
        seen[group] += 1
        right[group] += GROUPS[int(np.argmax(s))] == group
    return {group: right[group] / seen[group] for group in GROUPS if seen[group]}


def save(model, sure_from, out):
    whole = nn.Sequential(model, nn.Softmax(1)).eval()
    torch.onnx.export(whole, (torch.zeros(1, 3, SIZE, SIZE),), out / "namer.onnx", input_names=["picture"], output_names=["scores"], opset_version=17, dynamo=False)
    settings = {"groups": GROUPS, "size": SIZE, "mean": MEAN, "std": STD, "sureFrom": sure_from}
    (out / "namer.json").write_text(json.dumps(settings, indent=2) + "\n", encoding="utf-8")


def main(cuts, out, start=None, rounds=ROUNDS):
    out = Path(out).resolve()
    if out.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo. Copy namer.onnx and namer.json into the site when they are good.")
    rows, checks = files_of(cuts, "train", GROUPS), files_of(cuts, "choose", GROUPS)
    counts = Counter(group for _, group in rows)
    if len(counts) < len(GROUPS) or not checks:
        sys.exit("Some groups have no cut-outs. Run ../photos/cut.py first.")
    out.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(1)
    model = new_model(start).to(memory_format=torch.channels_last)
    # A mistake in a small group counts more, so the model doesn't favour the big ones.
    weights = torch.tensor([len(rows) / len(GROUPS) / counts[group] for group in GROUPS])
    batches = torch.utils.data.DataLoader(Pictures(rows, True), BATCH, shuffle=True)
    steps = torch.optim.AdamW([
        {"params": [p for p in model.features.parameters() if p.requires_grad], "lr": 3e-4},
        {"params": model.classifier.parameters(), "lr": 2e-3},
    ], weight_decay=0.02)
    turn = torch.optim.lr_scheduler.OneCycleLR(steps, [3e-4, 2e-3], total_steps=rounds * len(batches), pct_start=0.15)
    best = -1
    for n in range(1, rounds + 1):
        began = time.time()
        learn(model, batches, steps, turn, weights)
        scores = right_by_group(checks, look(model, checks))
        middle = sum(scores.values()) / len(scores)
        print(f"round {n}: {middle:.1%} right on choose, {time.time() - began:.0f} s", flush=True)
        if middle > best:
            best = middle
            torch.save(model.state_dict(), out / "best.pth")
    model.load_state_dict(torch.load(out / "best.pth", weights_only=True))
    scores = look(model, checks)
    for group, part in right_by_group(checks, scores).items():
        print(f"{group}: {part:.0%}")
    # Save the model first, so a bad result can still be looked at.
    save(model, 1.0, out)
    sure_from = choose_cut_off([group for _, group in checks], scores, GROUPS)
    save(model, sure_from, out)
    print(f"sureFrom: {sure_from}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
