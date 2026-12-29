# marcus: design note

> **Draft for #22. It describes the finished version.** `[…]` marks a number we don't have yet, and nothing here may be filled in by guessing. Not done yet: the trials (#21). Take this box out when they are done.

**The problem.** A hiker can't see what is behind them. A deaf hiker may not hear a call for help, and a blind hiker can't look around for an animal. marcus is a design for a backpack clip that looks behind the hiker, listens all around, and tells them by voice, vibration and screen. There is no real clip yet. On our website, real trail video and sound go through the AI, and a 3D hiker shows what the clip would do.

## From input to decision

```mermaid
flowchart LR
  subgraph Sense
    N["Camera: which animal? Finder, then our namer"]
    P["Camera: someone new? Finder, then clothing colours"]
    H["Microphones: call or rustle? YAMNet, then our part"]
  end
  subgraph Decide
    R[Written rules]
  end
  subgraph Act
    A["Voice, vibration, screen"]
  end
  N --> R
  P --> R
  H --> R
  R --> A
```

**Sense.** Microsoft's ready-made MegaDetector finds people and animals. [We trained a small model](models.md), MobileNetV2, further to name ten kinds of animal. On test photos of kinds it learned, 97% of its names were right (370 of 381). It gave a wrong name to 32 of 194 animals of kinds it never learned. If unsure, it says "animal", and the finder misses some, so 54% of all photos of the ten kinds got the right name (370 of 691). For sound we trained our own last part on Google's YAMNet. It was sure of 102 of 137 test screams and shouts (46 with trail noise), YAMNet alone of 42. It took 16 of 486 other sounds for a call, YAMNet 6. No video or sound leaves the device.

**Decide.** The AI only says what is there, and how sure it is. [Plain written rules](rules.md) decide what to do, so we can explain and test every alert. A near animal is strong and a far one gentle. A bird gives nothing. Someone new gives one gentle notice, then is familiar. A scream, shout or whistle is strong, or gentle if the AI is unsure. After rustling leaves, a weak animal guess counts too: a gentle "Something nearby".

**Act.** One alert at a time, in three ways, meant to work without sight or hearing. A laptop only shows the vibration.

## Why a fixed rule is not enough

A loudness alarm hears that something is loud, not what it is. On nine practice recordings, it took a laughing crowd and one of two thunderstorms for a call. Our AI stayed quiet, but missed two of three short screams that the alarm caught. A motion alarm sees the whole picture move with every step. In the trials, both used the same rules and clips as our AI:

| | Our AI | Loudness and motion alarms |
|---|---|---|
| Right decision | […] of […] | […] of […] |
| False alarms | […] | […] |
| Seconds from the thing starting to the alert | […] | […] |

## A mistake, and what we changed

On a practice clip of an empty path, the finder took a rock for an animal in one look: a false alert. Now an animal must be there in two looks in a row. That stopped it there, and costs 0.2 to 0.5 seconds on a laptop.

## What it can't do

Darkness, rain, fog and thick plants hide things. It guesses distance from size in the picture. It knows people by their clothes, never their faces, so a stranger dressed like a friend passes for them. It hears no words, so a calm "help me" gives no alert. It can miss whistles, and most screams in trail noise. **Quiet never means safe.** marcus is an extra aid, not a safety device.
