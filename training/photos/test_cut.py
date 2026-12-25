"""python -m unittest, in this folder. Needs Pillow and numpy, but no photos and no finder."""
import csv
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import cut
from PIL import Image

ANIMAL, PERSON, VEHICLE = 0, 1, 2


def animal(x, y, w, h, sure=0.9):
    return ("animal", sure, x, y, w, h)


def person(x, y, w, h, sure=0.9):
    return ("person", sure, x, y, w, h)


class ToBoxes(unittest.TestCase):
    """The same as toSightings in site/src/vision/boxes.ts, except that it keeps a weak person."""
    WIDE = (0, 80, 640, 480)  # Where a 4:3 photo sits in the finder's square.

    def test_a_box_becomes_a_part_of_the_photo(self):
        (kind, sure, *box), = cut.to_boxes([[64, 128, 320, 320, 0.9, ANIMAL]], self.WIDE)
        self.assertEqual(kind, "animal")
        for got, want in zip(box, (0.1, 0.1, 0.4, 0.4)):
            self.assertAlmostEqual(got, want)

    def test_what_it_leaves_out(self):
        for why, row in {
            "a vehicle": [64, 128, 320, 320, 0.9, VEHICLE],
            "too weak": [64, 128, 320, 320, 0.19, ANIMAL],
            "on the grey bar": [64, 0, 320, 80, 0.9, PERSON],
            "mostly on the grey bar": [64, 0, 320, 120, 0.9, PERSON],
        }.items():
            with self.subTest(why):
                self.assertEqual(cut.to_boxes([row], self.WIDE), [])

    def test_it_keeps_a_weak_person(self):
        (kind, sure, *_), = cut.to_boxes([[64, 128, 320, 320, 0.21, PERSON]], self.WIDE)
        self.assertEqual((kind, sure), ("person", 0.21))

    def test_a_box_stops_at_the_edge_of_the_photo(self):
        (_, _, x, y, w, h), = cut.to_boxes([[0, 60, 640, 560, 0.9, ANIMAL]], self.WIDE)
        self.assertEqual((x, y, w, h), (0, 0, 1, 1))
        (_, _, x, y, w, h), = cut.to_boxes([[60, 0, 560, 640, 0.9, ANIMAL]], (80, 0, 480, 640))
        self.assertEqual((x, y, w, h), (0, 0, 1, 1))


class Square(unittest.TestCase):
    """The same as cutOut in site/src/vision/names.ts."""

    def test_it_is_around_the_animal(self):
        self.assertEqual(cut.square((0.4, 0.4, 0.2, 0.1), 640, 480), (256, 152, 128))

    def test_it_stays_in_the_photo(self):
        self.assertEqual(cut.square((0, 0, 0.1, 0.2), 640, 480), (0, 0, 96))
        self.assertEqual(cut.square((0.9, 0.8, 0.1, 0.2), 640, 480), (544, 384, 96))

    def test_it_leaves_the_photo_only_when_it_cannot_fit(self):
        self.assertEqual(cut.square((0, 0, 1, 1), 640, 480), (0, -80, 640))


class Pick(unittest.TestCase):
    def test_the_biggest_sure_animal(self):
        small, big, weak = animal(0, 0, 0.1, 0.1, 0.99), animal(0.5, 0.5, 0.3, 0.3, 0.6), animal(0, 0, 0.9, 0.9, 0.49)
        self.assertEqual(cut.pick([small, big, weak], 640, 480), ("cut", big))

    def test_nothing_it_is_sure_of(self):
        self.assertEqual(cut.pick([animal(0, 0, 0.5, 0.5, 0.49)], 640, 480), ("no animal", None))
        self.assertEqual(cut.pick([], 640, 480), ("no animal", None))

    def test_no_cut_out_with_a_person(self):
        dog = animal(0.4, 0.4, 0.2, 0.2)
        self.assertEqual(cut.pick([dog, person(0.55, 0, 0.3, 1)], 640, 480), ("person", None))
        self.assertEqual(cut.pick([dog, person(0.55, 0, 0.3, 1, 0.2)], 640, 480), ("person", None), "a weak guess counts too")

    def test_a_person_outside_the_square_is_fine(self):
        dog = animal(0.4, 0.4, 0.2, 0.2)
        self.assertEqual(cut.pick([dog, person(0.8, 0, 0.2, 1)], 640, 480), ("cut", dog))

    def test_a_person_beside_the_box_but_in_the_square(self):
        # A tall, narrow animal: the square is wider than its box.
        bird = animal(0.45, 0.2, 0.05, 0.6)
        self.assertEqual(cut.pick([bird, person(0.55, 0.3, 0.1, 0.3)], 640, 480), ("person", None))
        self.assertEqual(cut.pick([bird, person(0.3, 0.3, 0.1, 0.3)], 640, 480), ("person", None))


