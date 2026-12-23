# 015 Drawing little: a kept picture, and counting instead of timing

Status: accepted
Date: 2026-12-24

## Context
With 5,000 notes on the board the drum games drew 18 frames a second while playing (measured without a graphics card): every frame drew every note again to move one line.

## Choice
- The board keeps its picture. Playhead, pointer and the note a press would write are drawn over a copy of it; it is drawn anew only when something in it is another (`ui/board/board_kept.ts`).
- Small drum notes are copied from one drawn once, on whole px.
- Now: 60 frames a second in every game with 5,000 notes, 2 to 6 ms of work a frame; pointing 1 ms. Scrolling up or down moves the kept picture and draws only what comes into sight: 12 ms at most. Zooming, and scrolling sideways, draw all that is in sight: zooming takes 4 to 10 ms a frame with 1,050 notes, 13 at worst, and 8 to 28 with 5,000, without a graphics card. Of the 9,943 difficulties in the owner's library 99% have at most 1,047 notes, and one has more than 5,000.
- The tests count drawing calls and frames, they do not time them: a busy computer must not fail them. They also hold the page under 330 KB and every page at no frames while nothing changes.

## Costs
One more picture of the board in memory, about 8 MB on a large screen.
- With a graphics card (measured later, zooming with 5,040 notes): copies are what costs there, so notes under 4 px are one shape for each colour and line. The drum's games went from 22 to 16 ms a frame, 25 at worst; the others take 4 to 13. With 1,050 notes 3 to 6 ms, 12 at worst. Without a card the drum's take 25 ms instead of 23. Firefox takes 10 ms, 14 at worst.
