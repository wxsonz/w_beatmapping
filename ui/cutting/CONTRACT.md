# CONTRACT: ui/cutting/

## Job
Turn presses and keys on the sections page into cuts.

## Publishes
- `cutting_create(parts) -> t_cutting_desk`: `tool()`, `set_tool(tool)`, `point(bar)`, `click(bar, sample)`, `jump(by)`, `rename(bar)`, `keys`

## Uses
- `core/sections/`, `core/timing/`, `ui/session/`, `ui/player/`

## Behaviours
- **B1** When a bar is clicked, then the tool in the hand plays from there, cuts there or takes the cut there away; what it would do is shown before.
- **B3** When a section's head is pressed, then it gets the next name of the song's form (intro, verse, break, chorus, outro); 1 to 5 name the one the playhead is in.
- **B2** When only the keyboard is used, then the playhead goes bar by bar, Enter cuts, Delete joins, and what happened is said in words.
