# The marcus website

- **Real videos:** a ready-made model finds people and animals in a clip or your webcam, and the 3D scene shows them behind the hiker. It runs in the browser, and no video is sent anywhere. Nothing buzzes yet, because the alert rules (#3) aren't connected.
- **Scripted situations:** show how the clip should behave. No AI is used.
- **Near or far** is judged by how much of the picture something fills, not by real distance. The cut-off is in `src/vision/place.ts`.

- **Open it:** `npm ci`, then `npm run dev`. Opening the built `index.html` with a double-click no longer works, because the AI model is a separate file. Situations and wording are in `src/events.ts`.
- **On an Android phone:** run `npm run dev` and open the "Network" address on the same Wi-Fi. Chrome should vibrate on a warning after you tap a situation. The webcam only works on the live site, because phones need https.
- **Fixed moment for slides:** add `?event=boar&at=4&view=rear` to the address.

Built with TypeScript, Three.js, Vite, ONNX Runtime Web and the Atkinson Hyperlegible font. Models and clips are credited in `docs/credits.md`. Code written by Claude; credit this in the process log.
