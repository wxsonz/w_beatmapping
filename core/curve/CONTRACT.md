# CONTRACT: core/curve/

## Job
Say where a note with a shape is, all along it.

## Publishes
- `curve_of(note) -> t_curve`, `curve_at(curve, px)`, `curve_letter(note)`, `curve_speed(length, beats, px)`, `curve_x(path, tick)`

## Behaviours
- **B1** When a slider has two points it is a line, three a perfect circle (a line when they are on one), more a Bezier curve; an anchor that is there twice joins two curves. Its own letter (`shape`) wins.
- **B2** When it is asked for a place, then it is that far along, px; past the end it goes straight on, as in osu!.
- **B3** When a slider's time and its length do not fit, then a little too long is cut, and more is a change of speed (0.1 to 10 times).
- **B4** When a path has two points at one tick, then `curve_x` jumps there.
