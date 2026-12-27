"""Downloads the photos in photos.csv, about 740 MB, to a folder outside the repo.

    python download.py ../../../marcus-photos

Each photo goes to <folder>/<split>/<group>/<number>.jpg. Run it again to get what is missing.
"""
import csv
import http.client
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
STARTS = (b"\xff\xd8\xff", b"\x89PNG", b"GIF8")  # How a jpg, a png and a gif begin.


def place(row, folder):
    number, name = row["url"].split("/")[-2:]
    return Path(folder) / row["split"] / row["group"] / f"{number}.{name.split('.')[-1].lower()}"


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "student-photo-list/1.0"})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return answer.read()


def save(row, folder, get=get):
    """None when the photo is there, or what went wrong."""
    to = place(row, folder)
    if to.exists():
        return None
    try:
        photo = get(row["url"])
        if not photo.startswith(STARTS):
            return f"{row['url']}: not a photo"
        to.parent.mkdir(parents=True, exist_ok=True)
        # First under another name, so a stopped download never looks like a whole photo.
        part = to.with_suffix(".part")
        part.write_bytes(photo)
        part.replace(to)
    except (OSError, http.client.HTTPException) as e:
        return f"{row['url']}: {e!r}"
    return None


def main(folder):
    folder = Path(folder).resolve()
    if folder.is_relative_to(REPO):
        sys.exit("Choose a folder outside the repo. The photos must never be committed.")
    with open(HERE / "photos.csv", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    wrong = []
    with ThreadPoolExecutor(8) as pool:
        for i, problem in enumerate(pool.map(lambda row: save(row, folder), rows), 1):
            if problem:
                wrong.append(problem)
                print(problem)
            if i % 500 == 0:
                print(f"{i} of {len(rows)}", flush=True)
    print(f"{len(rows) - len(wrong)} of {len(rows)} photos are in {folder}")
    sys.exit(1 if wrong else 0)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
