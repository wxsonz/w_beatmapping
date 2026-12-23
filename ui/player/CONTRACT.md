# CONTRACT: ui/player/

## Job
Play the song with a click on every beat.

## Publishes
- `player_create(timing, changed) -> t_player`: `load`, `play`, `pause`, `seek(sample)`, `set_volume(share)`, `set_tick(share)`, `set_hits(hits)`, `set_drum(is_on)`, `set_speed(times)`, `tap(hit)`, `level()`, `is_playing()`, `head()`

## Uses
- `core/timing/`: `timing_clicks()`

## Behaviours
- **B1** When it plays, then every beat from bar 1 clicks, the first of a bar higher; song and clicks share one clock.
- **B2** When the timing changes while it plays, then the clicks follow within 0.12 s.
- **B3** When it is paused, then `head()` stays; when the song ends, the next play starts over.
- **B5** When the volume is turned, then song and clicks change together, without a crackle; `level()` is what is left after it, 0 when nothing plays.
- **B6** When the tick is turned, then only the clicks change; at 0 the song plays alone.
- **B7** When the speed is set, then song, clicks and hits stay together, also while it plays.
- **B4** When it does not play, then no timer runs (TS-10).

## Limits of this contract
- `head()` trusts the browser's `outputLatency`; Bluetooth often reports too little, and then the line runs ahead of the sound. The clicks still fit the song.
- When it is given hits, then the drum plays each with the song, on the same clock; `tap` plays one at once.
