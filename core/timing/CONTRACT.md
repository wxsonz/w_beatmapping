# CONTRACT: core/timing/

## Job
Say where the beats of a timing fall.

## Publishes
- `timing_clean(offset, bpm) -> t_timing | null`: the timing as it may be stored
- `timing_tick_at(t, rate, tick) -> sample`, `timing_tick_of(t, rate, sample) -> tick`, `timing_bpm_at(t, tick)`, `timing_name(t, tick)`: "bar 3, beat 2 and 1/4"
- `timing_meter_at(t, bar)`, `timing_meter_ticks(meter)`, `timing_bar_tick(t, bar)`, `timing_bar_of(t, tick)`, `timing_bar_at(t, rate, bar)`, `timing_bar_of_sample(t, rate, sample)`, `METER`, `METER_DENS`, `METER_NUM_MOST`
- `timing_set_tempo(t, tick, bpm | null)`, `timing_set_meter(t, bar, meter | null)`, `timing_clicks(t, rate, from, to)`, `timing_places(t, tick, every, { from, to })`
- `timing_beat_len(t, rate)`, `timing_beat_at(t, rate, n)`, `timing_beat_from(t, rate, sample)`

## Behaviours
- **B1** When the offset is not whole, then it is rounded to a sample; a BPM out of range is held to `BPM_LO`..`BPM_HI`.
- **B2** When a value is NaN or infinite, then the answer is null.
- **B3** When asked for beat n, then it is counted from bar 1, so the 10,000th beat has no added-up error.
- **B4** When the sample is before bar 1, then the next beat is beat 0; on a beat, it is that beat.
- **B5** When a tempo changes on a tick, then everything after it moves in time and stays on its tick; ticks to samples and back are the same place.
- **B6** When a meter changes on a bar, then the bars from there on are as long as it says; a change that changes nothing is not kept.
- **B7** When clicks are asked for, then there is one on each beat of the meter in force, the first of a bar marked.
- **B8** When the places like one place are asked for, then they are the same part of every `every` ticks, counted from each bar's start, whatever the meter; `every` 0 is once a bar, and a bar too short for it has none.
