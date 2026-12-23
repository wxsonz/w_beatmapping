# 012 One kind of note for all games

Status: accepted
Date: 2026-12-24

## Context
The goal is all osu! modes, TJA, jubeat, maimai and SDVX in one editor (owner, 2026-12-24). Decision 011 left the note of the other games open.

## Choice
- One `t_note` for every game: kind, start, end, lane, switches as bits, hits, a shape as text (a maimai slide's way in simai, a jubeat tail), a path of points (osu! px, or 0..50 for lasers). What a game has of it is a table, `core/games/`: a game is added there, in a reader and writer, and in a painter.
- Selecting, moving, copying, undo and the panel know no game. They ask the table.
- A song has several charts, for different games too, on one timing. A chart is never turned into another game's: an empty one changes its game, else the other game gets its own.
- Tempos change on ticks, meters on bars. Notes keep their ticks.
- One history over all of the work: undo takes back the last thing done, whatever page it was on, and says in words what.
- Three kinds of stage: a lane on top; columns or a field at the left with the board beside it. On a field the pointer says where and the playhead says when.

## Not chosen
- A note type for each game: every tool would be written eight times.
- Converting a chart to another game: that is making a chart, not editing one.
