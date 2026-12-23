# CONTRACT: ui/look/

## Job
Hand the canvases the theme's colours, and tell the theme what the options are.

## Publishes
- `look_read(css) -> t_look`, `look_apply(root, options)`

## Behaviours
- **B1** When a colour changes in the theme, by an option too, then `look_read` gives the new one; every colour a canvas uses has a value.
