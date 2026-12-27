"""python -m unittest, in this folder. Needs the packages that train.py names, but no photos and no ready-made model."""
import json
import re
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np
import score
import train
from PIL import Image

THREE = ["bear", "bird", "other animal"]


class Answer(unittest.TestCase):
    def test_a_name_only_when_sure(self):
        self.assertEqual(score.answer([0.7, 0.2, 0.1], THREE, 0.7), "bear")
        self.assertEqual(score.answer([0.69, 0.2, 0.11], THREE, 0.7), "animal")

    def test_other_animal_is_just_animal(self):
        self.assertEqual(score.answer([0, 0, 1], THREE, 0.7), "animal")


class CutOff(unittest.TestCase):
    def test_the_lowest_one_where_enough_names_are_right(self):
        # 19 right names at 0.9 and two wrong ones, at 0.6 and 0.7. One wrong in 20 is 95%.
        truth = ["bear"] * 19 + ["bird"] * 2
        scores = [[0.9, 0.1, 0]] * 19 + [[0.6, 0.4, 0], [0.7, 0.3, 0]]
        self.assertEqual(score.choose_cut_off(truth, scores, THREE), 0.61)

    def test_another_animal_with_a_name_is_wrong(self):
        truth, scores = ["bear", "other animal"], [[0.9, 0.1, 0], [0.8, 0, 0.2]]
        self.assertEqual(score.choose_cut_off(truth, scores, THREE), 0.81)

    def test_never_below_a_half(self):
        self.assertEqual(score.choose_cut_off(["bear"], [[0.9, 0.1, 0]], THREE), 0.5)

    def test_it_says_when_there_is_none(self):
        with self.assertRaises(SystemExit):
            score.choose_cut_off(["bird"], [[1, 0, 0]], THREE)


class Table(unittest.TestCase):
    TRUTH = ["bear"] * 4 + ["other animal"] * 2 + ["held back"] * 2
    SAID = ["bear", "bear", "bird", "animal", "animal", "bear", "animal", "animal"]

    def test_parts_of_each_group(self):
        text = score.table(self.TRUTH, self.SAID)
        self.assertIn("| bear | 4 | 50% | 25% | 25% |", text)
        self.assertIn("| other animal | 2 | - | 50% | 50% |", text)
        self.assertIn("| held back | 2 | - | 0% | 100% |", text)

    def test_mix_ups(self):
        self.assertEqual(sorted(score.mix_ups(self.TRUTH, self.SAID)), [(("bear", "bird"), 1), (("other animal", "bear"), 1)])


class Site(unittest.TestCase):
    def test_the_same_names_as_the_site(self):
        code = (train.REPO / "site/src/vision/names.ts").read_text(encoding="utf-8")
        names = re.findall(r"'([^']+)'", re.search(r"GROUPS = \[(.*?)\]", code)[1])
        self.assertEqual(train.GROUPS, [*names, "other animal"])


class Score(unittest.TestCase):
    def test_the_model_gets_the_same_numbers_as_in_training(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch("onnxruntime.InferenceSession") as session:
            Path(folder, "namer.json").write_text(json.dumps({"mean": train.MEAN, "std": train.STD}))
            file = Path(folder, "a.png")
            picture = Image.fromarray(np.random.default_rng(1).integers(0, 256, (224, 224, 3), np.uint8))
            picture.save(file)
            score.load_model(folder)[1](file)
            (given,) = session.return_value.run.call_args.args[1].values()
        np.testing.assert_allclose(given[0], train.to_numbers(picture).numpy(), atol=1e-5)


class Train(unittest.TestCase):
    def test_from_cut_outs_to_a_model(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch("builtins.print"):
            cuts, out = Path(folder, "cut"), Path(folder, "out")
            for split, groups in {"train": train.GROUPS, "choose": train.GROUPS, "test": [*train.GROUPS, "held back"]}.items():
                for i, group in enumerate(groups):
                    (cuts / split / group).mkdir(parents=True)
                    for n in range(3 if split == "train" else 1):
                        Image.new("RGB", (224, 224), (20 * i, 255 - 20 * i, 60 * n)).save(cuts / split / group / f"{n}.jpg")
            real, opened = Image.open, []
            with mock.patch.object(Image, "open", lambda file, *a, **k: (opened.append(Path(file)), real(file, *a, **k))[1]), \
                    mock.patch.object(train, "choose_cut_off", return_value=0.61):
                train.main(cuts, out, rounds=1)
            self.assertEqual({file.relative_to(cuts).parts[0] for file in opened}, {"train", "choose"}, "it must never open the final test")

            settings, scores = score.load_model(out)
            self.assertEqual(settings, {"groups": train.GROUPS, "size": 224, "mean": train.MEAN, "std": train.STD, "sureFrom": 0.61})
            self.assertEqual([p.name for p in out.glob("*.onnx*")], ["namer.onnx"], "the weights must be inside")
            file = cuts / "choose" / "bird" / "0.jpg"
            got = scores(file)
            self.assertEqual(got.shape, (len(train.GROUPS),))
            self.assertAlmostEqual(float(got.sum()), 1, places=4)
            model = train.new_model()
            model.load_state_dict(train.torch.load(out / "best.pth", weights_only=True))
            np.testing.assert_allclose(got, train.look(model, [(file, "bird")])[0], atol=1e-4)

            score.main(out, cuts, "test")
            self.assertEqual(len((out / "test-results.csv").read_text().splitlines()), 13)
            with self.assertRaises(SystemExit):
                score.main(out, cuts, "test")
            score.main(out, cuts, "choose")
            score.main(out, cuts, "choose")

    def test_it_keeps_the_best_round_and_picks_the_cut_off_on_choose(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch("builtins.print"):
            cuts, out, rounds = Path(folder, "cut"), Path(folder, "out"), iter([1, 2, 3])
            for group in train.GROUPS:
                for split, names in (("train", "ab"), ("choose", "c")):
                    (cuts / split / group).mkdir(parents=True)
                    for name in names:
                        Image.new("RGB", (224, 224)).save(cuts / split / group / f"{name}.jpg")

            def learn(model, *_):
                train.nn.init.constant_(model.classifier[1].bias, next(rounds))
            with mock.patch.object(train, "learn", learn), mock.patch.object(train, "save") as save, \
                    mock.patch.object(train, "look", return_value=np.eye(len(train.GROUPS))) as look, \
                    mock.patch.object(train, "right_by_group", side_effect=[{"bear": n} for n in (0.5, 0.9, 0.7, 0.9)]), \
                    mock.patch.object(train, "choose_cut_off", return_value=0.61) as choose:
                train.main(cuts, out, rounds=3)
            model, sure_from, _ = save.call_args.args
            self.assertEqual((float(model.classifier[1].bias[0]), sure_from), (2, 0.61))
            self.assertEqual({file.name for call in look.call_args_list for file, _ in call.args[1]}, {"c.jpg"}, "it judges on choose only")
            self.assertEqual(choose.call_args.args[0], train.GROUPS, "one cut-out of each group in choose, and none from train")

    def test_a_group_without_cut_outs(self):
        with tempfile.TemporaryDirectory() as folder, self.assertRaises(SystemExit):
            train.main(folder, Path(folder, "out"))

    def test_never_in_the_repo(self):
        with self.assertRaises(SystemExit) as stop:
            train.main("nowhere", train.REPO / "training" / "out")
        self.assertIn("outside the repo", str(stop.exception))


if __name__ == "__main__":
    unittest.main()
