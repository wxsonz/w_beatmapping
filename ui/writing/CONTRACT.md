# CONTRACT: ui/writing/

## Job
Run the notes page: the pen on both pictures, the panel, and the keyboard.

## Publishes
- `writing_create(parts) -> t_writing`: `pen`, `show()`, `show_panel()`, `set_pen(change)`, `point(spot)`, `press(spot, is_right)`, `walk(by)`, `snap(by)`, `head_says()`, `keys()`, `key_up(code)`, `lend(is_held)`

## Uses
- `ui/pen/`, `ui/session/`, `ui/player/`, `ui/stage/`, `ui/board/`, `ui/panel/`, `ui/pen_bar/`, `core/branches/`, `core/notes/`, `core/games/`, `core/timing/`

## Behaviours
- **B20** When patterns are used again, then every empty section gets the notes of the nearest written one with its letter, as one change; what has notes stays.
- **B1** When another game's chart is worked on, then a tool of that game is in the hand and its keys are the keyboard's.
- **B2** When notes are written, moved, picked or deleted by the keyboard, then it is said in words what happened and where.
- **B3** When a key that writes is pressed (`core/games/`), then a note is at the playhead, on the grid, also while the song plays; the tool in the hand stays. At rest keys held together are one chord, and when all are up the playhead goes one step on.
- **B5** When a TJA has branches, then W shows their next way and says which.
- **B4** When notes sound at one time, then the drum plays them once.
- **B6** When the playhead walks while such a key is held, then the note is a long one that ends there.
- **B7** When Backspace is pressed with nothing selected, then the playhead goes one step back and what is there goes.
- **B8** When `lend(true)` is called, then the tool is "pick" until `lend(false)`.
