# 011 Tools in the hand, and the first notes

Status: accepted
Date: 2026-12-24

## Context
Cutting confused the owner: the key "cut" cut at the playhead, a click cut only on a thin ribbon, and the pointer looked the same all the time. Next is the page for notes, with its own tools on top, and the keys back and next have to be understood as turning the page.

## Choice
- A tool is picked up: its key stays down and the pointer is the same picture (`cursors/*.svg`). It works everywhere on the page, and shows what a click would do before it is done, on both pictures.
- Back and next are at either end of the foot, large, lit, and name the page they lead to. A new page comes in from that side. They are rectangles, as everything here.
- Play moves to the foot: playback is at the bottom on every page.
- The lane shows as much as the drum game's own play screen (1920 px wide, a beat 250, the judge mark at 413), so that what is written looks as it will play.
- The board of the sections page is the canvas, with zoom: widths go in to one sample a px, heights only a little, or a row would not fit the window.
- A note is on a whole number of ticks from bar 1, 20160 a beat: every fraction the `.tkc` format allows (up to 1/192) that charts use is exact, and notes stay on their beats when the timing changes.
- `t_note` is for one lane. osu! and catch need a place on a field, mania a column: those get their own fields when they are built, not guessed now. Until then "next" is closed for them, and says why.

## Not yet
Saving. The browser asks before the page is left with notes on it.