class CutOut(unittest.TestCase):
    def test_the_right_part_at_the_right_size(self):
        photo = Image.new("RGB", (500, 375), "white")
        photo.paste("red", (100, 100, 200, 200))
        out = cut.cut_out(photo, (0.2, 100 / 375, 0.2, 100 / 375))
        self.assertEqual(out.size, (224, 224))
        self.assertEqual(out.getpixel((112, 112)), (255, 0, 0))
        self.assertEqual(out.getpixel((8, 8)), (255, 0, 0))
        self.assertEqual(out.getpixel((215, 215)), (255, 0, 0))

    def test_grey_where_there_is_no_photo(self):
        out = cut.cut_out(Image.new("RGB", (500, 250), "white"), (0, 0, 1, 1))
        self.assertEqual(out.getpixel((112, 5)), (114, 114, 114))
        self.assertEqual(out.getpixel((112, 112)), (255, 255, 255))

    def test_a_far_animal_is_as_blurry_as_on_the_site(self):
        stripes = Image.new("L", (2560, 1920))
        stripes.putdata([255 * (x // 2 % 2) for x in range(2560)] * 1920)
        dark, light = cut.cut_out(stripes.convert("RGB"), (0.5, 0.5, 56 / 640, 56 / 480)).getextrema()[0]
        self.assertLess(light - dark, 60)


class Run(unittest.TestCase):
    ROWS = [{"group": g, "split": s, "url": f"https://example.org/photos/{n}/medium.jpeg"}
            for n, g, s in [(1, "bear", "train"), (2, "bear", "test"), (3, "bird", "train"), (4, "bird", "train")]]

    def run_it(self, find, missing=(), damaged=(), wrong=(), left=()):
        with tempfile.TemporaryDirectory() as folder:
            photos, out = Path(folder, "photos"), Path(folder, "cut")
            for row in self.ROWS:
                if row["url"].split("/")[-2] not in missing:
                    to = cut.place(row, photos)
                    to.parent.mkdir(parents=True, exist_ok=True)
                    Image.new("RGB", (100, 80), "white").save(to)
                    if row["url"].split("/")[-2] in damaged:
                        to.write_bytes(to.read_bytes()[:300])
            for name in left:
                Path(out, name).parent.mkdir(parents=True, exist_ok=True)
                Path(out, name).write_text("from an older run")
            results = cut.run(self.ROWS, photos, out, find, wrong, workers=1)
            files = sorted(p.relative_to(out).as_posix() for p in out.rglob("*.jpg"))
            with open(out / "found.csv", encoding="utf-8", newline="") as f:
                return results, files, list(csv.DictReader(f))

    def test_saves_the_cut_outs_and_what_it_found(self):
        answers = iter([[animal(0, 0, 0.5, 0.5)], [], [animal(0, 0, 0.5, 0.5), person(0, 0, 1, 1)], [animal(0, 0, 0.5, 0.5)]])
        results, files, found = self.run_it(lambda photo: next(answers))
        self.assertEqual(results, ["cut", "no animal", "person", "cut"])
        self.assertEqual(files, ["train/bear/1.jpg", "train/bird/4.jpg"])
        self.assertEqual([(r["photo"], r["result"]) for r in found],
                         [("train/bear/1.jpeg", "cut"), ("test/bear/2.jpeg", "no animal"), ("train/bird/3.jpeg", "person"), ("train/bird/4.jpeg", "cut")])

    def test_no_cut_out_when_the_box_is_not_on_the_animal(self):
        answers = iter([[animal(0, 0, 0.5, 0.5)], [], [animal(0, 0, 0.5, 0.5)], [animal(0, 0, 0.5, 0.5)]])
        results, files, found = self.run_it(lambda photo: next(answers), wrong={"train/bear/1.jpeg", "test/bear/2.jpeg"})
        self.assertEqual(results, ["wrong", "no animal", "cut", "cut"])
        self.assertEqual(files, ["train/bird/3.jpg", "train/bird/4.jpg"])
        self.assertEqual(found[0]["w"], "0.5000", "the box stays in found.csv, so anyone can check it")

    def test_an_old_cut_out_goes_away(self):
        # Not wanted any more, nothing found, and one from a part that the photo is no longer in.
        old = ["train/bear/1.jpg", "test/bear/2.jpg", "choose/bird/3.jpg"]
        answers = iter([[animal(0, 0, 0.5, 0.5)], [], [], []])
        _, files, _ = self.run_it(lambda photo: next(answers), wrong={"train/bear/1.jpeg"}, left=old)
        self.assertEqual(files, [])

    def test_a_photo_that_is_not_there(self):
        results, files, _ = self.run_it(lambda photo: [animal(0, 0, 0.5, 0.5)], missing={"2"})
        self.assertEqual(results, ["cut", "not downloaded", "cut", "cut"])
        self.assertEqual(len(files), 3)

    def test_a_damaged_photo_does_not_stop_the_run(self):
        results, files, found = self.run_it(lambda photo: [animal(0, 0, 0.5, 0.5)], damaged={"2"})
        self.assertEqual(results, ["cut", "damaged", "cut", "cut"])
        self.assertEqual((found[1]["photo"], len(files)), ("test/bear/2.jpeg", 3))

    def test_the_table_counts_every_photo_it_looked_at(self):
        text = cut.table(self.ROWS, ["cut", "no animal", "person", "no animal"])
        self.assertIn("| bear | 50% | 0% | 1 | 0 | 0 |", text)
        self.assertIn("| bird | 50% | - | 0 | 0 | 0 |", text)  # It saw one animal. A person is why there is no cut-out.

    def test_a_missing_photo_is_not_one_the_finder_missed(self):
        for result in ("not downloaded", "damaged"):
            self.assertIn("| bear | 0% | - | 0 | 0 | 0 |", cut.table(self.ROWS, ["no animal", result, "cut", "cut"]))

    def test_a_box_on_something_else_did_not_find_the_animal(self):
        self.assertIn("| bear | 50% | 100% | 0 | 0 | 0 |", cut.table(self.ROWS, ["wrong", "person", "cut", "cut"]))

    def test_it_uses_our_list_of_wrong_ones(self):
        with mock.patch.object(cut, "run", return_value=[]) as run, mock.patch.object(cut, "load_finder"), mock.patch("builtins.print"), tempfile.TemporaryDirectory() as folder:
            cut.main(Path(folder, "photos"), Path(folder, "cut"))
        rows, *_, wrong = run.call_args.args
        self.assertIn("train/big cat/721192760.jpg", wrong)
        self.assertLessEqual(wrong, {cut.place(row, "").as_posix() for row in rows}, "not in photos.csv")

    def test_never_over_other_files(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(cut, "run") as run:
            photo = Path(folder, "train", "bear", "1.jpg")
            photo.parent.mkdir(parents=True)
            photo.write_text("a training photo")
            with self.assertRaises(SystemExit) as stop:
                cut.main(Path(folder).with_name("photos"), folder)
            run.assert_not_called()
            self.assertIn("other things in it", str(stop.exception))

    def test_never_in_with_the_photos(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(cut, "run") as run, mock.patch.object(cut, "load_finder"):
            Path(folder, "found.csv").write_text("so it looks like a folder of cut-outs")
            for photos, out in ((folder, folder), (folder, Path(folder, "cut")), (Path(folder, "photos"), folder)):
                with self.subTest(photos=photos, out=out), self.assertRaises(SystemExit):
                    cut.main(photos, out)
            run.assert_not_called()

    def test_never_in_the_repo(self):
        with mock.patch.object(cut, "run") as run, self.assertRaises(SystemExit) as stop:
            cut.main("../../../marcus-photos", cut.REPO / "training" / "cut")
        run.assert_not_called()
        self.assertIn("outside the repo", str(stop.exception))


if __name__ == "__main__":
    unittest.main()
