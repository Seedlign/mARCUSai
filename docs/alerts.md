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
| Which voice? | Only an English voice that the browser says is on the device. It works without internet, and no words go to a server |
| No such voice, or it breaks? | It tries once more. Then Voice goes off, the site says so, and what was not said is given to a screen reader. If nothing else is on, the screen comes back on. Turning Voice on, or starting another video or story, tries again |
| Why is "strong" said last? | Saying a whole alert takes about 6 seconds on our laptop. What it is matters most, so that comes first |
| Two alerts close together? | A strong one goes first, and what it cut off is said again later, after the ones that nobody heard yet. A gentle one waits. A gentle one is too old to say after 10 seconds and a strong one after 15, but "Camera not working" stays true. Newer news about the same thing replaces the old, and "Bear behind" replaces "Animal behind", because it is probably the same animal. `site/src/alerts/voice.ts` and `line.ts` hold this, with tests |
| Someone uses a screen reader? | It reads the alert only when our voice doesn't, also with Screen off, so no alert comes twice. It still reads the small line about the video, so the two can overlap. Turn off Voice to let the screen reader do it all |
| Watching ends because something broke? | It says "Not watching. It gives no alerts", because someone who can't see the screen must know |
| Before the first click? | Browsers don't allow voice or vibration yet. A screen reader still reads the alert |

**Vibration alone tells less.** It says how strong and on which side, but not what it is. On a phone it can't tell the side either.

## Checks so far, 23 December 2026

- **The clip doesn't alarm itself.** We made five alerts with two Windows voices, including the words "Call for help", and gave them to the listener at three loudness levels. None of the 30 gave a call. With our own sound model we did it again on 29 December, and again none did.
- **Keyboard:** every button can be reached, shows where you are, and works. Stop gives the place back to the button that started the video.
- **Not checked:** a real phone, a real screen reader, a voice playing near a live microphone, a visually or hearing-impaired hiker (#9), and whether Android tells correctly which voices are on the device.
