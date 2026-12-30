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
| 2,282 sounds from FSD50K | Not in the repo. `training/sound/sounds.csv` lists them | The credit is in the list, for each sound. Collection: Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font and Xavier Serra | CC0 or CC BY 3.0, in the list for each sound. The collection itself is CC BY 4.0 | Freesound. The page is in the list, for each sound. Collection: https://doi.org/10.5281/zenodo.4060432. We downloaded from the copy at https://huggingface.co/datasets/Fhrozen/FSD50k | To train and test our own sound model |
| Our own sound model | `site/src/hearing/model/listener.onnx` and `listener.json` | Us. It reads what YAMNet, above, makes of a sound | Not decided yet | `training/sound/train.py` | Hears calls for help and rustling |

## The finder's licence

Checked on 22 December 2026 on Microsoft's own pages:

- The [README](https://github.com/microsoft/MegaDetector#readme) says each set of model weights has its own licence: MIT, Apache-2.0 or AGPL-3.0.
- The [model list](https://github.com/microsoft/MegaDetector/blob/main/docs/model_zoo.md) gives `MDV6-mit-yolov9-c` as MIT.
- The Zenodo page for the ONNX file also gives `MDV6-mit-yolov9-c` as MIT (checked on 23 December 2026).
- One thing doesn't match: the Zenodo page for the weights says CC BY 4.0 for the whole record. Both licences allow our use if we credit Microsoft, and we do.

To check that the model file is the right one, its SHA-256 is `c00ad2ae8213c1d108dfdb91269f9dbcf50590f70d902c1a29183829dac5d4e5`.

## YAMNet's licence

Checked on 23 December 2026: the [licence of the repository](https://github.com/tensorflow/models/blob/master/LICENSE) puts everything in `/research`, where YAMNet is, under Apache 2.0. The weights are on Google's own storage, linked from YAMNet's README there.

SHA-256 of the weights: `13c3308955bbfaef262f175ac9c40e47b134573a93984f009220dd7cc12a1744`. Of our file: `6cc89376560f04ba77b5511134b3c9a808c5387af9cd90efafa0e274c0693c4e`.

## The starting model for our animal model

[torchvision's README](https://github.com/pytorch/vision#pre-trained-model-license) says its ready-made models may have terms of their own, that come from the data they were trained on. This one was trained on ImageNet. The [ImageNet page on Hugging Face](https://huggingface.co/datasets/ILSVRC/imagenet-1k) copies ImageNet's terms, which allow the photos only for non-commercial research and education. We could not open ImageNet's own site on 24 December 2026 to compare. We found nothing that says if the terms also cover models trained on the photos.

Our own model also learned from the 5,467 photos in the table above. We found nothing in the challenge's rules that forbids ready-made models or public photos (checked on 26 December 2026, #1). The rules don't mention ImageNet's terms, so that question stays open.

SHA-256 of the file: `7ebf99e03e254b273379b23edca7ec0da9f48273b23a332b93c1c99d49e86e8f`.
