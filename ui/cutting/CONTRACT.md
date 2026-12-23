# CONTRACT: ui/cutting/

## Job
Turn presses and keys on the sections page into cuts.

## Publishes
- `cutting_create(parts) -> t_cutting_desk`: `tool()`, `set_tool(tool)`, `point(bar)`, `click(bar, sample)`, `jump(by)`, `keys`

## Uses
- `core/sections/`, `core/timing/`, `ui/session/`, `ui/player/`

## Behaviours
- **B1** When a bar is clicked, then the tool in the hand plays from there, cuts there or takes the cut there away; what it would do is shown before.
- **B2** When only the keyboard is used, then the playhead goes bar by bar, Enter cuts, Delete joins, and what happened is said in words.
