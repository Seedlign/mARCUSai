---
title: "ADR-0001: Run both models in the browser"
status: "Accepted"
date: "2026-12-22"
authors: "Ric"
tags: ["architecture", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0001: Run both models in the browser

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

The website hosts a vision model and a sound model. Trails often have no signal, the input is live camera and microphone data, there is no hosting budget, and the next step is a phone.

## Decision

Both models run inside the visitor's browser with ONNX Runtime Web, using WebGPU and falling back to WebAssembly. The site is static files on GitHub Pages.

## Consequences

### Positive

- **POS-001**: Works without internet once loaded, which matches real trail use.
- **POS-002**: Video and sound never leave the device.
- **POS-003**: No server to pay for or keep running during judging.
- **POS-004**: The phone step can reuse the same site.

### Negative

- **NEG-001**: Models must be small, which limits accuracy.
- **NEG-002**: Speed depends on the visitor's device.
- **NEG-003**: The first visit downloads all model files.

## Alternatives Considered

### Server

- **ALT-001**: **Description**: Send frames and sound to a hosted model.
- **ALT-002**: **Rejection Reason**: Needs internet and money, and sends camera data away, which breaks the offline promise.

### Ric's laptop

- **ALT-003**: **Description**: Run the models locally on one computer.
- **ALT-004**: **Rejection Reason**: Judges could only open it while that laptop is on.

## Implementation Notes

- **IMP-001**: Measure load size and time per frame on a teammate's laptop and an Android phone in L2, before more is built on top.
- **IMP-002**: Check: load the site, turn off the internet, and run a clip.

## Note, 23 December 2026: how it works without internet (#16)

- A small worker (`site/src/offline/sw.js`) keeps the page on the device at the first visit. The big files (AI models and the monkey clip, about 79 MB) are kept when someone first uses them, or all at once with the button "Save for use without internet".
- With internet, the newest page opens. If the connection takes longer than 3 seconds, the kept one does.
- A page that is still open when a new version comes out keeps working, and asks the visitor to reload. The new page removes the old files, so an old page in another tab then needs the internet for what it had not loaded yet. A model that didn't change isn't downloaded again. If one did change, the site says what is missing instead of "Saved".
- It only keeps the site's own files. Video, sound and results from a visitor are never kept.
- The browser may still delete them when the device is full. Private windows forget them when they close.
- IMP-002 was checked on a laptop in Chrome with the server switched off: the page opened again, and the AI found the animal in the monkey clip. Not checked: a real phone, Safari and Firefox.

## Note, 24 December 2026: the namer adds 9 MB (#11)

- The big files are now about 88 MB, not 79 MB, because the site also has our own animal model.

## References

- **REF-001**: `docs/prd/PRD-marcus.md`
- **REF-002**: https://opensource.microsoft.com/blog/2024/02/29/onnx-runtime-web-unleashes-generative-ai-in-the-browser-using-webgpu/
