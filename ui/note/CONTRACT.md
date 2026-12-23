# CONTRACT: ui/note/

## Job
Draw one note, the same everywhere.

## Publishes
- `note_draw(g, note, at, look)`, `NOTE_R`, `NOTE_BIG_R`, `t_note_look`

## Behaviours
- **B1** When a note is big, then its radius is 53/35 of a small one's, as in the drum game.
- **B2** When it is a roll or balloon, then it reaches from its start to its end, and a balloon shows its hits.
- **B3** When it is too small for a rim or a number, then it has none.
