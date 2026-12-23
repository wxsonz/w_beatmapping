# CONTRACT: ui/meter/

## Job
Show a sound level on a row of LEDs.

## Publishes
- `meter_create(row) -> (level) => void`: `level` is an average (RMS), 0..1; one lamp per child of `row`
- `meter_lit(level, lamps)`: how many are lit

## Behaviours
- **B1** When it is silent, then no lamp is lit; from -9 dB up, all are.
- **B2** When the level grows by 1.5 dB, then one more lamp is lit, from the left.

## Limits of this contract
- How long a lamp takes to go dark is the CSS's.
- It is a guide for the ear, not a peak meter: it does not show clipping.
