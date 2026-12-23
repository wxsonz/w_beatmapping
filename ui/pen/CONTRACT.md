# CONTRACT: ui/pen/

## Job
Turn presses and drags into notes, with the tool that is picked, for every game.

## Publishes
- `pen_create(calls) -> t_pen_owner`: `now()`, `set({ tool?, marks?, snap?, hits? })`, `ghost(spot)`, `press(spot, is_right)`, `drag(spot)`, `release()`, `write(tick, lane)`, `picked()`, `pick(notes)`, `change(what, to)`, `move(by)`, `remove()`, `flip()`, `copy()`, `paste(tick)`, `is_band()`
- tools: "listen", "pick", "erase", or one of the game's (`core/games/`)
- `pen_tail`, `pen_tail_panel` (jubeat), `pen_timed` (a slider as long as its curve)

## Uses
- `core/notes/`, `core/games/`, `core/curve/`, `core/ways/`; asks for changes through `calls`, never makes them (FLOW-2)

## Behaviours
- **B1** When pressed with a short note on an empty place, then it is on the nearest part of a beat; dragged, it moves until it is let go.
- **B2** When pressed on a note, then that one is held and becomes the tool's kind; it is never doubled.
- **B3** When pressed with a long one, then it is one beat long; dragged, it ends at the pointer, one part of a beat long at least.
- **B4** When pressed with the eraser, or with the right button and any tool, then the notes under the pointer go, also while it is dragged; on a bend of a slider only the bend goes.
- **B5** When notes are dragged over, then they are back as soon as the held one is off them.
- **B6** `ghost(spot)` is what a press there would write or erase, null while something is held or with the tool listen.
- **B7** When the pointer shakes less than a third of the reach, then the note stays.
- **B8** When a picture shows one moment (`is_now`), then a drag says where and not when: a slider's end, a slide's button, a jubeat tail.
- **B9** When pressed with "pick" on a note, then it is picked, with Shift also; dragged, all that are picked go along. On an empty place a box picks what is in it.
- **B10** When picked notes are moved, flipped, pasted or changed, then they stay inside the song and their lanes, and stay picked.
- **B11** When a picked note's point or end is dragged, then only that moves.
