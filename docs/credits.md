# Credits and licences

Every photo set, clip, sound and model that comes from someone else. Add a row in the same pull request that adds the file.

| What | File | Made by | Licence | Source | Used for |
|---|---|---|---|---|---|
| MegaDetector V6, MIT YOLO variant (`MDV6-mit-yolov9-c`) | `site/src/vision/model/finder.onnx` | Microsoft AI for Good Lab | MIT, copy in `site/src/vision/model/LICENSE` | Weights: https://doi.org/10.5281/zenodo.15398270. ONNX file: https://zenodo.org/records/24915993, `camera_trap__detector__MDV6-mit-yolov9-c.zip`, uploaded by Microsoft AI for Good Lab | Finds people and animals. Not trained by us |
| YAMNet | `site/src/hearing/model/yamnet.onnx`, changed: we saved Google's weights as one ONNX file | Google | Apache 2.0, copy in `site/src/hearing/model/LICENSE` | Weights: https://storage.googleapis.com/audioset/yamnet.h5. Code: https://github.com/tensorflow/models/tree/master/research/audioset/yamnet | Hears sounds, and gives our own sound model something to learn from. Not trained by us |
| ONNX Runtime Web 1.31.1 | installed by `npm ci` | Microsoft | MIT | https://www.npmjs.com/package/onnxruntime-web | Runs models in the browser |
| Crab-eating macaque walking | `site/src/clips/macaque.webm`, unchanged. Part of one frame, cut out, is in the four `docs/screenshots/close-up-*.png` pictures | Bruce Cowan | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Crab_eating_macaque_walking.webm | Sample clip on the site. Never for training, and not a test clip |
| Walking along Rokuwatari Path, Osaka | One frame of it is in `docs/screenshots/hear-call-laptop.png` and `hear-call-phone.png`, and part of another in the four `maybe-person-*.png` pictures | Shironsilentpond | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Walking_along_Rokuwatari_Path_at_the_foot_of_Mt_Nijozan_Osaka_Japan_June2025.webm | Practice only. For the `hear-call` pictures we added a whistle we made ourselves. The clip itself is not in the repo |
| Pro dog walker, Tokyo | Not in the repo. The numbers in `docs/people.md`, and some in ADR-0003, come from it | Nesnad | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Pro_dog_walker_-_Tokyo_-_2024_Nov_1.webm | Practice only. It shows real people, so we never publish pictures of it |
| Whistle | Not in the repo. The table in `docs/listener.md` comes from it | Ruan123 | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Whistle.ogg | Practice only |
| Three screams: Scream-c, Scream-d and Scream-e | Not in the repo. The table in `docs/listener.md` comes from them | Raspberry Pi Foundation, Andy Oakley | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Scream-c.wav, https://commons.wikimedia.org/wiki/File:Scream-d.wav, https://commons.wikimedia.org/wiki/File:Scream-e.wav | Practice only |
| Laughing crowd | Not in the repo. The table in `docs/listener.md` comes from it | lonemonk on freesound.org | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:72844_lonemonk_approx-800-laughter-and-clapter-1.wav | Practice only |
| Thunder | Not in the repo. The table in `docs/listener.md` comes from it | Bidgee | CC BY 3.0 | https://commons.wikimedia.org/wiki/File:Thunder.ogg | Practice only |
| Thunder 01 | Not in the repo. The table in `docs/listener.md` comes from it | Amuzujoe | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Thunder_01.ogg | Practice only |
| Shaking leaves, and walking through leaves | Not in the repo. The table in `docs/listener.md` comes from them | Gravity Sound | CC BY 4.0 | <https://commons.wikimedia.org/wiki/File:Shaking_leaves_(Gravity_Sound).wav>, <https://commons.wikimedia.org/wiki/File:Walking_through_leaves_(Gravity_Sound).wav> | Practice only |
| MobileNetV2, trained on ImageNet (`mobilenet_v2-7ebf99e0.pth`) | Not in the repo. Our own animal model started from it | PyTorch, torchvision | Code: BSD 3-Clause. We found no separate licence for the weights, see below | https://download.pytorch.org/models/mobilenet_v2-7ebf99e0.pth | The starting point for our own animal model |
| 5,467 animal photos | Not in the repo. `training/photos/photos.csv` lists them | The credit is in the list, for each photo | CC0, CC BY or CC BY-SA, in the list for each photo | iNaturalist. The page is in the list, for each photo | To train and test our own animal model |
| Our own animal model | `site/src/vision/model/namer.onnx` and `namer.json` | Us, starting from the MobileNetV2 above | Not decided yet. See below for what it learned from | `training/namer/train.py` | Names the animal the finder found |

## The finder's licence

Checked on 22 December 2026 on Microsoft's own pages:

