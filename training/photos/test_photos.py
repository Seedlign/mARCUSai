"""python -m unittest, in this folder. Needs no internet and no photos."""
import csv
import http.client
import re
import tempfile
import unittest
from collections import Counter, defaultdict
from unittest import mock

import download
import make_list
from make_list import COLUMNS, GROUPS, HELD_BACK, HERE, choose, credit, find, sightings, split, usable


def seen(id, user=None, day="2026-05-01", place="10,20", animal="Ursus arctos", **photo):
    """An observation the way iNaturalist gives it."""
    return {
        "id": id, "user": {"id": user or id, "login": "someone", "name": None}, "observed_on": day, "location": place,
        "taxon": {"name": animal}, "annotations": [],
        "photos": [{"id": id * 10, "license_code": "cc-by", "attribution": "(c) Someone, some rights reserved (CC BY)",
                    "url": f"https://inaturalist-open-data.s3.amazonaws.com/photos/{id * 10}/square.jpg",
                    "original_dimensions": {"width": 1000, "height": 800}, **photo}],
    }


class Usable(unittest.TestCase):
    def test_a_good_one(self):
        self.assertEqual(usable(seen(1))["id"], 10)

    def test_what_we_leave_out(self):
        dead = seen(1) | {"annotations": [{"controlled_attribute_id": 17, "controlled_value_id": 19}]}
        for why, o in {
            "dead": dead,
            "no day, so nobody knows whether it is the same sighting": seen(1, day=None),
            "a licence that is not open": seen(1, license_code="cc-by-nc"),
            "no licence": seen(1, license_code=None),
            "too small": seen(1, original_dimensions={"width": 400, "height": 300}),
            "taken away": seen(1, hidden=True),
            "an email address in the credit": seen(1, attribution="(c) someone@example.com, some rights reserved (CC BY)"),
            "no photo": seen(1) | {"photos": []},
        }.items():
            self.assertIsNone(usable(o), why)

    def test_credit(self):
        def of(**photo):
            o = seen(1, **photo)
            return credit(o, o["photos"][0])
        self.assertEqual(of(attribution="(c) Ann &amp; Bo 2026, some rights reserved (CC BY)"), "(c) Ann & Bo 2026, some rights reserved (CC BY)")
        self.assertEqual(of(license_code="cc0", attribution="no rights reserved"), "someone, no rights reserved (CC0)")
        for name in ("someone@example.com", "www.example.com", "https://example.com", "example.org/me", "123456789012345678901", "+00 (000) 000-0000"):
            self.assertIsNone(of(attribution=f"(c) {name}, some rights reserved (CC BY)"), name)

    def test_the_first_photo_that_is_open(self):
        o = seen(1, license_code=None)
        o["photos"].append(seen(2)["photos"][0])
        self.assertEqual(usable(o)["id"], 20)


class Sightings(unittest.TestCase):
    def same(self, *observations):
        return len(set(sightings(list(observations)))) == 1

    def test_one_photographer_is_one_sighting(self):
        self.assertTrue(self.same(seen(1, user=7), seen(2, user=7, day="2020-01-01", place="50,60")))

    def test_two_people_at_the_same_animal(self):
        self.assertTrue(self.same(seen(1), seen(2, place="10.2,20.2")))
        self.assertTrue(self.same(seen(1), seen(2, place=None)), "a hidden place could be the same one")

    def test_really_different(self):
        self.assertFalse(self.same(seen(1), seen(2, day="2026-05-02")))
        self.assertFalse(self.same(seen(1), seen(2, place="11,20")))
        self.assertFalse(self.same(seen(1), seen(2, animal="Ursus maritimus")))

    def test_a_chain_is_one(self):
        self.assertTrue(self.same(seen(1, user=7), seen(2, user=8), seen(3, user=8, day="2026-06-01")))
        # The last one links two that looked separate.
        self.assertTrue(self.same(seen(1, user=7), seen(2, user=8, day="2026-06-01"), seen(3, user=8)))


class Choose(unittest.TestCase):
    def test_few_from_one_photographer_and_no_photo_twice(self):
        many = [seen(i, user=7) for i in range(1, 9)]
        self.assertEqual(len(choose(many + many, 100)), 4)

    def test_stops_when_it_has_enough(self):
        self.assertEqual(len(choose([seen(i) for i in range(1, 50)], 20)), 20)


class Find(unittest.TestCase):
    def test_no_photo_twice_and_nobody_we_avoid(self):
        again = seen(5) | {"photos": seen(1)["photos"]}  # another post with the same photo
        taken = set()
        with mock.patch.object(make_list, "ask", return_value=[seen(1), again, seen(2), seen(3, user=9)]), mock.patch("builtins.print"):
            self.assertEqual([o["id"] for _, o in find({"bears": (1, 1, "research")}, taken)], [1])
            self.assertEqual([o["id"] for _, o in find({"more": (1, 9, "research")}, taken, {9})], [2])


