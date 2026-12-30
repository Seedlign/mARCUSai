"""Downloads the sounds in sounds.csv, about 2 GB, to a folder outside the repo.

    python download.py ../../../marcus-sounds

Each sound goes to <folder>/<split>/<kind>/<number>.wav. Run it again to get what is missing.
"""
import csv
import http.client
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
# FSD50K, one file at a time. The official copy is one packed file of about 25 GB: https://zenodo.org/records/4060432
FROM = "https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips"


def rows_of(file=HERE / "sounds.csv"):
    with open(file, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def place(row, folder):
    return Path(folder) / row["split"] / row["kind"] / f"{row['number']}.wav"


def get(row):
    part = "eval" if row["split"] == "test" else "dev"
    request = urllib.request.Request(f"{FROM}/{part}/{row['number']}.wav", headers={"User-Agent": "student-sound-list/1.0"})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read()


def save(row, folder, get=get):
    """None when the sound is there, or what went wrong."""
    to = place(row, folder)
    if to.exists():
        return None
    try:
        sound = get(row)
        if not sound.startswith(b"RIFF") or len(sound) != int(row["bytes"]):
            return f"{row['number']}: not the sound we listed"
        to.parent.mkdir(parents=True, exist_ok=True)
        # First under another name, so a stopped download never looks like a whole sound.
        part = to.with_suffix(".part")
        part.write_bytes(sound)
        part.replace(to)
    except (OSError, http.client.HTTPException) as e:
        return f"{row['number']}: {e!r}"
    return None


def main(folder):
    folder = Path(folder).resolve()
    if folder.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo. The sounds must never be committed.")
    rows = rows_of()
    wrong = []
    with ThreadPoolExecutor(8) as pool:
        for i, problem in enumerate(pool.map(lambda row: save(row, folder), rows), 1):
            if problem:
                wrong.append(problem)
                print(problem, flush=True)
            if i % 200 == 0:
                print(f"{i} of {len(rows)}", flush=True)
    print(f"{len(rows) - len(wrong)} of {len(rows)} sounds are in {folder}")
    sys.exit(1 if wrong else 0)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
