# CONTRACT: core/ways/

## Job
Say where a maimai slide goes.

## Publishes
- `WAYS`, `ways_points(lane, shape)`, `ways_parse(shape)`, `ways_fits(lane, shape)`, `ways_simple(lane, to)`, `ways_button(lane, r)`, `ways_turn(lane, shape, by)`, `ways_flip(shape)`, `ways_wait(note)`: how long the star waits, a beat when nothing says so

## Behaviours
- **B1** When a shape is parsed, then every sign of simai is known, alone and in a chain; anything else is null.
- **B2** When its points are asked for, then they start at its button and end at the last one, for a fan three times beside each other.
- **B3** When a way is asked for between two buttons, then it is one a machine can show.
- **B4** When a way is turned with its button, then it looks the same, turned; flipped twice, it is as it was.

## Limits of this contract
- The arcs of p, q, pp and qq look like the game's; they are not its exact curves.
