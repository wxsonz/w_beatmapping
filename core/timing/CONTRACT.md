# CONTRACT: core/timing/

## Job
Say where the beats of a timing fall.

## Publishes
- `timing_clean(offset, bpm) -> t_timing | null`: the timing as it may be stored
- `timing_beat_len(t, rate)`, `timing_beat_at(t, rate, n)`, `timing_beat_from(t, rate, sample)`

## Behaviours
- **B1** When the offset is not whole, then it is rounded to a sample; a BPM out of range is held to `BPM_LO`..`BPM_HI`.
- **B2** When a value is NaN or infinite, then the answer is null.
- **B3** When asked for beat n, then it is counted from bar 1, so the 10,000th beat has no added-up error.
- **B4** When the sample is before bar 1, then the next beat is beat 0; on a beat, it is that beat.

## Limits of this contract
- Not promised: tempo changes. One tempo for the whole song.
- `timing_tick_of` and `timing_tick_at` turn samples into ticks from bar 1 and back.
