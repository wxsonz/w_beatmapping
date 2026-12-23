# CONTRACT: core/notes/

## Job
Keep a taiko chart's notes in order and out of each other.

## Publishes
- `notes_put(notes, one)`, `notes_near(notes, tick, reach)`, `notes_snap(tick, step, last)`, `notes_step(tick, step, by)`, `notes_hits(notes)`, `NOTES_SNAPS`

## Behaviours
- **B1** When a note is put, then those in the same place, in it or around it are gone, and the rest stays in order. A note may start exactly where a roll ends.
- **B2** When a place is snapped, then it is a whole number of steps, not before bar 1 and not after `last`.
- **B3** When a note is looked for, then it is the nearest that starts within reach, else the roll or balloon around the place.
- **B4** When it is heard, then a roll is 4 hits a beat and a balloon the hits that pop it, evenly.
