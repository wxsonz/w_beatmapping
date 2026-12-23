# 010 The sections page is about bars: a strip, and a board

Status: accepted
Date: 2026-12-24

## Context
On the sections page the owner wants the bar numbers to matter more than the waveform, each section to be seen on its own, a question that leads to the automatic cut, and the sections to come down and be arranged. The same board is to be on the next page, smaller.

## Choice
- The track shrinks to a strip: large bar numbers, the ribbon, a small waveform. Under it is the board (`ui/board/`), a canvas that fills any size.
- A song nobody cut is one section, and the board asks: auto sectionize, or 8 bars each. A cut by hand on the ribbon is an answer too. Undo leads back to the question.
- Three arrangements, from the owner's plan: one long line, a row a section with bars as wide in all of them, a box a section with a bar a line. Rows first: 8 bars in a row is how the owner works.
- Sections fall out of the ribbon in the dot's light, on the rim only, so that they can be read on the way. They stay upright rectangles.

## Also
- A detector that cannot run is an answer (null), not an error nobody hears: the numbers once stayed at zero for ever, because a file was renamed under a running server. The server now serves any file the build makes. When a search fails, the dot draws a dizzy face.
