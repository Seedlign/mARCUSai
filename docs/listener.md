# The listener's file format

How the site hears, and what it expects from our own sound model (#13), so that can be added without changing code (#15).

**Status:** proposed by Romeo-04 on 23 December 2026. acmrsu still has to agree.

## What happens now

Every 0.4 seconds the site takes the last 0.975 seconds of sound and gives it to YAMNet, Google's ready-made sound model. YAMNet gives two things:

- **Scores** for 521 kinds of sound, such as "Screaming" and "Rustling leaves".
- **A summary**: 1024 numbers that describe the sound. Our own model learns from these.

Until our own model is there, YAMNet's scores stand in. Shout, yell, scream and whistle count as a call for help, unless laughter, birds or thunder are more likely. The lists are in `site/src/hearing/sounds.ts`.

**YAMNet hears kinds of sound, not words.** Someone who calmly says "help me" is just speech, and gives no alert.

## Two files

Put both in `site/src/hearing/model/`. Then the site uses them instead of YAMNet's scores.

- `listener.onnx`: the model.
- `listener.json`: its settings. The numbers here are examples:

```json
{ "sounds": ["distress", "rustle", "other"], "possibleFrom": 0.3 }
```

| Setting | Meaning |
|---|---|
| `sounds` | All three names, in the order of the model's scores |
| `possibleFrom` | Below this score it says nothing. At most 0.5, because from 0.5 the rules believe it. Choose it on sounds kept for this, never on test sounds |

- **In:** one summary, shape `[1, 1024]`, 32-bit numbers.
- **Out:** one score for each sound, shape `[1, 3]`. Scores are 0 or more and add up to 1, so keep the softmax inside the model.

If something doesn't fit, the browser console says what is wrong, and the site says that it only looks.

## Making the summaries for training

This uses the same file as the site, so training and the site match:

```python
import numpy as np, onnxruntime

yamnet = onnxruntime.InferenceSession("site/src/hearing/model/yamnet.onnx")

def summaries(sound):
    """sound: one channel, 16000 samples a second, from -1 to 1."""
    sound = np.pad(np.asarray(sound, np.float32), (0, max(0, 15600 - len(sound))))
    starts = range(0, len(sound) - 15600 + 1, 6400)  # every 0.4 seconds
    return np.stack([yamnet.run(["summary"], {"sound": sound[s:s + 15600]})[0] for s in starts])
```

With two channels, use their average. The site compares the two only to find the side.

## Left and right

- The clip looks backwards, so the left channel of a recording is on the hiker's right.
- A recording that holds the same channel twice, or an empty one, counts as one channel and gives no side.

## Checks so far

- **Same answers as Google's model:** on our practice sounds the scores differ by 0.0005 at most, and the summary by 0.0023. `training/sound/yamnet_to_onnx.py` makes the file.
- **Speed:** about 28 ms for each listen on a laptop, next to the looking. An Android phone is not measured yet.
- **Not checked:** real screams, shouts, whistles, laughter, thunder and leaves. We only had a made-up whistle and a computer voice.
