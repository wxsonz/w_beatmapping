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
- **B2** When the tool is the balloon, then its hits can be set (1 to 999), else that readout is gone.
