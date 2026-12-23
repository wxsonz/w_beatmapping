# CONTRACT: ui/strip/

## Job
Let a number be rolled.

## Publishes
- `strip_create(parts, step)`: `step(steps, is_fine)` runs for every step, up is more

## Behaviours
- **B1** When the wheel turns over the readout, or the strip is dragged, then steps are asked for and the ribs move along; `is_fine` while Shift is held.
- **B2** When the input is disabled, then nothing is.
