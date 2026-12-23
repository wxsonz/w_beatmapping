# CONTRACT: ui/options/

## Job
Keep what a person needs differently about the page.

## Publishes
- `options_read(kept) -> t_options`, `options_create(box, start, changed) -> { now() }`

## Behaviours
- **B1** When what was kept is missing, broken or of an older page, then what cannot be read is as usual.
- **B2** When a box is ticked, then `changed` gets all options.
