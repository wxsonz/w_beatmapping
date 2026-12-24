# CONTRACT: core/notes/

## Job
Keep a chart's notes in order and out of each other, whatever the game.

## Publishes
- `notes_put(notes, more, game)`, `notes_near(notes, place)`, `notes_between(notes, from, to, longest)`, `notes_longest(notes)`, `notes_from(notes, tick)`, `notes_move(notes, by, room)`, `notes_snap(tick, step, last)`, `notes_step(tick, step, by)`, `notes_hits(notes, game)`, `notes_say(note, game)`, `NOTES_SNAPS`
- `notes_flip(notes, game, keys)`, `notes_shift(notes, by, { game, keys })`
- `notes_reuse(notes, parts) -> { notes, filled }`

## Uses
- `core/games/`: which notes get in each other's way

## Behaviours
- **B1** When notes are put, then those in their way are gone and the rest stays in order. A note may start exactly where a long one ends; on another lane it is in nobody's way.
- **B2** When a place is snapped, then it is a whole number of steps, not before bar 1 and not after `last`.
- **B3** When a note is looked for, then it is the nearest that starts within reach, else the long one around the place; with a lane, only on that lane.
- **B4** When it is heard, then a roll is 4 hits a beat, a balloon the hits that pop it, a slider one at each end of each slide.
- **B5** When a stretch is asked for, then the answer has every note that touches it, in a time that does not grow with the chart.
- **B7** When notes are flipped twice, then they are as they were, whatever the game; shifted, the maimai ring goes round, and nothing leaves its lanes.
- **B8** When a part of the song is written and another with its letter is empty, then `notes_reuse` copies it there, from the nearest; what has notes is left alone, and nothing reaches out of its part.
- **B6** When notes are moved, then they stay together and inside the song and the lanes.
