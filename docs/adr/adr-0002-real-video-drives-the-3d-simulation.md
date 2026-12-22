---
title: "ADR-0002: Real video drives the 3D simulation"
status: "Accepted"
date: "2026-12-22"
authors: "Ric"
tags: ["architecture", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0002: Real video drives the 3D simulation

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

The first deliverable is a simulation that shows the actual use case. A model trained on real photos is unlikely to recognise low-poly 3D animals, and recognising them would not show that it works on a trail.

## Decision

Real trail clips or a webcam feed the models. The 3D hiker and clip then act out the result.

## Consequences

### Positive

- **POS-001**: The AI is tested on real footage.
- **POS-002**: The 3D scene still explains who is warned, and how.
- **POS-003**: The same clips can be replayed for fair, repeatable trials.

### Negative

- **NEG-001**: Needs clips the team is allowed to use, for every animal group.
- **NEG-002**: The 3D scene only illustrates the result. It is not evidence, and the site must say so.

## Alternatives Considered

### AI watches the 3D world

- **ALT-001**: **Description**: Feed rendered frames of the 3D scene to the model.
- **ALT-002**: **Rejection Reason**: Needs training on 3D images and proves little about real trails.

### Real video only

- **ALT-003**: **Description**: Show clips with alerts on top, without 3D.
- **ALT-004**: **Rejection Reason**: Loses the clear story of the hiker and the clip.

## Implementation Notes

- **IMP-001**: Clips come from free-licence sources and hiker contacts, with source, licence and permission recorded for each.
- **IMP-002**: Test clips must never be used for training.

## References

- **REF-001**: `docs/prd/PRD-marcus.md`