class Split(unittest.TestCase):
    def test_sizes(self):
        parts = Counter(split(list(range(200)), ["bear"] * 200))
        self.assertEqual(parts, {"train": 140, "choose": 30, "test": 30})

    def test_a_sighting_stays_whole_and_the_answer_stays_the_same(self):
        where = [i // 3 for i in range(300)]
        groups = ["bear", "deer", "deer"] * 100
        parts = split(where, groups)
        self.assertEqual(parts, split(where, groups))
        self.assertEqual(set(parts), {"train", "choose", "test"})
        for i in range(0, 300, 3):
            self.assertEqual(len(set(parts[i:i + 3])), 1)

    def test_what_was_near_a_held_back_animal_is_only_for_testing(self):
        parts = split([1, 1, 1, 1, *range(2, 6)], ["bear", "bear", "held back", "bear", *["bear"] * 4])
        self.assertEqual(parts[:4], ["test"] * 4)


class Download(unittest.TestCase):
    row = {"split": "train", "group": "bear", "url": "https://example.org/photos/12/medium.JPG"}

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        self.file = download.place(self.row, self.folder)

    def test_saves_once(self):
        asked = []
        for _ in range(2):
            self.assertIsNone(download.save(self.row, self.folder, lambda url: asked.append(url) or b"\xff\xd8\xffphoto"))
        self.assertEqual(self.file.parts[-3:], ("train", "bear", "12.jpg"))
        self.assertEqual(self.file.read_bytes(), b"\xff\xd8\xffphoto")
        self.assertEqual(asked, [self.row["url"]])

    def test_a_page_instead_of_a_photo_or_no_internet(self):
        def fail(url):
            raise OSError("no internet")
        self.assertIn("not a photo", download.save(self.row, self.folder, lambda url: b"<html>"))
        self.assertIn("no internet", download.save(self.row, self.folder, fail))

        def cut(url):
            raise http.client.IncompleteRead(b"half")
        self.assertIn("IncompleteRead", download.save(self.row, self.folder, cut))
        self.assertFalse(self.file.exists())

    def test_never_in_the_repo(self):
        for folder in (download.REPO, HERE / "pictures"):
            # Without the mock, a broken check would start the real download.
            with mock.patch.object(download, "save", return_value="tried to save"), \
                    self.assertRaisesRegex(SystemExit, "outside the repo"):
                download.main(folder)


class TheList(unittest.TestCase):
    """The boxes of ticket #4, checked on the list itself."""

    @classmethod
    def setUpClass(cls):
        with open(HERE / "photos.csv", encoding="utf-8", newline="") as f:
            cls.rows = list(csv.DictReader(f))

    def test_enough_for_every_group(self):
        parts = defaultdict(Counter)
        for r in self.rows:
            parts[r["group"]][r["split"]] += 1
        self.assertEqual(set(parts), {*GROUPS, "held back"})
        for group in GROUPS:
            self.assertGreaterEqual(parts[group]["train"], 200, group)
            self.assertGreaterEqual(parts[group]["choose"], 40, group)
            self.assertGreaterEqual(parts[group]["test"], 40, group)

    def test_every_photo_has_its_source_licence_and_credit(self):
        for r in self.rows:
            self.assertEqual(list(r), COLUMNS)
            self.assertTrue(all(r.values()), r)
            self.assertIn(r["licence"], ("cc0", "cc-by", "cc-by-sa"))
            self.assertRegex(r["source"], r"^https://www\.inaturalist\.org/observations/\d+$")
            self.assertRegex(r["url"], r"^https://inaturalist-open-data\.s3\.amazonaws\.com/photos/\d+/medium\.\w+$")
            self.assertIsNone(re.search(r"\S@\S|https?:|www\.|\w\.(com|org|net)\b|\d{8}|&amp;|^no rights", r["credit"]))

    def test_no_photo_twice_and_no_sighting_in_two_parts(self):
        self.assertEqual(len({r["url"] for r in self.rows}), len(self.rows))
        parts = defaultdict(set)
        for r in self.rows:
            parts[r["sighting"]].add(r["split"])
        self.assertEqual([k for k, v in parts.items() if len(v) > 1], [])

    def test_held_back_animals_are_nowhere_else(self):
        def genus(rows):
            return {r["animal"].split()[0] for r in rows}
        held = genus(r for r in self.rows if r["group"] == "held back")
        self.assertGreaterEqual(len({r["kind"] for r in self.rows if r["group"] == "held back"}), len(HELD_BACK) - 1)
        self.assertEqual(held & genus(r for r in self.rows if r["group"] != "held back"), set())
        self.assertEqual({r["split"] for r in self.rows if r["group"] == "held back"}, {"test"})


if __name__ == "__main__":
    unittest.main()
