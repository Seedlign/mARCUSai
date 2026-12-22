---
title: "ADR-0004: Remember people by clothing, for one hike only"
status: "Accepted"
date: "2026-12-22"
authors: "Ric"
tags: ["architecture", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0004: Remember people by clothing, for one hike only

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

The clip should stay quiet for fellow hikers and notice someone new. People on a trail have not agreed to be identified, and their faces are often hidden.

## Decision

Compare clothing and backpack colours. Everyone new gets one gentle notice, then counts as familiar. The memory stays on the device and is erased when the hike ends or the page closes.

## Consequences

### Positive

- **POS-001**: No face data is used or stored.
- **POS-002**: No setup before the hike.
- **POS-003**: Works from a distance and when faces are hidden.

### Negative

- **NEG-001**: People dressed alike can be mixed up.
- **NEG-002**: Someone who changes jackets looks new.
- **NEG-003**: A stranger who keeps following becomes familiar after one notice.

## Alternatives Considered

### Faces

- **ALT-001**: **Description**: Recognise people by face.
- **ALT-002**: **Rejection Reason**: Collects sensitive data from people who did not agree, and faces are often hidden.

### Count people only

- **ALT-003**: **Description**: Compare the number of people with the group size.
- **ALT-004**: **Rejection Reason**: Cannot tell who is new.

### Scan friends at the start

- **ALT-005**: **Description**: Each friend steps in front of the camera first.
- **ALT-006**: **Rejection Reason**: Clearer consent, but the team preferred no setup.

## Implementation Notes

- **IMP-001**: Never save crops or clothing data to disk.
- **IMP-002**: Check: a clip where one person leaves and returns, and a second person joins.

## References

- **REF-001**: `docs/prd/PRD-marcus.md`
