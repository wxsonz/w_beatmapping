# CONTRACT: core/files/

## Job
Turn charts into the files the games' communities use, and those into charts.

## Publishes
- `FORMATS`: each with `write(sheet) -> files`, the games it is for and what it can say
- `files_read(files, rate) -> t_read | null`, `files_is_chart(name)`, `files_lost(format, sheet)`, `files_title(sheet)`, `files_name(text)`, `files_retime(chart, by)`, `NO_META`

## Uses
- `core/timing/`, `core/games/`, `core/curve/`, `core/ways/`

## Behaviours
- **B1** When a chart is written and read again, then its notes, timing and effects are the same, as far as the format can say them.
- **B2** When a file is read, then the short forms people write by hand are known too.
- **B3** When a file is no chart, then the answer is null; what a format or a reader leaves out is said in words.
- **B4** When notes are before bar 1, then bar 1 moves back by whole bars.
- **B5** When charts of several files are read together, then all are on the timing of the first, each note where it sounds.

## Limits of this contract
- osu! rounds to a millisecond, a note may be that much off; .ksh has 192 steps in a whole note.
- Not kept: storyboards, hit sound files, camera moves; the ways of a TJA's branch that are not shown, in any format but TJA.
