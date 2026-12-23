# 005 One editor for several rhythm games

Status: accepted as the aim; how charts are stored is not decided
Date: 2026-12-23

## Context
The owner wants one outside tool for editing rhythm game charts in their own way of working: osu! (all four modes) and TJA first, IIDX probably soon.

## Choice
Timing, sections, the canvas and playback know no game. What differs per game (its notes, the real view, its files) comes on top of them. Nothing for it is built until step 3, when notes exist.

## Why
The timing step already fits every one of them. The notes do not fit one another: taiko, mania and IIDX have lanes, osu! and catch have places on a field. That is a choice for the owner to make with a sketch in front of them, not a guess to build in now.
