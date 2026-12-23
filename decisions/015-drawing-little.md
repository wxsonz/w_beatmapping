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
- Zooming with 5,040 drum notes, measured later: the browser's copies are what costs, most of all with a graphics card. So the notes of a line are put on a sheet px by px and only that is copied; it looks the same. With a card a frame went from 22 ms to 13, 95% of them under 16.7; the other games take 4 to 12. Without one it went from 23 to 19, 26 for one in twenty. Firefox takes 9, 14 at worst. With 1,050 notes all of it is under 13.
