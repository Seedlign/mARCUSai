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

## Test clips and sounds

The files we play in the trials of the [test plan](test-plan/README.md), for #5 and #6. All come from Wikimedia Commons. We checked each licence on its page on 1 January 2027.

- None of these files is in the repo. We never train on them, and we don't try them on our AI before the trials.
- We changed every file. We kept only the seconds in the table, made large pictures smaller, and saved clips as MP4 and sounds as WAV. The changed files keep the licence of the original.
- `scream-1` is from the recording of the film sound called the Wilhelm scream. We use only its first three screams. The fourth one is also in our sound model's training sounds (Freesound 219453 and 208034), so we left it out.
- Some clips, such as `person-1` and `group-1`, show real people. We never publish pictures of them.

| What | Our file, and the part of the original | Made by | Licence | Source | Used in |
|---|---|---|---|---|---|
| Grizzly bear (Ursus arctos horribilis) in Woodland Park Zoo | `bear-near.mp4`, 0 to 13.4 s | rnjacobs | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:Grizzly_bear_(Ursus_arctos_horribilis)_in_Woodland_Park_Zoo.webm> | Trials 1, 67 |
| Grizzly bear (Ursus arctos horribilis) in Yellowstone National Park | `bear-far.mp4`, 0 to 8.5 s | kennejima | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:Grizzly_bear_(Ursus_arctos_horribilis)_in_Yellowstone_National_Park.webm> | Trial 2 |
| A walk with the Tigress | `big-cat-near.mp4`, 1.6 to 17.6 s | Ismail Shariff | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | <https://commons.wikimedia.org/wiki/File:A_walk_with_the_Tigress.webm> | Trial 3 |
| Marvelous sighting of tigers in the afternoon safari at Pilibhit tiger reserve | `big-cat-far.mp4`, 0 to 27.8 s | Pixel009 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | <https://commons.wikimedia.org/wiki/File:Marvelous_sighting_of_tigers_in_the_afternoon_safari_at_Pilibhit_tiger_reserve.webm> | Trial 4 |
| Grazing Warthog | `wild-pig-near.mp4`, 0 to 17.8 s | Farai Gandiya | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Grazing_Warthog.webm> | Trial 5 |
| Wild boar, Dordogne (1) | `wild-pig-far.mp4`, 37.2 to 46.0 s | Cjp24 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Wild_boar,_Dordogne_(1).webm> | Trial 6 |
| Temple monkey sitting on a wall | `monkey-near.mp4`, 1.1 to 31.0 s | Cherubino | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Temple_monkey_sitting_on_a_wall.ogv> | Trial 7 |
| Gelada (Theropithecus gelada) | `monkey-far.mp4`, 0 to 14 s | Jenn | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:Gelada_(Theropithecus_gelada).webm> | Trial 8 |
| Dog walking in the Mission in San Francisco | `wolf-or-dog-near.mp4`, 4.6 to 10.0 s | Sage Ross | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Dog_walking_in_the_Mission_in_San_Francisco.ogv> | Trial 9 |
| Vicart - loups | `wolf-or-dog-far.mp4`, 10.5 to 27.5 s | Damien-VICART | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | <https://commons.wikimedia.org/wiki/File:Vicart_-_loups.webm> | Trial 10 |
| Deer arrives at the backyard | `deer-near.mp4`, 0 to 15.4 s | Fowler&fowler | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Deer_arrives_at_the_backyard.webm> | Trial 11 |
| Roe deer in Birmenstorf | `deer-far.mp4`, 2 to 31.9 s | Scarabinol | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Roe_deer_in_Birmenstorf.webm> | Trial 12 |
| Tegelberg cows | `cattle-near.mp4`, 1.1 to 13.5 s | Dmitry Djouce | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:Tegelberg_cows.webm> | Trial 13 |
| MAH01470 cow video | `cattle-far.mp4`, 10.6 to 22.4 s | Chris Sampson | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:MAH01470_cow_video.webm> | Trial 14 |
| Pinnawala-Elephant-Orphanage-05 | `elephant-near.mp4`, 6.1 to 36.0 s | Cherubino | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Pinnawala-Elephant-Orphanage-05.webm> | Trial 15 |
| Sri Lankan Elephants in Hurulu Eco Park 01 | `elephant-far.mp4`, 0 to 26.5 s | Cherubino | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Sri_Lankan_Elephants_in_Hurulu_Eco_Park_01.webm> | Trial 16 |
| Water monitor (Varanus salvator) | `large-lizard-near.mp4`, 0 to 29.7 s | Eric Gropp | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | <https://commons.wikimedia.org/wiki/File:Water_monitor_(Varanus_salvator).webm> | Trial 17 |
| Lace monitor, Sydney, 2023 | `large-lizard-far.mp4`, 14 to 27.6 s | Geoffrey Barker | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Lace_monitor,_Sydney,_2023.webm> | Trial 18 |
| Giraffes (Giraffa camelopardalis) in zoo | `other-animal-1.mp4`, 1 to 30.9 s | The Nature Box | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Giraffes_(Giraffa_camelopardalis)_in_zoo.webm> | Trial 19 |
| Spotted Hyena (Crocuta crocuta) female ... | `other-animal-2.mp4`, 0 to 14.4 s | Bernard DUPONT | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | <https://commons.wikimedia.org/wiki/File:Spotted_Hyena_(Crocuta_crocuta)_female_....webm> | Trial 20 |
| Moe's Canyon v1 | `person-1.mp4`, 116 to 145.9 s | Liamd967 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Moe%27s_Canyon_v1.webm> | Trials 21, 68 |
| Headquarters and Headquarters Squadron Hike, Marine Corps Air Station Iwakuni, Japan, 2026 (1001752) | `group-1.mp4`, 2.4 to 28.0 s | U.S. Navy AFN-IJ by Lance Cpl. Andrew Knight | Public domain, as marked on its source page | <https://commons.wikimedia.org/wiki/File:Headquarters_and_Headquarters_Squadron_Hike,_Marine_Corps_Air_Station_Iwakuni,_Japan,_2026_(1001752).webm> | Trial 30 |
| Trail walking at dusk | `trail-1.mp4`, 1.6 to 31.5 s | Andrew Keith | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Trail_walking_at_dusk.webm> | Trials 31, 35, 39, 43, 45, 55, 65 |
| VOXScrm Man eaten by alligator; screams (Wilhelm CS USC) | `scream-1.wav`, 10.3 to 26.3 s | Sheb Wooley | [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | <https://commons.wikimedia.org/wiki/File:VOXScrm_Man_eaten_by_alligator;_screams_(Wilhelm_CS_USC).wav> | Trials 31, 67 |
| Walk in a winter forest | `trail-2.mp4`, 0 to 12.6 s | LKorhonen | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Walk_in_a_winter_forest.mpg> | Trials 32, 36, 40, 44, 46, 56, 66 |
| Walking trail in Coloane, Macau | `trail-3.mp4`, 3 to 32.9 s | JaydenChao | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | <https://commons.wikimedia.org/wiki/File:Walking_trail_in_Coloane,_Macau.webm> | Trials 33, 37, 41, 47 |
| Singapore - Singapore Botanic Gardens - Rain Forest Trail - 2022-12-21 | `trail-4.mp4`, 0 to 29.9 s | Sjenghai | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Singapore_-_Singapore_Botanic_Gardens_-_Rain_Forest_Trail_-_2022-12-21.webm> | Trials 34, 38, 42, 48 |
| Goal Shout | `shout-2.wav`, 0.5 to 14.4 s | Frogfriend99 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Goal_Shout.ogg> | Trial 37 |
| Shrillwhistle | `whistle-1.wav`, 1.3 to 17.4 s | XXU-A | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Shrillwhistle.ogg> | Trial 41 |
| WWS Policewhistle | `whistle-2.wav`, 0.9 to 6.8 s | Work With Sounds / Konrad Gutkowski | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | <https://commons.wikimedia.org/wiki/File:WWS_Policewhistle.ogg> | Trial 42 |
| Happy male red junglefowl and walking | `bird-1.mp4`, 1.1 to 22.9 s | NikkyPA1 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Happy_male_red_junglefowl_and_walking.ogv> | Trial 49 |
| Wild Turkey Red Hill Valley 1 | `bird-2.mp4`, 0 to 22.9 s | Michael hunter | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Wild_Turkey_Red_Hill_Valley_1.webm> | Trial 50 |
| Ηχογράφηση (2) | `laughing-1.wav`, 1.6 to 21.0 s | Vivliothikonomia | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:%CE%97%CF%87%CE%BF%CE%B3%CF%81%CE%AC%CF%86%CE%B7%CF%83%CE%B7_(2).ogg> | Trials 51, 68 |
| Very close thunder cracks | `thunder-1.wav`, 2.4 to 31.4 s | Delorean76 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Very_close_thunder_cracks.flac> | Trial 53 |
| Thunder Claps | `thunder-2.wav`, 2.2 to 32.1 s | Jonathan Hunt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Thunder_Claps.ogg> | Trial 54 |
| Walkingongravel | `steps-1.wav`, 0.9 to 11.9 s | Secretlondon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | <https://commons.wikimedia.org/wiki/File:Walkingongravel.ogg> | Trial 57 |
| Walking on small wooden bridge (Gravity Sound) | `steps-2.wav`, 0.4 to 22.0 s | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | <https://commons.wikimedia.org/wiki/File:Walking_on_small_wooden_bridge_(Gravity_Sound).wav> | Trial 58 |
| Walking on grass (Gravity Sound) | `steps-3.wav`, 0 to 29.9 s | Gravity Sound | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | <https://commons.wikimedia.org/wiki/File:Walking_on_grass_(Gravity_Sound).wav> | Trial 59 |
| Wind in sparren in het Vijlenerbos - SoundCloud - luc de bruijn | `wind-1.wav`, 42.1 to 72.0 s | luc de bruijn | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | <https://commons.wikimedia.org/wiki/File:Wind_in_sparren_in_het_Vijlenerbos_-_SoundCloud_-_luc_de_bruijn.ogg> | Trial 60 |
| Bourne woods rain 2020-05-10 0757 | `rain-1.wav`, 0.5 to 30.4 s | Robert EA Harvey | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Bourne_woods_rain_2020-05-10_0757.mp3> | Trial 61 |
| 363120 fractalstudios water-trickle | `stream-1.wav`, 0.7 to 30.6 s | FractalStudios | [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | <https://commons.wikimedia.org/wiki/File:363120_fractalstudios_water-trickle.wav> | Trial 62 |
| Sus scrofa-wild boars-Bulgaria VP8 | `hidden-1.mp4`, 0 to 10.0 s | Нели Иванова - Сдружение за дива природа БАЛКАНИ | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Sus_scrofa-wild_boars-Bulgaria_VP8.webm> | Trial 63 |
| Macaca fascicularis, Windsor Natural Park, Singapore | `hidden-2.mp4`, 1 to 14.8 s | Spasimir Pilev | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | <https://commons.wikimedia.org/wiki/File:Macaca_fascicularis,_Windsor_Natural_Park,_Singapore.webm> | Trial 64 |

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
