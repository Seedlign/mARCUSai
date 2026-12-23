# The marcus website

- **Real videos:** a ready-made model finds people and animals in a clip or your webcam, and the 3D scene shows them behind the hiker. Another one listens for calls for help and rustling. Both run in the browser, and no video or sound is sent anywhere. Written rules (`docs/rules.md`) then decide what the hiker gets. Someone new gives one gentle notice, and then it stays quiet for them. It goes by the colours of their clothes, never by faces, and forgets everyone when the video stops.
- **Animal names:** the site is ready for our own model that names animals (#11), but the model isn't there yet, so every animal is just "animal". `docs/namer.md` says how to add it.
- **Sounds:** until our own sound model is trained (#13), the ready-made names of YAMNet stand in. `docs/listener.md` explains it, and says how to add ours.
- **Scripted situations:** show how the clip should behave. No AI is used.
- **Near or far** is judged by how much of the picture something fills, not by real distance. The cut-off is in `src/vision/place.ts`.

- **Open it:** `npm ci`, then `npm run dev`. Opening the built `index.html` with a double-click no longer works, because the AI model is a separate file. Situations and wording are in `src/events.ts`.
- **On an Android phone:** run `npm run dev` and open the "Network" address on the same Wi-Fi. Chrome should vibrate on a warning after you tap a situation. The webcam and microphone only work on the live site, because phones need https.
- **Trial runner:** `trials.html` runs a folder of test clips through our AI and the simple alarms, and saves a table. `docs/trials.md` explains it.
- **Fixed moment for slides:** add `?event=boar&at=4&view=rear` to the address.

Built with TypeScript, Three.js, Vite, ONNX Runtime Web and the Atkinson Hyperlegible font. Models and clips are credited in `docs/credits.md`. Code written by Claude; credit this in the process log.
