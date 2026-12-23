# The listener's file format

How the site hears, and what it expects from our own sound model (#13), so that can be added without changing code (#15).

**Status:** proposed by Romeo-04 on 23 December 2026. acmrsu still has to agree.

## What happens now

Every 0.4 seconds the site takes the last 0.975 seconds of sound and gives it to YAMNet, Google's ready-made sound model. YAMNet gives two things:

- **Scores** for 521 kinds of sound, such as "Screaming" and "Rustling leaves".
- **A summary**: 1024 numbers that describe the sound. Our own model learns from these.

Until our own model is there, YAMNet's scores stand in. Each kind of call is compared with the sounds it is mixed up with:

| Call | Mixed up with |
|---|---|
| Shout, yell, scream | Laughter, thunder |
| Whistle | Birds |

If the other sound is more likely, it gives no alert. Only when the call itself scores 0.8 or more does it stay a "possible" call. The lists are in `site/src/hearing/sounds.ts`.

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
- **A live microphone gives no side yet.** Nobody has checked which side a device's microphones are on.
- Some browsers can't give the microphone the way the site needs it. Firefox is one we expect this from. The site then says that it only looks.

## Checks so far

- **Same answers as Google's model:** on our practice sounds the scores differ by 0.0005 at most, and the summary by 0.0023. `training/sound/yamnet_to_onnx.py` makes the file.
- **Speed:** about 28 ms for each listen on a laptop, next to the looking. An Android phone is not measured yet.
- **Whistles made on a computer are weak.** We made 11 (steady, two tones, trilled), each with and without some noise. Only 2 of the 22 sounds gave a strong call and 2 a possible one. YAMNet called most of the others beeps or alarms. A real whistle does much better, see below.
- **Not checked:** real shouts, screams longer than a second, and a real microphone on a trail.

### Real sounds, 23 December 2026

Nine free recordings from Wikimedia Commons, listed in `docs/credits.md`. They are for practice only: never test clips, and not used for training. We ran them once through the trial runner in Chrome on a laptop. This is a first look, not a test result.

| Recording | Our AI, for now YAMNet | Simple loudness alarm |
|---|---|---|
| A whistle | Strong call after 1.2 s | Strong call |
| The same whistle, with footsteps in leaves on top | Strong call after 1.2 s | Strong call |
| 3 screams, each shorter than a second | One "possible call", two nothing | Strong call for all 3 |
| A laughing crowd | Nothing | Strong call, wrong |
| 2 thunderstorms | Nothing | Strong call for 1, wrong |
| Shaking leaves | Nothing. Rustling alone never gives an alert, see the scores below | Nothing |
| Walking through leaves | Nothing | Nothing |

We also gave each recording to the sound model at three loudness levels and with footsteps mixed in, outside the browser. The whistle stayed a strong call, and laughter and thunder stayed quiet.

**The screams needed a fairer try.** A trial ends with its clip, so the AI listened to each scream only once, after 0.4 seconds. We gave them to the sound model again with 5 seconds of quiet after them, and with five different starts, because it listens every 0.4 seconds. The best score was 0.52 in one of the 15 tries, just enough for a strong call. In the other 14 it was between 0.07 and 0.39.

What our own model (#13) should learn from this:

- **Leaves.** YAMNet's "rustling" scores for real leaves were 0.16 at most. Below 0.25 the site doesn't count it, and the rules need 0.5 to look harder. It hears crackling or crumpling instead. A lower limit is no answer: thunder already scored up to 0.49, and the hiker's own steps sound like leaves too.
- **Screams.** YAMNet was rarely sure of these: 1 strong call and 9 possible ones in 15 tries. They were short sound effects, so they say little about a real person. It needs longer, real ones, that start at any moment of a listen.
- **Whistles.** One recording is not enough. It needs more kinds of whistle.
