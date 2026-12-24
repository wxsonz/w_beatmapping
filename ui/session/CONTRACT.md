# CONTRACT: ui/session/

## Job
Own the song being worked on and all the work on it: details, timing, sections, charts.

## Publishes
- `session_create(changed) -> t_session_owner`: `now()`, `open(song, work?)`, `grab()`, `undo()`, `redo()`, `set_timing(change)`, `set_meta(change)`, `toggle_cut(bar)`, `move_cut(i, bar)`, `set_cuts(cuts)`, `cut_every(bars)`, `name_cut(bar, role)`, `add_charts(charts)`, `pick_chart(at)`, `drop_chart()`, `set_chart(change, what?)`, `set_notes(notes, what?)`
- `session_work(title)`: nothing done yet; `session_chart(id, game)`: an empty chart

## Uses
- `core/timing/`, `core/sections/`, `core/games/`

## Behaviours
- **B1** When a song is opened, then nothing stays of the one before, and nothing can be taken back.
- **B2** When part of the timing is set, then the other part stays, and `changed` runs once.
- **B3** When a value is not a number, then the timing stays, and `changed` still runs (the field shows the old value again).
- **B4** When nobody said how to cut the song, then `cutting.is_said` is false. Cut into equal lengths, it is so also after its timing changes; cuts made by hand stay on their bars, and those past the end come back when the timing makes room again.
- **B5** When something is undone, then all of the work is as before it, whatever it was; redo brings it back until something else changes. `can_undo` and `can_redo` say in words what it would be.
- **B6** When the same thing is changed again before the next `grab()`, then it is one change. A set that changes no note is none.
- **B8** When a section was named by hand, then the name stays with the bar it starts at, also when it is cut anew; a cut that is moved takes it along.
- **B7** When another chart is looked at, then that is nothing to take back.