- The [README](https://github.com/microsoft/MegaDetector#readme) says each set of model weights has its own licence: MIT, Apache-2.0 or AGPL-3.0.
- The [model list](https://github.com/microsoft/MegaDetector/blob/main/docs/model_zoo.md) gives `MDV6-mit-yolov9-c` as MIT.
- The Zenodo page for the ONNX file also gives `MDV6-mit-yolov9-c` as MIT (checked on 23 December 2026).
- One thing doesn't match: the Zenodo page for the weights says CC BY 4.0 for the whole record. Both licences allow our use if we credit Microsoft, and we do.

To check that the model file is the right one, its SHA-256 is `c00ad2ae8213c1d108dfdb91269f9dbcf50590f70d902c1a29183829dac5d4e5`.

## The sound model's licence

Checked on 23 December 2026: the [licence of the repository](https://github.com/tensorflow/models/blob/master/LICENSE) puts everything in `/research`, where YAMNet is, under Apache 2.0. The weights are on Google's own storage, linked from YAMNet's README there.

SHA-256 of the weights: `13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744`. Of our file: `6cc89376560f04ba77b5511134b3c9a808c5387af9cd90efafa0e274c0693c4e`.

## The starting model for our animal model

[torchvision's README](https://github.com/pytorch/vision#pre-trained-model-license) says its ready-made models may have terms of their own, that come from the data they were trained on. This one was trained on ImageNet. The [ImageNet page on Hugging Face](https://huggingface.co/datasets/ILSVRC/imagenet-1k) copies ImageNet's terms, which allow the photos only for non-commercial research and education. We could not open ImageNet's own site on 24 December 2026 to compare. We found nothing that says if the terms also cover models trained on the photos.

Our own model also learned from the 5,467 photos in the table above. We found nothing in the challenge's rules that forbids ready-made models or public photos (checked on 26 December 2026, #1). The rules don't mention ImageNet's terms, so that question stays open.

SHA-256 of the file: `7ebf99e03e254b273379b23edca7ec0da9f48273b23a332b93c1c99d49e86e8f`.

## Candidate test clips

22 candidates for #5, all from Wikimedia Commons. Sources and licences were recorded on 29 December 2026; the source pages show the licence or public domain statement that allows us to use each clip. None comes from the iNaturalist training photos. A person still has to watch each whole clip before choosing it for the [test plan](test-plan/README.md). The video files stay out of the repo.

| What | File | Made by | Licence | Source | Used for |
|---|---|---|---|---|---|
| Bear: Black bear - trail camera | Not in the repo. Original is 64.2 s | Kameron Perensovich | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | https://commons.wikimedia.org/wiki/File:Black_bear_-_trail_camera.webm | Candidate for #5. Trail camera in a forest; view becomes obscured later. Never for training |
| Bear: Ursus americanus PO 3 | Not in the repo. Original is 17.5 s | Cephas | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Ursus_americanus_PO_3.ogv | Candidate for #5. Close view of a bear in grass. Never for training |
| Big cat: A walk with the Tigress | Not in the repo. Original is 17.7 s | Ismail Shariff | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:A_walk_with_the_Tigress.webm | Candidate for #5. Tiger walking in a forest, partly hidden behind a tree at first. Never for training |
| Big cat: 2023-02-17 ZOO LJUBLJANA Panthera tigris altaica SIBIRSKI TIGER | Not in the repo. Original is 12.6 s | NaIzletuSi ™ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:2023-02-17_ZOO_LJUBLJANA_Panthera_tigris_altaica_SIBIRSKI_TIGER.webm | Candidate for #5. Tigers behind a zoo fence. Never for training |
| Wild pig: Dziki | Not in the repo. Original is 59.1 s | Grzegorz Petka | Public domain, as marked on its source page | https://commons.wikimedia.org/wiki/File:Dziki.ogv | Candidate for #5. Wild boars in a forest. Never for training |
| Wild pig: Gevelsberg - Brinkstraße - Saugatter 01 (1) ies | Not in the repo. Original is 24 s | Frank Vincentz | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Gevelsberg_-_Brinkstra%C3%9Fe_-_Saugatter_01_(1)_ies.ogv> | Candidate for #5. Wild boars and piglets viewed from above. Never for training |
| Monkey: Macaca fascicularis fascicularis - Common long-tailed macaque | Not in the repo. Original is 35.4 s | Hectonichus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | https://commons.wikimedia.org/wiki/File:Macaca_fascicularis_fascicularis_-_Common_long-tailed_macaque.webm | Candidate for #5. Macaques close to camera in a forest. Never for training |
| Monkey: Crab-eating Macaque | Not in the repo. Original is 61.9 s | Lepidlizard | Public domain, as marked on its source page | https://commons.wikimedia.org/wiki/File:Crab-eating_Macaque.ogv | Candidate for #5. Macaques in Ubud Monkey Forest. Never for training |
| Wolf: Canis lupus PO 1 | Not in the repo. Original is 36.0 s | Cephas | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Canis_lupus_PO_1.ogv | Candidate for #5. Arctic wolves on rocks among trees. Never for training |
| Wolf: 2018-05-20 AT Wien 13 Hietzing, TIergarten Schönbrunn, Canis lupus arctos | Not in the repo. Original is 50.2 s | Paul Korecky | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | https://commons.wikimedia.org/wiki/File:2018-05-20_AT_Wien_13_Hietzing,_TIergarten_Sch%C3%B6nbrunn,_Canis_lupus_arctos.webm | Candidate for #5. Arctic wolf partly hidden by trunks. Never for training |
| Deer: 2022-05-13, Herd of Elk, Snoqualmie, Washington, video01 | Not in the repo. Original is 61.2 s | senapa | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:2022-05-13,_Herd_of_Elk,_Snoqualmie,_Washington,_video01.webm | Candidate for #5. Herd of elk at a distance. Never for training |
| Deer: Axisdeer-tobudobutsuen-2012 | Not in the repo. Original is 11.4 s | Nesnad | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Axisdeer-tobudobutsuen-2012.ogv | Candidate for #5. Deer eating in front of a fence. Never for training |
| Cattle: 2020-09-30 — Koeien, etend | Not in the repo. Original is 64.2 s | Eissink | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | https://commons.wikimedia.org/wiki/File:2020-09-30_%E2%80%94_Koeien,_etend.webm | Candidate for #5. Cows eating in a field. Never for training |
| Cattle: Calf suckling at a meadow near Vrachesh, Bulgaria | Not in the repo. Original is 55.0 s | Dimitǎr Boevski | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | https://commons.wikimedia.org/wiki/File:Calf_suckling_at_a_meadow_near_Vrachesh,_Bulgaria.webm | Candidate for #5. Cow and calf in a meadow. Never for training |
| Elephant: Elephant eating Yala Sri Lanka | Not in the repo. Original is 65.3 s | Adbar | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Elephant_eating_Yala_Sri_Lanka.ogv | Candidate for #5. Elephant close to camera, Yala NP. Never for training |
| Elephant: 2023-08-18 ZOO LJUBLJANA - Elephas maximus 2 | Not in the repo. Original is 41.5 s | NaIzletuSi ™ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:2023-08-18_ZOO_LJUBLJANA_-_Elephas_maximus_2.webm | Candidate for #5. Elephant walking away in a zoo enclosure. Never for training |
| Large lizard: Komodo dragons video 2 Part 2 | Not in the repo. Original is 10.1 s | Brocken Inaglory; derivative by Dhatfield | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Komodo_dragons_video_2_Part_2.ogv | Candidate for #5. Komodo dragon approaching camera. Same original recording as the other Komodo dragon clip. Never for training |
| Large lizard: Komodo dragons video 3 Part 1 | Not in the repo. Original is 35.0 s | Brocken Inaglory; derivative by Dhatfield | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | https://commons.wikimedia.org/wiki/File:Komodo_dragons_video_3_Part_1.ogv | Candidate for #5. Komodo dragon on dry ground. Same original recording as the other Komodo dragon clip. Never for training |
| Kangaroo (not in training): Kangaroos | Not in the repo. Original is 10.0 s | Isderion | [CC BY-SA 3.0 de](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en) | https://commons.wikimedia.org/wiki/File:Kangaroos.ogv | Candidate for #5. Animal the model wasn't trained on. Never for training |
| Tortoise (not in training): A red-footed tortoise drinking water on a bowl in a garden in northern Maracay, Venezuela | Not in the repo. Original is 38.5 s | Bobjgalindo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | https://commons.wikimedia.org/wiki/File:A_red-footed_tortoise_drinking_water_on_a_bowl_in_a_garden_in_northern_Maracay,_Venezuela.webm | Candidate for #5. Animal the model wasn't trained on. Never for training |
| Bird: 2021-12-17 LJUBLJANA Grudnovo nabrežje PASSERIFORMES Passer domesticus DOMAČI VRABEC | Not in the repo. Original is 20.3 s | NaIzletuSi ™ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:2021-12-17_LJUBLJANA_Grudnovo_nabre%C5%BEje_PASSERIFORMES_Passer_domesticus_DOMA%C4%8CI_VRABEC.webm | Candidate for #5. Sparrow at a bird feeder. Never for training |
| Bird: 2022-08-08 LJUBLJANA Krajinski park Tivoli PASSERIFORMES Passer domesticus DOMAČI VRABEC 2 | Not in the repo. Original is 16.2 s | NaIzletuSi ™ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | https://commons.wikimedia.org/wiki/File:2022-08-08_LJUBLJANA_Krajinski_park_Tivoli_PASSERIFORMES_Passer_domesticus_DOMA%C4%8CI_VRABEC_2.webm | Candidate for #5. Sparrow on rocks near water. Never for training |
