# marcus: design note

> **Draft for #22.** `[…]` marks a number we don't have yet. They come from the trials (#21). Nothing here may be filled in by guessing.

**The problem.** A hiker can't see what is behind them. A hiker who is deaf may not hear a call for help, and one who is blind can't look around for an animal. marcus is a clip on the back of a backpack. It looks and listens behind the hiker, and tells them by voice, vibration and screen. This version is a website: real trail video and sound go through the AI, and a 3D hiker shows what the clip would do.

## From input to decision

```mermaid
flowchart LR
  subgraph Sense
    C[Rear camera] --> F[Finder: where is an animal or a person?]
    F --> N[Our namer: which of 10 animals? Or just animal]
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

**Sense.** A ready-made model finds people and animals. We trained the model that names the animal, and the last part of the one that listens. Everything runs in the browser, so no video or sound leaves the device.

**Decide.** The AI only says what is there, and how sure it is. Plain written rules decide what to do, so we can explain and test every alert. A near animal is strong and a far one gentle. A bird or a familiar person is nothing. A call for help is strong even when nobody is in view.

**Act.** One alert at a time, in three ways, so it works without sight and without hearing.

## Why a fixed rule is not enough

A loudness alarm can't tell a scream from thunder or laughter. A motion alarm sees the whole picture move with every step. We ran both through the same rules, on the same clips, as our AI:

| | Our AI | Loudness and motion alarms |
|---|---|---|
| Right decision | […] of […] | […] of […] |
| False alarms | […] | […] |
| Time to respond | […] | […] |

## A mistake, and what we changed

On an empty forest path, the finder called rocks "animal", with scores of only 0.23 to 0.35. So a weak guess gives no alert by itself. It needs a second clue, such as rustling, and even then the hiker only gets a gentle "Something nearby".

## What it can't do

Darkness, rain, fog and thick plants hide things from it. One camera can only guess how near something is, from its size in the picture. Two people dressed alike can be mixed up. **Quiet never means safe.** marcus is an extra aid, not a safety device.
