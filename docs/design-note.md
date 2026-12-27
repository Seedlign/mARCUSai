# marcus: design note

> **Draft for #22. It describes the finished version.** `[…]` marks a number we don't have yet, and nothing here may be filled in by guessing. Not built yet: our sound model (#13) and the trials (#21). Take this box out when they are done.

**The problem.** A hiker can't see what is behind them. A deaf hiker may not hear a call for help, and a blind hiker can't look around for an animal. marcus is a design for a backpack clip that looks behind the hiker, listens all around, and tells them by voice, vibration and screen. There is no real clip yet. On our website, real trail video and sound go through the AI, and a 3D hiker shows what the clip would do.

## From input to decision

```mermaid
%%{init: {"flowchart": {"rankSpacing": 30, "nodeSpacing": 25}}}%%
flowchart LR
  subgraph Sense
    F["Camera, then<br>the finder: animal<br>or person?"] --> N["Our namer:<br>which animal?"]
    F --> P["Clothing colours:<br>new or familiar?"]
    H["Microphones, then<br>our sound model:<br>call or rustle?"]
  end
  subgraph Decide
    R[Written rules]
  end
  subgraph Act
    A["Voice,<br>vibration,<br>screen"]
  end
  N --> R
  P --> R
  H --> R
  R --> A
```

**Sense.** A ready-made model, Microsoft's MegaDetector, finds people and animals. [We trained the model that names the animal](models.md). On test photos of animals it learned about, 97% of the names it gave were right (370 of 381). When it isn't sure it says just "animal", and the finder misses some, so 54% of the photos of our ten groups got the right name (370 of 691). For sound we use Google's ready-made YAMNet, and trained the last part ourselves. No video or sound leaves the device.

**Decide.** The AI only says what is there, and how sure it is. [Plain written rules](rules.md) decide what to do, so we can explain and test every alert. A near animal is strong and a far one gentle. A bird gives nothing. Someone new gives one gentle notice. A scream, shout or whistle is strong, and gentle when the AI is unsure. After rustling leaves, a weak guess from the camera counts too: a gentle "Something nearby".

**Act.** One alert at a time, in three ways, meant to work without sight and without hearing.

## Why a fixed rule is not enough

A loudness alarm hears that something is loud, not what it is. In our first practice, with nine recordings, it called a laughing crowd and one of two thunderstorms a call for help. YAMNet alone stayed quiet for them, but it was unsure of short screams that the alarm caught. A motion alarm sees the whole picture move with every step. In the trials, both went through the same rules, on the same clips, as our AI:

| | Our AI | Loudness and motion alarms |
|---|---|---|
| Right decision | […] of […] | […] of […] |
| False alarms | […] | […] |
| Seconds from the thing starting to the alert | […] | […] |

## A mistake, and what we changed

On a practice clip of an empty forest path, the finder was sure for one look that a rock was an animal: a false alert. Now it takes two looks in a row. That stopped it in that clip, and costs about 0.2 seconds on a laptop.

## What it can't do

Darkness, rain, fog and thick plants hide things from it. It guesses how near something is from its size in the picture. It knows people by their clothes, never their faces, so a stranger dressed like a friend is taken for that friend. It hears sounds, not words, so a calm "help me" gives no alert, and it can miss a whistle. **Quiet never means safe.** marcus is an extra aid, not a safety device.
