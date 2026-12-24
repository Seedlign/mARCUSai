"""Makes photos.csv: which animal photos our namer learns from, with the source, licence and credit of each.

    python make_list.py

It asks iNaturalist for about 100 pages of facts, one a second as they ask for. It downloads no photos: that is
download.py. A new run gives other photos, so don't run it again after the training started.
"""
import csv
import hashlib
import html
import json
import re
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
COLUMNS = ["group", "kind", "animal", "split", "sighting", "day", "licence", "credit", "source", "url"]
OPEN = ("cc0", "cc-by", "cc-by-sa")
# Someone who took hundreds of photos of one herd would make the model learn that herd.
PER_PERSON = 4

# iNaturalist's number for each kind of animal, and how many photos we want of it.
# The names of the groups are the ones in docs/namer.md.
WILD, ANY = "research", "research,casual"  # Pets and farm animals are always "casual" there.
GROUPS = {
    "bear": {"brown bear": (41641, 200, WILD), "bears of Asia": ("41647,41655,41651", 50, WILD), "all bears": (41636, 250, WILD)},
    "big cat": {
        "tiger, leopard, jaguar": ("41967,41963,41970", 230, WILD), "lion": (41964, 100, WILD),
        "puma": (42007, 150, WILD), "cheetah": (41954, 50, WILD),
    },
    "wild pig": {"pigs": (42118, 500, WILD)},
    "monkey": {"monkeys of Africa and Asia": (43443, 300, WILD), "monkeys of the Americas": (554251, 200, WILD)},
    "wolf or dog": {"wolf": (42048, 130, WILD), "dog": (47144, 220, ANY), "coyote, jackal and others": (42044, 150, WILD)},
    "deer": {"deer": (42158, 500, WILD)},
    "cattle": {"water buffalo": (42242, 60, ANY), "bison, buffalo and others": (846321, 220, WILD), "cow": (74113, 220, ANY)},
    "elephant": {"elephant of Asia": (43697, 80, WILD), "all elephants": (43692, 420, WILD)},
    "large lizard": {"monitor lizards": (39393, 300, WILD), "iguanas": (35341, 200, WILD)},
    "bird": {"birds on the ground, such as junglefowl": (573, 250, WILD), "all birds": (3, 250, WILD)},
    "other animal": {
        "horse and zebra": (43328, 70, WILD), "rabbit": (43095, 70, WILD), "squirrel": (45933, 70, WILD),
        "raccoon": (41660, 70, WILD), "goat": (42348, 70, WILD), "sheep": (42387, 70, WILD),
        # So that a cat is not called a big cat.
        "house cat": (118552, 70, ANY), "lynx, ocelot and other small cats": ("41973,41986,41945", 70, WILD),
    },
}
# The model never sees these. It should say "animal".
HELD_BACK = {
    "kangaroo": (42864, 50, WILD), "tortoise": (40019, 50, WILD), "sloth, armadillo, anteater": (848322, 50, WILD),
    "porcupine": (44167, 40, WILD), "rhino": (43341, 50, WILD), "tapir": (43351, 40, WILD),
    "hedgehog": (43011, 50, WILD), "badger, otter, weasel": (41770, 50, WILD),
}


def ask(**question):
    """One page of observations, in a random order."""
    time.sleep(1.1)
    address = "https://api.inaturalist.org/v1/observations?" + urllib.parse.urlencode(question)
    request = urllib.request.Request(address, headers={"User-Agent": "student-photo-list/1.0"})
    with urllib.request.urlopen(request, timeout=60) as answer:
        return json.load(answer)["results"]


def usable(o):
    """The photo we take from an observation, or None. One is enough: the others look nearly the same."""
    if not o["observed_on"] or any(a["controlled_value_id"] == 19 for a in o["annotations"]):  # 19 is "dead"
        return None
    for p in o["photos"]:
        size = p.get("original_dimensions") or {}
        if (p["license_code"] in OPEN and "inaturalist-open-data" in p["url"] and not p.get("hidden")
                and max(size.get("width", 0), size.get("height", 0)) >= 500 and credit(o, p)):
            return p
    return None


def credit(o, photo):
    """Who to name. None when the name is really an email, a web address or a long number, such as a phone or account."""
    text = photo["attribution"]
    if photo["license_code"] == "cc0":  # iNaturalist gives no name for these.
        text = f"{o['user'].get('name') or o['user']['login']}, no rights reserved (CC0)"
    text = " ".join(html.unescape(text).split())
    return None if re.search(r"\S@\S|https?:|www\.|\w\.(com|org|net)\b|\d[\d ()-]{6,}\d", text) else text


