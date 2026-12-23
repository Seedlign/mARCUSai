# How the hiker is told

Every alert goes out in three ways, because some hikers can't see the screen and some can't hear the voice. The rules decide what is told (`docs/rules.md`). This page is about how it reaches the hiker.

| Way | What it gives | On this site |
|---|---|---|
| Voice | What it is, where, and how strong: "Wild pig behind. Close. Strong alert." | The device's own voice |
| Vibration | Long and repeated for strong, one short buzz for gentle, on the side it comes from | Real on an Android phone, without a side. Everywhere, you see it on the straps and next to the wrist screen |
| Screen | The same words, an arrow, and red for strong or amber for gentle | The wrist screen |

## Choices

| Question | Choice for now |
|---|---|
| Can a way be turned off? | Yes, but the last one that works stays on. `site/src/alerts/ways.ts` holds this, with tests |
| Which voice? | Only an English voice that is on the device. It works without internet, and no words go to a server |
| No such voice, or it breaks? | Voice goes off and the site says so. If nothing else is on, the screen comes back on |
| Why is "strong" said last? | Saying a whole alert takes about 6 seconds on our laptop. What it is matters most, so that comes first |
| Two alerts close together? | A strong one stops the voice and goes first. A gentle one waits until the voice is done |
| Someone uses a screen reader? | It reads the alert only when our voice doesn't, so two voices never talk at once. Turn off Voice to let the screen reader do it |
| Watching ends because something broke? | It says "Not watching. It gives no alerts", because someone who can't see the screen must know |
| Before the first click? | Browsers don't allow voice or vibration yet. A screen reader still reads the alert |

**Vibration alone tells less.** It says how strong and on which side, but not what it is. On a phone it can't tell the side either.

## Checks so far, 23 December 2026

- **The clip doesn't alarm itself.** We made five alerts with two Windows voices, including the words "Call for help", and gave them to the listener at three loudness levels. None of the 30 gave a call.
- **Keyboard:** every button can be reached, shows where you are, and works. Stop gives the place back to the button that started the video.
- **Not checked:** a real phone, a real screen reader, a voice playing near a live microphone, and a visually or hearing-impaired hiker (#9).
