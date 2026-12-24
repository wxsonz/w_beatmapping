# CONTRACT: core/sections/

## Job
Cut a song into sections, on its bars.

## Publishes
- `SECTION_BARS`: 8, `SECTION_BARS_MOST`: 64
- `sections_bars(t, rate, length)`: how many bars there are to cut
- `sections_every(bars, each)`, `sections_toggle(cuts, bar)`, `sections_move(cuts, i, bar, bars)`: the new cuts
- `sections_find({ mono, rate, timing }, bars) -> { cuts, alike, sound }`: where the song changes, how alike any two of its bars are, how full each is
- `sections_roles(heard, cuts, bars)`: intro, verse, break, chorus or outro for each section; `SECTION_ROLES`
- `sections_letters(alike, cuts, bars)`: a letter for each section, "" for one that never comes back
- `sections_bar_at(t, rate, sample)`, `sections_jump(cuts, from, by)`: where a sample is in bars, and the section start before or after it

## Uses
- `core/timing/`: `timing_beat_len()`; `core/fft/`

## Behaviours
- **B11** `sections_roles`: what is full, comes back and stands where choruses do is the chorus, at least one, 4 bars at least; before the first full section is the intro, a short rest after the last chorus the outro; between them what is thin or 2 bars is a break, else a verse.
- **B1** When nobody cut the song, then every section has the same length, and the last is what is left.
- **B2** When a bar is toggled, then a cut appears there, or goes if there was one. The first section's start always stays.
- **B3** When a cut is moved, then it stays at least one bar from its neighbours: no section vanishes or swaps places.
- **B4** When a song is searched, then it is cut where its tone, its hits or what it repeats changes, also when it stays as loud, mostly into 8 bars; a break of 2 can be one of its own, the last section is never under 3 bars. A song that never changes is cut every 8. The fade and the silence at its end belong to its last section.
- **B5** When jumping back from within half a bar of a section's start, then it goes to the one before.

## Limits of this contract
- Not promised: the cuts a person would make. On charted songs the search finds 6 of 10 chorus marks (decisions/018).
- **B10** When two sections sound alike from their starts on, then they have the same letter; a section under 2 bars, or one twice as long as the other, is like none.
- **B9** `sections_aim`: the scissors aim at the nearest bar without a cut, the tape at the nearest cut however far, never at bar 1 or past the end; `listen` aims at nothing.
