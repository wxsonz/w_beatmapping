# CONTRACT: ui/stage/

## Job
Show the chart as its game does, and let notes be written on it.

## Publishes
- `stage_create(canvas, calls) -> t_stage`: `set_song(timing, rate, cuts)`, `set_chart(chart, snap, picked)`, `set_ghost(ghost)`, `set_hand(hand)`, `set_head(sample, is_playing)`, `redraw()`
- `lane_scale(w, h)`: how the drum game's px map to a lane of this size

## Uses
- `core/timing/`, `core/games/`, `core/curve/`, `core/ways/`, `ui/note/`, `t_ghost` of `ui/pen/`; asks for changes through `calls` (FLOW-2)
- one painter a kind of stage: `stage_lane` (taiko, TJA), `stage_fall` (mania, catch, SDVX), `stage_osu`, `stage_panels` (jubeat), `stage_ring` (maimai)

## Behaviours
- **B1** When the lane is some width, then it shows as much of the song as the drum game's play screen: 1920 px with the judge mark at 413, a beat 250 and a note 35 px.
- **B2** When the playhead is on a note, then the note is on its mark; notes gone by are faint.
- **B3** When it is pressed with a hand that writes, then `press`, `drag` and `release` are told where in the song and on the lanes that was, also with Shift; the right button is told apart. With any other hand it is a `click`.
- **B4** When the wheel turns, then one step on or back is asked for.
- **B5** When the song plays, then the mark lights up at each note.
- **B6** When nothing changes, then nothing is drawn.
- **B7** When a hand writes on a field, then it only takes hold of what is there now, not of what is still on its way.
