# CONTRACT: ui/pen_bar/

## Job
Show how the pen is set, and let it be set.

## Publishes
- `pen_bar_create(parts, now, set) -> t_pen_bar`: `show(pen, game)`; `pen_bar_snap(typed, was)`, `pen_bar_roll(was, by)`

## Uses
- `ui/strip/`, `ui/tool_keys/`, `core/notes/`; asks for changes through `set` (FLOW-2)

## Behaviours
- **B1** When a grid is typed that a beat does not divide into, or finer than 48, then the old one stays; 5, 7 and 9 can be typed, rolling goes along the usual ones.
- **B3** When another game is shown, then its tools stand before the eraser and its switches beside them, each with its letter.
- **B4** When a tool is on a button of the mouse, then its key shows a mouse with that side lit; a right click on a key puts it on the right button.
- **B5** When what a click writes, or how often a fill has a note, is set, then `set` is asked with `fill` or `every`.
- **B2** When the tool is the balloon, then its hits can be set (1 to 999), else that readout is gone.
