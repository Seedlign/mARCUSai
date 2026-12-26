---
title: "ADR-0003: Ready-made finder and our own namer"
status: "Accepted"
date: "2026-12-22"
authors: "Ric"
tags: ["architecture", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0003: Ready-made finder and our own namer

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

Vision must find people and animals and name 10 animal groups. Open-licence animal photos are plentiful but have no boxes. Training runs on an RTX 3050 with 4 GB of memory, and there are 18 days in total.

## Decision

A credited ready-made model finds people and animals. A small image model that we train names the animal inside each box. If no single group scores high enough, the answer is "animal".

## Consequences

### Positive

- **POS-001**: Only labelled photos are needed, not drawn boxes.
- **POS-002**: A small naming model should fit the 4 GB card.
- **POS-003**: The "animal" fallback is natural and easy to explain to judges.
- **POS-004**: Each part can be tested and replaced separately.

### Negative

- **NEG-001**: Two models run for each animal, which is slower than one.
- **NEG-002**: If the finder misses an animal, our model never sees it.
- **NEG-003**: The finder is not our own work and must be credited clearly.

## Alternatives Considered

### One model does all

- **ALT-001**: **Description**: Train a single detector to find and name.
- **ALT-002**: **Rejection Reason**: Needs boxed photos and heavier training on a 4 GB card.

### Ready-made for both

- **ALT-003**: **Description**: Use MegaDetector with SpeciesNet.
- **ALT-004**: **Rejection Reason**: The team would not have trained a vision model.

## Implementation Notes

- **IMP-001**: Confirm the finder's licence from its own licence file before using it.
- **IMP-002**: Split photos by observation, so near-identical photos never sit in both training and testing.
- **IMP-003**: Check: correct names, wrong names, and how often it says "animal" for animals it never trained on.

## Notes

- **22 Dec 2026, finder chosen (#7):** `MDV6-mit-yolov9-c`, a small MegaDetector V6 under the MIT licence. Licence checks are in `docs/credits.md`. The smaller `MDV6-yolov10-c` is AGPL-3.0, so it was left out.
- **Speed on one laptop (Intel graphics, Chrome):** about 7 looks a second alone, and about 5 on the site beside the 3D scene. Without WebGPU it needs about 2.6 seconds for one look. Android phone: not measured yet.
- **Seen while trying it:** on an empty forest path it called rocks "animal" with scores of 0.23 to 0.35, so the site shows anything under 0.5 as "maybe". The rules (#3) should treat weak scores with care too.
- **22 Dec 2026, how the namer plugs in (#12):** two files, described in `docs/namer.md`. The site averages the last 5 looks at the same animal before it gives a name, because one odd look could give a wrong one. If the namer is missing or broken, every animal is "animal".
- **24 Dec 2026, our namer is trained (#11):** on a laptop without a graphics card for AI, in about 50 minutes, so it did not need the RTX 3050. The results are in `docs/namer.md`, and the whole story in `docs/models.md`.
- **25 Dec 2026, no more "maybe person" (#7):** the finder also gave things a weak person score, so the site showed "Maybe person" on them. It now leaves out a person under 0.5. No alert changes, because the rules never used those guesses. A real person it is unsure about gets no box either. Weak animals stay "maybe", because they count when something rustles.
- **25 Dec 2026, it looks again at someone new up close (#7):** a teammate's cat was shown as a person. The finder does that with some animals close to the camera. The mistake often goes away when it sees the same spot at another size. So when someone new is near, the site looks at that spot again, drawn so that it fills half of the finder's picture, and believes an animal there. If there is none, it looks once more with the spot at a quarter, and that decides: a person, an animal or nothing. A person is then followed and not checked again. An animal or nothing is checked again at its next turn. The site checks one spot in each picture, so an alert doesn't wait for a whole crowd. They take turns, the closest first. Until the first turn, someone counts as a person, and after that as what was there last. That old answer is not a new look, so one mistake alone gives no alert. The box of something else that was already there, such as a dog in front of its owner, doesn't count.
- **What we measured, practice only:** we took 148 views where the finder had called an animal a person. Now 87 show an animal, 37 show "maybe animal", 18 show no box there and 6 still show a person. A "maybe" gives no alert by itself. Of 440 close views of real people, 433 stay a person at once. The other 7 lose their box for the moment, and 2 of them show "maybe animal" instead. We also made 240 walks up to animals: photos that fill more and more of the picture, 20 looks each. In Chrome, 82 looks of the first 160 walks called a near animal a person, and now 5 do. In the other 80, with house cats, it went from 27 to 3. It kept all 209 people it had found in the park clip. Through the alert rules, "New person behind" came for an animal in 2 of the 240 walks instead of 12. The strong animal alert came in 234 instead of 233, and never in a later picture than before. All photos are in `training/photos/photos.csv`, and none is from its `test` part: 45 for the 148 views, 189 for the walks and 5 with people in them (photos 197879892, 543807922, 591104420, 711354576 and 754004319). The other 404 views of people are from the park clip in `docs/credits.md`.
- **What it costs:** while it looks again, one picture takes 2 or 3 looks instead of 1. Our laptop then handled about 2 pictures a second instead of 3 or 4. With other heavy programs running, it was 0.5 to 0.7 pictures a second instead of 1.5. When several people or animals are close, they take turns, so the alert for an animal can wait one more picture for each of them.
- **Further away it doesn't look again:** the mistake is rare there. In 1,018 whole practice photos, the finder called 4 animals a person that were smaller than a third of the picture. In the walks it never did.
- **Not tried:** a cat on video and a phone. Two animals up close at once were only tried in a made-up picture of two monkeys, in four versions. It never said "New person". It said "Animal behind" on one, showed only "maybe animal" on two and nothing on the last.
- **Too slow to look again:** a device that needs more than a second for one look doesn't do it, such as one without WebGPU (about 2.6 seconds). One picture can need three looks, and an animal must be in two pictures at most 5 seconds apart, so the alert would come too late. If a device only gets slow later, what it found counts for three more looks. After that the first look decides again, so nobody stays hidden. The trial runner looks again on every device, because its clip waits for the answer. More training would not help against these mistakes, because the finder is ready-made and our namer only sees what the finder calls an animal.

## References

- **REF-001**: `docs/prd/PRD-marcus.md`
- **REF-002**: https://microsoft.github.io/MegaDetector/
- **REF-003**: https://github.com/google/cameratrapai
