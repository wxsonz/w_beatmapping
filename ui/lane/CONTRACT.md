# CONTRACT: ui/lane/

## Job
Show the chart as the drum game does, and let notes be written on it.

## Publishes
- `lane_create(canvas, calls) -> t_lane`: `set_song(timing, rate, cuts)`, `set_notes(notes, snap)`, `set_ghost(ghost)`, `set_hand(hand)`, `set_head(sample, is_playing)`
- `lane_scale(w, h)`: how the game's px map to a lane of this size

## Uses
- `core/timing/`, `ui/note/`, `t_ghost` of `ui/pen/`; asks for changes through `calls` (FLOW-2)

## Behaviours
- **B1** When the lane is some width, then it shows as much of the song as the drum game's play screen: 1920 px with the judge mark at 413, a beat 250 and a note 35 px. A bar is as wide at every BPM, as in the game.
- **B2** When the playhead is on a note, then the note is on the mark; notes gone by are faint.
- **B3** When it is pressed with a hand that writes, then `press`, `drag` and `release` are told where in the song that was; the right button is told apart. With any other hand it is a `click`.
- **B4** When the wheel turns, then one step on or back is asked for.
- **B5** When the song plays, then the mark lights up at each note.
- **B6** When nothing changes, then nothing is drawn.
