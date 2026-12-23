# 016 A TJA's branches: one way shown at a time

Status: accepted
Date: 2026-12-24

## Context
199 of the owner's 2,476 TJA files have branches: a stretch with a normal, an expert and a master way, chosen by how well one plays. Only the master way was read, so opening and writing such a file lost the others.

## Choice
- A chart has the notes of one way. The others wait in its `branches`; showing another way changes them over (`core/branches/`). So no tool, view or format had to learn what a way is.
- One way is shown in all branches at once: that is how a chart is played and tested.
- `W` or the details show another way; the lane and the board have a band where a branch is, with the way in words.
- A new branch is the section at the playhead, all three ways start with the notes there are.
- Every way is read with its own tempos and put where it sounds. Written, a branch is on whole bars.

## Costs
- Changing the way is a step that undo takes back, like any other change.
- `#LEVELHOLD` is left out, and said so. Other formats get the way that is shown, and say so.

## Tested
All 199 files there and back: 1,027 branches, 283,976 notes over all ways, one note lost in one file, 0.2 ms off at most, every speed the same.
