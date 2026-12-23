# CONTRACT: ui/note/

## Job
Draw one note, the same everywhere.

## Publishes
- `note_draw(g, note, at, look)`, `note_colour(chart, note)`, `NOTE_COLOURS`, `NOTE_R`, `NOTE_BIG_R`, `t_note_look`
- `note_stamps_create(look, pixel_ratio) -> { put(g, note, at), end(g) }`: draws many like `note_draw`: a small one as a copy, the smallest all at once in `end`

## Behaviours
- **B4** When two notes of a game are told apart by their colour, then a drum's ka also has a ring: colour is never all there is.
- **B1** When a note is big, then its radius is 53/35 of a small one's, as in the drum game.
- **B2** When it is a roll or balloon, then it reaches from its start to its end, and a balloon shows its hits.
- **B3** When it is too small for a rim or a number, then it has none.
