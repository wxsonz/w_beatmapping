# CONTRACT: ui/session/

## Job
Own the song being worked on with its timing, the game its chart is for its sections and its notes.

## Publishes
- `session_create(changed) -> t_session_owner`: `now()`, `open(song)`, `set_timing({ offset?, bpm? })`, `set_game(game)`, `toggle_cut(bar)`, `grab_cut()`, `move_cut(i, bar)`, `set_cuts(cuts)`, `cut_every(bars)`, `undo_cut()`, `grab_notes()`, `set_notes(notes)`, `undo_notes()`

## Uses
- `core/timing/`: `timing_clean()`; `core/sections/`

## Behaviours
- **B1** When a song is opened, then its timing starts at offset 0 and 120 BPM: nothing stays of the song before but the game.
- **B2** When part of the timing is set, then the other part stays, and `changed` runs once.
- **B3** When a value is not a number, then the timing stays, and `changed` still runs (the field shows the old value again).
- **B4** When nobody said how to cut the song, then it is one section and `is_cut` is false. Cut into equal lengths, it is so also after its timing changes; cuts made by hand stay on their bars, and those past the end come back when the timing makes room again.
- **B5** When a change to the cuts is undone, then the cuts are as before it, back to the song not cut at all. A cut dragged over many bars is one change. Opening a song forgets them.
- **B6** When notes are set, then `undo_notes()` brings back those before; all sets after one `grab_notes()` are one change, a set that changes nothing is none. Notes stay on their beats when the timing changes. Opening a song forgets them.
