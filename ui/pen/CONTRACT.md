# CONTRACT: ui/pen/

## Job
Turn presses and drags into notes, with a tool on each button of the mouse, for every game.

## Publishes
- `pen_create(calls) -> t_pen_owner`: `now()`, `set({ tool?, right?, marks?, snap?, hits?, fill?, every? })`, `ghost(spot)`, `press(spot, is_right)`, `drag(spot)`, `release()`, `write({ tick, lane, tool, is_more?, to? })`, `picked()`, `pick(notes)`, `change(what, to)`, `move(by)`, `remove()`, `flip()`, `copy()`, `paste(tick)`, `is_band()`, `is_stroke()`
- `pen_tool(pen, game, is_right)`: the tool on a button
- tools: "listen", "pick", "erase", or one of the game's (`core/games/`)
- `pen_tail`, `pen_tail_panel` (jubeat), `pen_timed` (a slider as long as its curve)

## Uses
- `core/notes/`, `core/games/`, `core/curve/`, `core/ways/`; asks for changes through `calls`, never makes them (FLOW-2)

## Behaviours
- **B1** When pressed with a short note on an empty place, then it is on the nearest part of a beat; dragged, it paints one on every part of a beat it goes over, however fast, and leaves long notes alone.
- **B2** When pressed on a short note, then that one becomes the tool's kind; if it is that already it goes, and a drag takes away the others of its kind it goes over. On a field a drag moves it instead.
- **B3** When pressed with a long one, then it is one beat long; dragged, it ends at the pointer, one part of a beat long at least. A click on one of its kind that goes nowhere takes it away, or only the bend under it.
- **B4** When pressed with the eraser, then the notes under the pointer go, also while it is dragged.
- **B5** When a long note is dragged over others, then they are back as soon as it is off them.
- **B6** `ghost(spot)` is what a press there would write or take away, null while something is held or with the tool listen; `more` are the others of a fill.
- **B7** When the pointer shakes less than a third of the reach, then the note stays.
- **B8** When a picture shows one moment (`is_now`), then a drag says where and not when: a slider's end, a slide's button, a jubeat tail, panels painted.
- **B9** When pressed with "pick" on a note, then it is picked, with Shift also; dragged, all that are picked go along. On an empty place a box picks what is in it.
- **B10** When picked notes are moved, flipped, pasted or changed, then they stay inside the song and their lanes, and stay picked.
- **B11** When a picked note's point or end is dragged, then only that moves.
- **B12** When the right button is pressed, then it writes with the tool that was put on it, never the left one's; beside "pick" and "erase" it erases. Shift turns the game's first switch (big, new combo, break) for one short note.
- **B13** When `fill` is "section" or "song", then a click writes at the same place of every `every` ticks there, or takes all away if all are there. A press on a section's head does that for the section, erases it, or picks it.
- **B14** When a tap or a hold is pressed on a lane that has another kind of it, then it is that kind (BT, FX, laser; button, touch).
- **B15** When painted across lanes, then each step is in the lane the pointer was on.
