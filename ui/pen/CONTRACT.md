# CONTRACT: ui/pen/

## Job
Turn presses and drags into notes, with the tool that is picked.

## Publishes
- `pen_create(calls) -> t_pen_owner`: `now()`, `set({ tool?, is_big?, snap?, hits? })`, `ghost(spot)`, `press(spot, is_right)`, `drag(spot)`, `release()`

## Uses
- `core/notes/`; asks for changes through `calls`, never makes them (FLOW-2)

## Behaviours
- **B1** When pressed with don or ka on an empty place, then a note is on the nearest part of a beat; dragged, it moves until it is let go.
- **B2** When pressed on a note, then that one is held and becomes the tool's kind; it is never doubled.
- **B3** When pressed with roll or balloon, then it is one beat long; dragged, it ends at the pointer, one part of a beat long at least.
- **B4** When pressed with the eraser, or with the right button and any tool, then the notes under the pointer go, also while it is dragged.
- **B5** When notes are dragged over, then they are back as soon as the held one is off them.
- **B6** `ghost(spot)` is what a press there would write or erase, null while something is held or with the tool listen.
- **B7** When the pointer shakes less than a third of the reach, then the note stays.
