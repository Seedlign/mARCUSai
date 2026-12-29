"""Run with: python -m unittest, in this folder."""
import tempfile
import unittest
from collections import defaultdict
from pathlib import Path

import numpy as np
import soundfile

from download import place, rows_of, save
import score
from score import SURE, call, highest, ours, ready, show, sound_of
from summaries import EVERY, RATE, WINDOW, fold_of, loudness, read, windows, with_noise

ROW = {"split": "train", "kind": "steps", "number": "7", "bytes": "8"}


class List(unittest.TestCase):
    rows = rows_of()

    def test_nobody_is_in_both_parts(self):
        parts = defaultdict(set)
        for row in self.rows:
            parts[row["maker"]].add(row["split"])
        self.assertFalse([maker for maker, where in parts.items() if len(where) > 1])

    def test_every_sound_is_listed_once_with_a_licence_we_may_use(self):
        self.assertEqual(len({row["number"] for row in self.rows}), len(self.rows))
        for row in self.rows:
            self.assertRegex(row["licence"], r"creativecommons\.org/(publicdomain/zero/1\.0|licenses/by/3\.0)/$")
            self.assertTrue(row["maker"] and row["source"].endswith(f"/{row['number']}/"))

    def test_there_are_no_email_addresses(self):
        self.assertFalse([row["number"] for row in self.rows if "@" in row["maker"]])

    def test_makers_of_our_practice_sounds_are_left_out(self):
        # The recordings in docs/credits.md are for practice, so the model must not learn from the people who made them.
        makers = {row["maker"].lower() for row in self.rows}
        self.assertFalse({m for m in makers if "gravity" in m or "fractalstudios" in m or "lonemonk" in m})


class Download(unittest.TestCase):
    def test_keeps_only_the_sound_we_listed(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertIn("not the sound", save(ROW, folder, lambda row: b"<html>oh"))
            self.assertIn("not the sound", save(ROW, folder, lambda row: b"RIFF"))
            self.assertFalse(place(ROW, folder).exists())
            self.assertIsNone(save(ROW, folder, lambda row: b"RIFF1234"))
            self.assertEqual(place(ROW, folder).read_bytes(), b"RIFF1234")
            self.assertIsNone(save(ROW, folder, lambda row: self.fail("downloaded twice")))


class Summaries(unittest.TestCase):
    def test_reads_any_file_the_way_the_site_does(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "a.wav"
            soundfile.write(file, np.stack([np.full(44100, 0.4), np.zeros(44100)], 1), 44100)
            sound = read(file)
        self.assertEqual(len(sound), RATE)
        self.assertAlmostEqual(float(sound[RATE // 2]), 0.2, places=2)

    def test_listens_every_step_and_hears_the_end(self):
        sound = np.arange(1, 2 * RATE + 1, dtype=np.float32)
        heard = windows(sound)
        self.assertEqual(heard.shape[1], WINDOW)
        # After the first step it has heard one step of sound, with silence before it.
        np.testing.assert_array_equal(heard[0][-EVERY:], sound[:EVERY])
        self.assertFalse(heard[0][:-EVERY].any())
        self.assertIn(sound[-1], heard[-1])

    def test_noise_is_never_louder_than_the_sound(self):
        rng = np.random.default_rng(1)
        sound, noise = np.zeros(4 * RATE, np.float32), rng.normal(0, 1, RATE).astype(np.float32)
        sound[RATE:2 * RATE] = np.sin(np.arange(RATE) / 5)
        for _ in range(20):
            mixed = with_noise(sound, noise, rng)
            self.assertEqual(len(mixed), len(sound))
            self.assertLess(np.abs(mixed).max(), 1)
            self.assertGreater(loudness(mixed[RATE:2 * RATE]), 1.2 * loudness(mixed[3 * RATE:]))

    def test_one_maker_stays_in_one_fifth(self):
        self.assertEqual({fold_of("someone") for _ in range(5)}, {fold_of("someone")})
        self.assertEqual({fold_of(str(i)) for i in range(99)}, {0, 1, 2, 3, 4})


class Score(unittest.TestCase):
    """The same answers as site/src/hearing/sounds.ts."""

    def heard(self, **sounds):
        numbers = dict(shout=6, scream=11, laugh=13, whistle=396, bird=106, leaves=278, thunder=281)
        scores = np.zeros((1, 521))
        for name, sure in sounds.items():
            scores[0, numbers[name]] = sure
        return scores

    def test_yamnet_alone(self):
        self.assertEqual(call(self.heard(scream=0.8))[0], 0.8)
        self.assertEqual(call(self.heard(laugh=0.9, scream=0.6))[0], 0)
        self.assertEqual(call(self.heard(thunder=0.7, shout=0.4))[0], 0)
        self.assertLess(call(self.heard(laugh=0.95, scream=0.8))[0], SURE)
        self.assertEqual(call(self.heard(bird=0.9, scream=0.6))[0], 0.6)
        self.assertEqual(ready(self.heard(leaves=0.6)).tolist(), [[0, 0.6]])

    def test_ours_keeps_only_the_whistle_of_yamnet(self):
        quiet = np.array([[0.02, 0.01, 0.97]])
        self.assertEqual(ours(quiet, self.heard(whistle=0.9))[0, 0], 0.9)
        self.assertEqual(ours(quiet, self.heard(scream=0.9, leaves=0.9)).tolist(), [[0.02, 0.01]])

    def test_a_recording_counts_by_its_surest_listen(self):
        data = {"row": np.array([0, 0, 2, 2]), "version": np.array([0, 0, 0, 1])}
        best = highest(np.array([[0.2, 0], [0.7, 0], [0.1, 0], [0.9, 0]]), data, [0], 3)
        self.assertEqual(best[:, 0].tolist(), [0.7, -1, 0.1])

    def test_the_table_adds_up_the_wrong_calls(self):
        rows = [{"kind": "distress"}, {"kind": "laughter"}, {"kind": "thunder"}]
        data = {"row": np.array([0, 1, 2] * 2), "version": np.repeat([0, 1], 3)}
        text = show("x", np.array([[0.9, 0], [0.8, 0], [0.1, 0], [0.2, 0], [0.7, 0], [0.6, 0.5]]), data, rows)
        self.assertEqual(text.splitlines()[-1].split(), "all but distress 2 1 2 0 1".split())

    def test_the_test_is_counted_once(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "test.txt").write_text("done")
            with self.assertRaisesRegex(SystemExit, "used up"):
                score.main(folder)

    def test_everything_that_is_not_a_call_or_leaves_is_other(self):
        self.assertEqual([sound_of({"kind": k}) for k in ("distress", "rustle", "laughter")], ["distress", "rustle", "other"])


if __name__ == "__main__":
    unittest.main()
