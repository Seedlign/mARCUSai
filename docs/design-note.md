# marcus: design note

> **Draft for #22. It describes the finished version.** `[…]` marks a number we don't have yet, and nothing here may be filled in by guessing. Not built yet: our animal model (#11), our sound model (#13), the voice (#16) and the trials (#21). Take this box out when they are done.

**The problem.** A hiker can't see what is behind them. A hiker who is deaf may not hear a call for help, and one who is blind can't look around for an animal. marcus is a design for a clip on the back of a backpack. It looks behind the hiker, listens all around, and tells them by voice, vibration and screen. There is no real clip yet. We built a website: real trail video and sound go through the AI, and a 3D hiker shows what the clip would do.

## From input to decision

```mermaid
flowchart LR
  subgraph Sense
    C[Rear camera] --> F[Finder: where is an animal or a person?]
    F --> N[Our namer: which of 10 kinds of animal? Or just animal]
    F --> P[Clothing colours: new or familiar?]
    M[Microphones] --> H[Our sound model: call, rustle or other?]
  end
  subgraph Decide
    R[Written rules]
  end
  subgraph Act
    A[Voice, vibration, screen]
  end
  N --> R
  P --> R
  H --> R
  R --> A
```

**Sense.** A ready-made model, Microsoft's MegaDetector, finds people and animals. We trained the model that names the animal. For sound we use Google's ready-made YAMNet, and trained the last part ourselves. Everything runs in the browser, so no video or sound leaves the device.

**Decide.** The AI only says what is there, and how sure it is. [Plain written rules](rules.md) decide what to do, so we can explain and test every alert. A near animal is strong and a far one gentle. A bird gives nothing. Someone new gives one gentle notice, and then they are familiar. A scream, shout or whistle is strong even when nobody is in view, and gentle when the AI is unsure. After rustling leaves, the camera looks harder: a weak guess that is normally ignored gives a gentle "Something nearby".

**Act.** One alert at a time, in three ways, meant to work without sight and without hearing. On a laptop, the 3D scene shows the vibration.

## Why a fixed rule is not enough

A loudness alarm hears that something is loud, not what it is, so thunder and laughter would set it off too. A motion alarm sees the whole picture move with every step. We ran both through the same rules, on the same clips, as our AI:

| | Our AI | Loudness and motion alarms |
|---|---|---|
| Right decision | […] of […] | […] of […] |
| False alarms | […] | […] |
| Seconds from the thing starting to the alert | […] | […] |

## A mistake, and what we changed

On a practice clip of an empty forest path, the finder was sure for one look that a rock was an animal. The hiker would have got a false alert. Now an animal must be there in two looks in a row. That stopped it in that clip, and costs about 0.2 seconds on a laptop.

## What it can't do

Darkness, rain, fog and thick plants hide things from it. One camera can only guess how near something is, from its size in the picture. It knows people by the colours of their clothes, never their faces, so a stranger dressed like a friend is taken for that friend. It hears kinds of sound, not words, so a calm "help me" gives no alert, and it can miss a whistle. **Quiet never means safe.** marcus is an extra aid, not a safety device.