def choose(observations, wanted):
    """The first ones that are usable, with only a few from each photographer."""
    chosen, people = {}, Counter()
    for o in observations:
        photo = usable(o)
        if len(chosen) < wanted and photo and photo["id"] not in chosen and people[o["user"]["id"]] < PER_PERSON:
            people[o["user"]["id"]] += 1
            chosen[photo["id"]] = o
    return list(chosen.values())


def sightings(observations):
    """A number for each observation. The same number means that it may be the same animal at the same moment."""
    number = list(range(len(observations)))

    def first(i):
        while number[i] != i:
            i = number[i]
        return i

    for i, a in enumerate(observations):
        for j in range(i):
            if alike(a, observations[j]):
                number[first(i)] = first(j)
    return [first(i) for i in range(len(observations))]


def alike(a, b):
    if a["user"]["id"] == b["user"]["id"]:
        return True
    if a["observed_on"] != b["observed_on"] or a["taxon"]["name"].split()[:2] != b["taxon"]["name"].split()[:2]:
        return False
    if not a["location"] or not b["location"]:
        return True
    # iNaturalist moves rare animals by up to 0.2 degrees, to protect them.
    return all(abs(float(x) - float(y)) <= 0.5 for x, y in zip(a["location"].split(","), b["location"].split(",")))


def split(where, groups):
    """train to learn from, choose to pick settings such as sureFrom, test for the final numbers.

    A sighting stays whole, also when it has photos in more than one group. With a held-back animal in it, all of it is test.
    """
    sizes = Counter(groups)
    inside = {s: Counter() for s in where}
    for s, group in zip(where, groups):
        inside[s][group] += 1

    def order(s):
        # Looks random, but is the same every time.
        return "held back" not in inside[s], hashlib.sha256(str(s).encode()).hexdigest()

    def fits(s, p):
        return all(got[p, g] + n <= 0.15 * sizes[g] for g, n in inside[s].items())

    got, part = Counter(), {}
    for s in sorted(inside, key=order):
        part[s] = "test" if "held back" in inside[s] else next((p for p in ("test", "choose") if fits(s, p)), "train")
        for g, n in inside[s].items():
            got[part[s], g] += n
    return [part[s] for s in where]


def find(kinds, taken, avoid=()):
    """The chosen observations of one group, each with its kind. No photo that is taken, and nobody we avoid."""
    found = []
    for kind, (number, wanted, quality) in kinds.items():
        pages, chosen = [], []
        # 22 and 24 mean "shows the animal itself", so no tracks, droppings or bones.
        for page in range(1, 9):
            new = ask(taxon_id=number, quality_grade=quality, photo_license=",".join(OPEN), term_id=22, term_value_id=24,
                      order_by="random", per_page=200, page=page)
            pages += [o for o in new if o["user"]["id"] not in avoid and (p := usable(o)) and p["id"] not in taken]
            chosen = choose(pages, wanted)
            if len(chosen) == wanted or len(new) < 200:
                break
        taken.update(usable(o)["id"] for o in chosen)
        found += [(kind, o) for o in chosen]
        print(f"  {kind}: {len(chosen)} of {wanted}", flush=True)
    return found


def main():
    found, taken = [], set()
    for group, kinds in GROUPS.items():
        print(group, flush=True)
        found += [(group, kind, o) for kind, o in find(kinds, taken)]
    print("held back", flush=True)
    # From other photographers. Someone's rhino and elephant may be from the same trip.
    people = {o["user"]["id"] for _, _, o in found}
    found += [("held back", kind, o) for kind, o in find(HELD_BACK, taken, people)]
    where = sightings([o for _, _, o in found])
    rows = []
    for (group, kind, o), s, part in zip(found, where, split(where, [group for group, _, _ in found])):
        photo = usable(o)
        rows.append(dict(zip(COLUMNS, [
            group, kind, o["taxon"]["name"], part, s + 1, o["observed_on"], photo["license_code"], credit(o, photo),
            f"https://www.inaturalist.org/observations/{o['id']}", photo["url"].replace("/square.", "/medium."),
        ])))
    with open(HERE / "photos.csv", "w", encoding="utf-8", newline="") as f:
        table = csv.DictWriter(f, COLUMNS, lineterminator="\n")
        table.writeheader()
        table.writerows(rows)
    print(len(rows), "photos in photos.csv")


if __name__ == "__main__":
    main()
