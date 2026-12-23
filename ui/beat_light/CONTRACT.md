# CONTRACT: ui/beat_light/

## Job
Make things shine on the beat.

## Publishes
- `beat_light_create(shining, is_still) -> t_beat_light`: `start(bpm)`, `stop()`, `follow(bar)`
- `beat_light_bar(bpm)`: the light over one bar

## Behaviours
- **B1** When started, then everything is brightest on each beat, most on a bar's first, and dark before the next.
- **B2** When beats come faster than 3 a second, then only every 2nd or 4th gets light: faster flashes can harm people.
- **B3** When the song plays (`follow`), then the light is within 20 ms of its beats; otherwise it keeps its own time.
- **B4** When `is_still()`, then nothing shines.
- **B5** It asks for no frames: the browser runs it, only between `start` and `stop`.
