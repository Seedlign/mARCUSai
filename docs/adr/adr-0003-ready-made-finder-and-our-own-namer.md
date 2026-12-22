---
title: "ADR-0003: Ready-made finder and our own namer"
status: "Accepted"
date: "2026-12-22"
authors: "Ric"
tags: ["architecture", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0003: Ready-made finder and our own namer

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

Vision must find people and animals and name 10 animal groups. Open-licence animal photos are plentiful but have no boxes. Training runs on an RTX 3050 with 4 GB of memory, and there are 18 days in total.

## Decision

A credited ready-made model finds people and animals. A small image model that we train names the animal inside each box. If no single group scores high enough, the answer is "animal".

## Consequences

### Positive

- **POS-001**: Only labelled photos are needed, not drawn boxes.
- **POS-002**: A small naming model should fit the 4 GB card.
- **POS-003**: The "animal" fallback is natural and easy to explain to judges.
- **POS-004**: Each part can be tested and replaced separately.

### Negative

- **NEG-001**: Two models run for each animal, which is slower than one.
- **NEG-002**: If the finder misses an animal, our model never sees it.
- **NEG-003**: The finder is not our own work and must be credited clearly.

## Alternatives Considered

### One model does all

- **ALT-001**: **Description**: Train a single detector to find and name.
- **ALT-002**: **Rejection Reason**: Needs boxed photos and heavier training on a 4 GB card.

### Ready-made for both

- **ALT-003**: **Description**: Use MegaDetector with SpeciesNet.
- **ALT-004**: **Rejection Reason**: The team would not have trained a vision model.

## Implementation Notes

- **IMP-001**: Confirm the finder's licence from its own licence file before using it.
- **IMP-002**: Split photos by observation, so near-identical photos never sit in both training and testing.
- **IMP-003**: Check: correct names, wrong names, and how often it says "animal" for animals it never trained on.

## References

- **REF-001**: `docs/prd/PRD-marcus.md`
- **REF-002**: https://microsoft.github.io/MegaDetector/
- **REF-003**: https://github.com/google/cameratrapai
