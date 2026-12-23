# CONTRACT: ui/knob/

## Job
Make a range input turn like a knob.

## Publishes
- `knob_create(knob, input, changed)`: `changed(share)` with 0..1; the CSS gets the angle as `--turn`

## Behaviours
- **B1** When it is dragged up or right, or the wheel turned up, then the share grows, at most to 1; 160 px are the whole range.
- **B2** When an arrow key is pressed on it, then the input's own step is taken.
- **B3** When it is made, then `changed` runs once with the share the page starts with.
